"""Build pack4_oneoffs.glb (16 seated one-off clips) + its clip list.

Usage (one command, headless):
  blender --background --python tools/blender/anim_pack4_oneoffs.py
Shared retarget / pose / export helpers live in w7_clips.py.
"""

import json
import math
import os
import struct
import sys

import bpy
import mathutils

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from w7_clips import (  # noqa: E402
    FPS,
    add_bone_delta,
    apply_fidget_dict,
    blend_poses,
    capture_pose,
    check_pose_ends,
    export_pack,
    is_finger_bone,
    load_rig,
    sample_seated_idle,
    seated_neutral,
    smoothstep,
    write_clip_entries,
)


# ---------------------------------------------------------------------------
# Small math / envelope helpers
# ---------------------------------------------------------------------------

def ease_out_quad(x):
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) * (1.0 - x)


def breath_weight(t, dur):
    """Smooth breathing wave that is 0 at t=0 and t=dur so pose ends stay exact."""
    if dur <= 0.0:
        return 0.0
    cycles = max(1, round(dur / 3.0))
    return 0.5 - 0.5 * math.cos(2.0 * math.pi * cycles * (t / dur))


def look_envelope(t, dur, t_in, t_hold, ant_dur=0.10, ant_amp=-0.06, settle_amp=-0.03):
    """Return scalar weight in [-0.08, 1.02] with 0.1 s anticipation, hold, and <=2 deg settle."""
    if t <= 0.0 or t >= dur:
        return 0.0
    t_hold_end = t_in + t_hold
    t_out = max(0.25, dur - t_hold_end)
    t_ret_end = t_hold_end + t_out * 0.72

    if t < ant_dur:
        return ant_amp * math.sin(math.pi * (t / ant_dur))
    if t < t_in:
        u = (t - ant_dur) / max(1e-4, t_in - ant_dur)
        return smoothstep(u)
    if t < t_hold_end:
        return 1.0
    if t < t_ret_end:
        u = (t - t_hold_end) / max(1e-4, t_ret_end - t_hold_end)
        # Smooth return to a slight settle overshoot
        return (1.0 - smoothstep(u)) + settle_amp * math.sin(math.pi * u) * u
    # Settle gently back to exact 0
    u = (t - t_ret_end) / max(1e-4, dur - t_ret_end)
    return settle_amp * (1.0 - smoothstep(u)) * (1.0 - u)


def pulse(t, t0, t1):
    """Smooth 0 -> 1 -> 0 sine pulse over [t0, t1]."""
    if t <= t0 or t >= t1:
        return 0.0
    return math.sin(math.pi * (t - t0) / (t1 - t0))


def trap(t, t0, t1, r_in=0.25, r_out=0.25):
    """Smooth 0 -> 1 -> 0 trapezoid over [t0, t1]."""
    if t <= t0 or t >= t1:
        return 0.0
    if t < t0 + r_in:
        return smoothstep((t - t0) / max(1e-4, r_in))
    if t > t1 - r_out:
        return smoothstep((t1 - t) / max(1e-4, r_out))
    return 1.0


# ---------------------------------------------------------------------------
# Armature-space 2-bone IK for hand_once (keeps arm clear of chest reserve)
# ---------------------------------------------------------------------------

def _aim_bone_minimal_twist(arm, bone_name, target_dir):
    """Rotate pose bone so its +Y axis points along target_dir (armature space)
    with minimal twist from its current orientation."""
    pb = arm.pose.bones[bone_name]
    cur_mat = pb.matrix.to_3x3()
    cur_y = (cur_mat @ mathutils.Vector((0.0, 1.0, 0.0))).normalized()
    dst_y = target_dir.normalized()
    dq_arm = cur_y.rotation_difference(dst_y)
    target_w = dq_arm.to_matrix() @ cur_mat

    if pb.parent:
        parent_w = pb.parent.matrix.to_3x3()
        rest_rel = pb.parent.bone.matrix_local.to_3x3().inverted() @ pb.bone.matrix_local.to_3x3()
    else:
        parent_w = mathutils.Matrix.Identity(3)
        rest_rel = pb.bone.matrix_local.to_3x3()

    basis_mat = rest_rel.inverted() @ (parent_w.inverted() @ target_w)
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = basis_mat.to_quaternion()
    bpy.context.view_layer.update()


def solve_arm_ik(arm, side, target_pos, pole_dir, weight=1.0, wrist_delta=None):
    """Blend side ('r' or 'l') arm toward target_pos in armature space via 2-bone IK."""
    if weight <= 1e-4:
        return
    u_name = f"upperarm_{side}"
    l_name = f"lowerarm_{side}"
    h_name = f"hand_{side}"

    pb_u = arm.pose.bones[u_name]
    pb_l = arm.pose.bones[l_name]
    pb_h = arm.pose.bones[h_name]

    q_u0 = pb_u.rotation_quaternion.copy()
    q_l0 = pb_l.rotation_quaternion.copy()
    q_h0 = pb_h.rotation_quaternion.copy()

    S = pb_u.head.copy()
    E0 = pb_l.head.copy()
    H0 = pb_h.head.copy()
    L1 = (E0 - S).length
    L2 = (H0 - E0).length

    # Blend target smoothly from current neutral hand position if weight < 1
    tgt = mathutils.Vector(target_pos)
    vec = tgt - S
    d = vec.length
    d_min = abs(L1 - L2) + 0.02
    d_max = (L1 + L2) - 0.008
    d_clamped = max(d_min, min(d_max, d))
    dir_st = vec.normalized() if d > 1e-5 else mathutils.Vector((0.0, -1.0, 0.0))

    # Pole plane perpendicular to dir_st
    pole = mathutils.Vector(pole_dir).normalized()
    perp = pole - dir_st * pole.dot(dir_st)
    if perp.length < 1e-4:
        perp = mathutils.Vector((-1.0 if side == "r" else 1.0, 0.0, 0.0))
    perp.normalize()

    cos_a = max(-1.0, min(1.0, (L1 * L1 + d_clamped * d_clamped - L2 * L2) / (2.0 * L1 * d_clamped)))
    sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))
    E = S + dir_st * (L1 * cos_a) + perp * (L1 * sin_a)
    T = S + dir_st * d_clamped

    _aim_bone_minimal_twist(arm, u_name, E - S)
    _aim_bone_minimal_twist(arm, l_name, T - E)
    if wrist_delta is not None:
        rx, ry, rz = wrist_delta
        add_bone_delta(arm, h_name, rx, ry, rz)

    if weight < 0.999:
        pb_u.rotation_quaternion = q_u0.slerp(pb_u.rotation_quaternion, weight)
        pb_l.rotation_quaternion = q_l0.slerp(pb_l.rotation_quaternion, weight)
        pb_h.rotation_quaternion = q_h0.slerp(pb_h.rotation_quaternion, weight)
        bpy.context.view_layer.update()


# ---------------------------------------------------------------------------
# Mirroring across X=0 (preserves exact seated_neutral at frame 0 and frame N)
# ---------------------------------------------------------------------------

def _swap_lr(name):
    if name.endswith("_l"):
        return name[:-2] + "_r"
    if name.endswith("_r"):
        return name[:-2] + "_l"
    return name


def _mirror_quat_x(q):
    """Mirror an armature-space rotation quaternion across the X=0 plane."""
    return mathutils.Quaternion((q.w, q.x, -q.y, -q.z)).normalized()


def _pose_to_armature_rots(arm, pose):
    blend_poses(arm, pose, pose, 1.0)
    bpy.context.view_layer.update()
    return {pb.name: pb.matrix.to_3x3().to_quaternion().copy() for pb in arm.pose.bones}


def mirror_frames(arm, neutral_pose, frames_data):
    """Mirror a clip's upper-body delta from seated_neutral across X=0 (swapping _l/_r).

    Because the delta is Identity at frame 0 and frame N, the mirrored twin starts
    and ends on exact seated_neutral (0.00 deg error).
    """
    bone_order = []
    def walk(b):
        bone_order.append(b.name)
        for c in b.children:
            walk(c)
    for b in arm.data.bones:
        if b.parent is None:
            walk(b)

    neut_w = _pose_to_armature_rots(arm, neutral_pose)
    out = []
    for fr, rots, p_loc in frames_data:
        src_w = _pose_to_armature_rots(arm, (rots, p_loc))
        # Mirror armature-space deltas and apply on top of seated_neutral
        dst_w = {}
        for bn in bone_order:
            src_bn = _swap_lr(bn)
            if src_bn in src_w and src_bn in neut_w and bn in neut_w:
                delta_src = src_w[src_bn] @ neut_w[src_bn].inverted()
                delta_dst = _mirror_quat_x(delta_src)
                dst_w[bn] = (delta_dst @ neut_w[bn]).normalized()
            elif bn in neut_w:
                dst_w[bn] = neut_w[bn].copy()

        # Convert armature-space rotations back to pose-bone local quaternions
        new_rots = {}
        for bn in bone_order:
            pb = arm.pose.bones[bn]
            if bn == "root" or is_finger_bone(bn):
                new_rots[bn] = neutral_pose[0][bn].copy()
                continue
            target_m = dst_w[bn].to_matrix()
            if pb.parent is None or pb.parent.name == "root":
                parent_m = mathutils.Matrix.Identity(3)
                rest_rel = (
                    pb.parent.bone.matrix_local.to_3x3().inverted() @ pb.bone.matrix_local.to_3x3()
                    if pb.parent else pb.bone.matrix_local.to_3x3()
                )
            else:
                parent_m = dst_w[pb.parent.name].to_matrix()
                rest_rel = pb.parent.bone.matrix_local.to_3x3().inverted() @ pb.bone.matrix_local.to_3x3()
            local_m = parent_m.inverted() @ target_m
            basis_m = rest_rel.inverted() @ local_m
            new_rots[bn] = basis_m.to_quaternion()

        out.append((fr, new_rots, neutral_pose[1].copy()))
    return out


# ---------------------------------------------------------------------------
# Generator 1: look_once
# ---------------------------------------------------------------------------

def look_once(
    arm,
    neutral_pose,
    dur,
    yaw_deg=0.0,
    pitch_deg=0.0,
    roll_deg=0.0,
    t_in=0.60,
    t_hold=1.00,
    lean_rz_deg=0.0,
    lean_rx_deg=0.0,
    spine_share=0.28,
    beat_fn=None,
):
    """Build a seated look/lean/nod one-off starting and ending on seated_neutral.

    Sign conventions on W7 rig (verified in Blender):
      yaw_deg:   + = look LEFT,  - = look RIGHT
      pitch_deg: + = pitch DOWN, - = pitch UP
      lean_rz:   + = lean RIGHT, - = lean LEFT
    """
    n_frames = int(round(dur * FPS))
    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        blend_poses(arm, neutral_pose, neutral_pose, 1.0)

        # Continuous breathing so holds never freeze (0 at t=0 and t=dur)
        br = breath_weight(t, dur)
        apply_fidget_dict(arm, "breathe", 0.55 * br)

        # Cap settle overshoot to <= 1.8 deg regardless of total yaw
        max_ang = max(15.0, abs(yaw_deg), abs(pitch_deg), abs(lean_rz_deg))
        settle = -min(0.03, 1.6 / max_ang)
        w = look_envelope(t, dur, t_in=t_in, t_hold=t_hold, ant_dur=0.10, ant_amp=-0.05, settle_amp=settle)

        # Spine lean + twist
        if lean_rz_deg != 0.0 or lean_rx_deg != 0.0:
            add_bone_delta(arm, "spine_01", lean_rx_deg * 0.25 * w, 0.0, lean_rz_deg * 0.28 * w)
            add_bone_delta(arm, "spine_02", lean_rx_deg * 0.40 * w, yaw_deg * 0.10 * w, lean_rz_deg * 0.40 * w)
            add_bone_delta(arm, "spine_03", lean_rx_deg * 0.35 * w, yaw_deg * 0.14 * w, lean_rz_deg * 0.32 * w)
        else:
            s2 = spine_share * 0.45
            s3 = spine_share * 0.55
            add_bone_delta(arm, "spine_02", pitch_deg * s2 * 0.5 * w, yaw_deg * s2 * w, 0.0)
            add_bone_delta(arm, "spine_03", pitch_deg * s3 * 0.5 * w, yaw_deg * s3 * w, 0.0)

        # Neck + head carry the bulk of the look
        rem = 1.0 - (0.24 if (lean_rz_deg != 0.0 or lean_rx_deg != 0.0) else spine_share)
        add_bone_delta(arm, "neck_01", pitch_deg * rem * 0.42 * w, yaw_deg * rem * 0.42 * w, roll_deg * 0.40 * w)
        add_bone_delta(arm, "Head", pitch_deg * rem * 0.58 * w, yaw_deg * rem * 0.58 * w, roll_deg * 0.60 * w)

        if beat_fn is not None:
            beat_fn(arm, t, dur, w)

        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    # Exact neutral endpoints
    frames[0] = (0, neutral_pose[0], neutral_pose[1])
    frames[-1] = (n_frames, neutral_pose[0], neutral_pose[1])
    return frames


# ---------------------------------------------------------------------------
# Generator 2: hand_once
# ---------------------------------------------------------------------------

def hand_once(
    arm,
    neutral_pose,
    dur,
    side,
    t_reach,
    t_return_start,
    target_fn,
    pole_dir,
    head_angles=(0.0, 0.0, 0.0),
    spine_pitch=0.0,
    clav_lift=6.0,
    clearance_arc=None,
    wrist_fn=None,
    extra_fn=None,
):
    """Build a seated hand-to-body one-off using 2-bone IK with reserve clearance.

    target_fn(t, dur) -> Vector (armature space) for the hand during the action.
    clearance_arc: optional (dx, dy, dz) added along sin(pi * u) during reach & return
                   so the hand swings cleanly in front of / around the chest reserve.
    """
    n_frames = int(round(dur * FPS))
    # Capture neutral hand position
    blend_poses(arm, neutral_pose, neutral_pose, 1.0)
    bpy.context.view_layer.update()
    neut_hand = arm.pose.bones[f"hand_{side}"].head.copy()
    sgn = -1.0 if side == "r" else 1.0
    if clearance_arc is None:
        clearance_arc = (sgn * 0.08, -0.22, 0.04)
    arc_vec = mathutils.Vector(clearance_arc)

    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        blend_poses(arm, neutral_pose, neutral_pose, 1.0)

        # Breathing runs through the whole clip
        br = breath_weight(t, dur)
        apply_fidget_dict(arm, "breathe", 0.50 * br)

        # Head leads the eye by ~0.15 s (Rule 5 of motion-notes.md)
        h_w = trap(t, 0.0, dur, r_in=max(0.25, t_reach * 0.72), r_out=max(0.28, (dur - t_return_start) * 0.85))
        hx, hy, hz = head_angles
        if spine_pitch:
            add_bone_delta(arm, "spine_02", spine_pitch * 0.5 * h_w, 0.0, 0.0)
            add_bone_delta(arm, "spine_03", spine_pitch * 0.5 * h_w, 0.0, 0.0)
        add_bone_delta(arm, "neck_01", hx * 0.40 * h_w, hy * 0.40 * h_w, hz * 0.40 * h_w)
        add_bone_delta(arm, "Head", hx * 0.60 * h_w, hy * 0.60 * h_w, hz * 0.60 * h_w)

        # Compute arm IK weight & curved path around reserve
        if t <= 0.0 or t >= dur:
            ik_w = 0.0
            arc_k = 0.0
        elif t < t_reach:
            u = t / max(1e-4, t_reach)
            ik_w = smoothstep(u)
            arc_k = math.sin(math.pi * u)
        elif t <= t_return_start:
            ik_w = 1.0
            arc_k = 0.0
        else:
            u = (t - t_return_start) / max(1e-4, dur - t_return_start)
            ik_w = 1.0 - smoothstep(u)
            arc_k = math.sin(math.pi * u)

        # Subtle clavicle lift so shoulder follows high reaches naturally
        if clav_lift and ik_w > 0.0:
            add_bone_delta(arm, f"clavicle_{side}", clav_lift * 0.4 * ik_w, 0.0, sgn * clav_lift * ik_w)

        if extra_fn is not None:
            extra_fn(arm, t, dur, ik_w)

        bpy.context.view_layer.update()

        if ik_w > 1e-4:
            raw_tgt = mathutils.Vector(target_fn(t, dur))
            path_tgt = neut_hand.lerp(raw_tgt, ik_w) + arc_vec * arc_k
            w_del = wrist_fn(t, dur, ik_w) if wrist_fn is not None else None
            solve_arm_ik(arm, side, path_tgt, pole_dir, weight=ik_w, wrist_delta=w_del)

        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    frames[0] = (0, neutral_pose[0], neutral_pose[1])
    frames[-1] = (n_frames, neutral_pose[0], neutral_pose[1])
    return frames


# ---------------------------------------------------------------------------
# Main: build all 16 clips, verify pose ends, export GLB + clip list
# ---------------------------------------------------------------------------

def main():
    bone_order, ual_rest_pelvis, sit_samples = sample_seated_idle()
    arm, w7_rest_pelvis = load_rig()
    neutral = seated_neutral(arm, bone_order, ual_rest_pelvis, w7_rest_pelvis, sit_samples)

    specs = []
    entries = []

    def add_clip(name, frames, notes):
        check_pose_ends(name, frames, neutral, ref_name="seated_neutral", limit_deg=3.0)
        specs.append((name, frames))
        entries.append({
            "name": name,
            "file": "pack4_oneoffs.glb",
            "loop": False,
            "seconds": round((len(frames) - 1) / FPS, 2),
            "from": "idle_nervous",
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "scripted",
            "notes": notes,
        })

    # 1. once_glance_door (2.4 s, Port 1): look right ~65 deg, slightly down, hold 1.0 s
    add_clip(
        "once_glance_door",
        look_once(arm, neutral, dur=2.4, yaw_deg=-65.0, pitch_deg=8.0, roll_deg=4.0, t_in=0.55, t_hold=1.0),
        "Port 1: glance right ~65 deg aft toward jump door, slight downward pitch, 1.0 s hold.",
    )

    # 2. once_glance_you (2.2 s, Starboard 1): look right ~50 deg toward front, hold 0.8 s, quick look away
    add_clip(
        "once_glance_you",
        look_once(arm, neutral, dur=2.2, yaw_deg=-50.0, pitch_deg=3.0, roll_deg=2.0, t_in=0.58, t_hold=0.80),
        "Starboard 1: glance right ~50 deg toward front (you), 0.8 s hold, quick look away.",
    )

    # 3. once_look_boots (3.5 s, Port 7): §10 drop-away: head +20 deg down to boots, hold 2 s
    add_clip(
        "once_look_boots",
        look_once(arm, neutral, dur=3.5, yaw_deg=0.0, pitch_deg=24.0, t_in=0.70, t_hold=2.0, spine_share=0.22),
        "Port 7: drop-away head pitch +24 deg down to boots, 2.0 s hold, slow lift back.",
    )

    # 4 & 5. once_look_lights_r / _l (2.8 s, Port 9 / Starboard 9): look ~45 deg to side and 15 deg up
    f_lights_r = look_once(
        arm, neutral, dur=2.8, yaw_deg=-46.0, pitch_deg=-18.0, roll_deg=4.0, t_in=0.70, t_hold=1.20
    )
    add_clip(
        "once_look_lights_r",
        f_lights_r,
        "Port 9: look right ~45 deg and 15 deg up toward aft jump lights, 1.2 s hold.",
    )
    add_clip(
        "once_look_lights_l",
        mirror_frames(arm, neutral, f_lights_r),
        "Starboard 9: mirrored twin — look left ~45 deg and 15 deg up toward aft jump lights, 1.2 s hold.",
    )

    # 6. once_check_buckle (3.0 s, Port 1 & Port 9): §11 right hand to chest D-ring, two 0.4 s tugs, pat flat, back
    def tgt_buckle(t, dur):
        base = mathutils.Vector((-0.11, -0.45, 0.50))
        tug1 = pulse(t, 0.65, 1.05)
        tug2 = pulse(t, 1.15, 1.55)
        pat = pulse(t, 1.75, 2.20)
        tug = tug1 + tug2
        return base + mathutils.Vector((-0.03 * tug, -0.025 * tug + 0.02 * pat, 0.03 * tug - 0.03 * pat))

    def extra_buckle(arm_obj, t, dur, ik_w):
        tug = pulse(t, 0.65, 1.05) + pulse(t, 1.15, 1.55)
        if tug > 0.0:
            add_bone_delta(arm_obj, "clavicle_r", 4.0 * tug, 0.0, -5.0 * tug)

    add_clip(
        "once_check_buckle",
        hand_once(
            arm, neutral, dur=3.0, side="r", t_reach=0.60, t_return_start=2.25,
            target_fn=tgt_buckle,
            pole_dir=(-0.75, -0.45, -0.45),
            head_angles=(24.0, -6.0, 0.0),
            spine_pitch=4.0,
            clav_lift=5.0,
            clearance_arc=(-0.09, -0.22, 0.06),
            wrist_fn=lambda t, d, w: (-12.0 * w, 10.0 * w, -8.0 * w),
            extra_fn=extra_buckle,
        ),
        "Port 1/9: right hand to chest D-ring clear of reserve, two 0.4 s tugs, pat flat, return.",
    )

    # 7. once_tug_strap (2.6 s, Port 6): §12 chin cup: fingers under chin 0.8 s, tug, back
    def tgt_strap(t, dur):
        base = mathutils.Vector((-0.07, -0.37, 0.64))
        tug = pulse(t, 0.85, 1.55)
        return base + mathutils.Vector((-0.015 * tug, -0.02 * tug, -0.03 * tug))

    add_clip(
        "once_tug_strap",
        hand_once(
            arm, neutral, dur=2.6, side="r", t_reach=0.65, t_return_start=1.85,
            target_fn=tgt_strap,
            pole_dir=(-0.70, -0.55, -0.40),
            head_angles=(6.0, -6.0, 4.0),
            clav_lift=8.0,
            clearance_arc=(-0.10, -0.24, 0.05),
            wrist_fn=lambda t, d, w: (12.0 * w, 18.0 * w, -10.0 * w),
        ),
        "Port 6: right fingers under chin cup for 0.8 s, snug downward tug, return.",
    )

    # 8. once_helmet_adjust (2.8 s, Port 4 & Starboard 7): §12 hand to rim, rock helmet +6 fwd / -4 back
    def tgt_helmet(t, dur):
        base = mathutils.Vector((-0.11, -0.40, 0.80))
        fwd = pulse(t, 0.70, 1.35)
        bck = pulse(t, 1.35, 1.95)
        return base + mathutils.Vector((0.0, -0.025 * fwd + 0.02 * bck, -0.02 * fwd + 0.015 * bck))

    def extra_helmet(arm_obj, t, dur, ik_w):
        rock = 6.0 * pulse(t, 0.70, 1.35) - 4.0 * pulse(t, 1.35, 1.95)
        if abs(rock) > 1e-4:
            add_bone_delta(arm_obj, "Head", rock, 0.0, 0.0)

    add_clip(
        "once_helmet_adjust",
        hand_once(
            arm, neutral, dur=2.8, side="r", t_reach=0.68, t_return_start=2.05,
            target_fn=tgt_helmet,
            pole_dir=(-0.65, -0.60, -0.35),
            head_angles=(0.0, -5.0, 5.0),
            clav_lift=10.0,
            clearance_arc=(-0.12, -0.24, 0.06),
            wrist_fn=lambda t, d, w: (-10.0 * w, 14.0 * w, -12.0 * w),
            extra_fn=extra_helmet,
        ),
        "Port 4/Starboard 7: right hand rises to helmet rim, rocks helmet +6 deg fwd / -4 deg back, returns.",
    )

    # 9. once_wipe_face (2.8 s, Port 6 & Starboard 7): §13 hand to brow, 0.9 s drag across, flick on thigh, back
    def tgt_wipe_face(t, dur):
        p_brow_l = mathutils.Vector((0.01, -0.39, 0.73))
        p_brow_r = mathutils.Vector((-0.12, -0.39, 0.71))
        p_thigh_a = mathutils.Vector((-0.23, -0.34, 0.16))
        p_thigh_b = mathutils.Vector((-0.21, -0.43, 0.15))
        if t < 0.65:
            return p_brow_l
        if t < 1.55:
            u = smoothstep((t - 0.65) / 0.90)
            return p_brow_l.lerp(p_brow_r, u)
        if t < 1.90:
            u = smoothstep((t - 1.55) / 0.35)
            # Arc outside reserve on the way down to thigh
            return p_brow_r.lerp(p_thigh_a, u) + mathutils.Vector((-0.09, -0.14, 0.0)) * math.sin(math.pi * u)
        if t < 2.30:
            u = pulse(t, 1.90, 2.30)
            return p_thigh_a.lerp(p_thigh_b, u)
        return p_thigh_a

    def extra_wipe_face(arm_obj, t, dur, ik_w):
        # Head turns slightly left opposite the brow drag
        drag = trap(t, 0.65, 1.55, r_in=0.25, r_out=0.25)
        if drag > 0.0:
            add_bone_delta(arm_obj, "Head", 0.0, 10.0 * drag, -3.0 * drag)

    add_clip(
        "once_wipe_face",
        hand_once(
            arm, neutral, dur=2.8, side="r", t_reach=0.62, t_return_start=2.30,
            target_fn=tgt_wipe_face,
            pole_dir=(-0.60, -0.68, -0.32),
            head_angles=(10.0, 0.0, 0.0),
            clav_lift=9.0,
            clearance_arc=(-0.10, -0.24, 0.05),
            wrist_fn=lambda t, d, w: (14.0 * w, 22.0 * w, -14.0 * w),
            extra_fn=extra_wipe_face,
        ),
        "Port 6/Starboard 7: right hand to brow, 0.9 s drag across face, flick/wipe on thigh, return.",
    )

    # 10. once_wipe_mouth (2.4 s, Port 8): §15 back of wrist to mouth 1.0 s, straight back to reserve
    def tgt_wipe_mouth(t, dur):
        p_a = mathutils.Vector((-0.03, -0.40, 0.66))
        p_b = mathutils.Vector((-0.11, -0.40, 0.65))
        if t < 0.60:
            return p_a
        if t < 1.60:
            u = smoothstep((t - 0.60) / 1.00)
            return p_a.lerp(p_b, u)
        return p_b

    add_clip(
        "once_wipe_mouth",
        hand_once(
            arm, neutral, dur=2.4, side="r", t_reach=0.58, t_return_start=1.65,
            target_fn=tgt_wipe_mouth,
            pole_dir=(-0.68, -0.62, -0.35),
            head_angles=(14.0, 2.0, 0.0),
            spine_pitch=4.0,
            clav_lift=8.0,
            clearance_arc=(-0.14, -0.28, 0.06),
            wrist_fn=lambda t, d, w: (18.0 * w, 25.0 * w, -12.0 * w),
        ),
        "Port 8: queasy mouth wipe with back of right wrist (1.0 s), straight back to gripping reserve.",
    )

    # 11. once_pat_pockets (3.2 s, Starboard 1): pats chest pocket then thigh pocket, two pats each
    def tgt_pat_pockets(t, dur):
        p_chest = mathutils.Vector((-0.17, -0.43, 0.49))
        p_thigh = mathutils.Vector((-0.24, -0.36, 0.16))
        if t < 1.45:
            pat = pulse(t, 0.58, 0.90) + pulse(t, 0.98, 1.32)
            return p_chest + mathutils.Vector((0.0, 0.035 * pat, -0.015 * pat))
        if t < 1.80:
            u = smoothstep((t - 1.45) / 0.35)
            return p_chest.lerp(p_thigh, u) + mathutils.Vector((-0.05, -0.06, 0.0)) * math.sin(math.pi * u)
        pat2 = pulse(t, 1.85, 2.15) + pulse(t, 2.22, 2.52)
        return p_thigh + mathutils.Vector((0.02 * pat2, 0.0, -0.025 * pat2))

    add_clip(
        "once_pat_pockets",
        hand_once(
            arm, neutral, dur=3.2, side="r", t_reach=0.55, t_return_start=2.60,
            target_fn=tgt_pat_pockets,
            pole_dir=(-0.80, -0.40, -0.45),
            head_angles=(18.0, -10.0, 0.0),
            spine_pitch=3.0,
            clav_lift=4.0,
            clearance_arc=(-0.09, -0.18, 0.05),
            wrist_fn=lambda t, d, w: (-8.0 * w, 8.0 * w, 0.0),
        ),
        "Starboard 1: two quick pats on chest pocket then two on thigh pocket, return.",
    )

    # 12. once_check_watch (2.6 s, Jumpmaster): left wrist up and turned, head dips to it 0.8 s, back
    def tgt_watch(t, dur):
        base = mathutils.Vector((0.10, -0.48, 0.53))
        steady = 0.01 * math.sin(2.0 * math.pi * (t - 0.65) / 0.8) if 0.65 <= t <= 1.55 else 0.0
        return base + mathutils.Vector((0.0, 0.0, steady))

    add_clip(
        "once_check_watch",
        hand_once(
            arm, neutral, dur=2.6, side="l", t_reach=0.65, t_return_start=1.65,
            target_fn=tgt_watch,
            pole_dir=(0.76, -0.46, -0.45),
            head_angles=(22.0, 10.0, -4.0),
            spine_pitch=3.0,
            clav_lift=6.0,
            clearance_arc=(0.14, -0.26, 0.08),
            wrist_fn=lambda t, d, w: (8.0 * w, -38.0 * w, 12.0 * w),
        ),
        "Jumpmaster: left wrist lifted and turned clear of reserve, head dips to read watch for 0.8 s.",
    )

    # 13 & 14. once_lean_word_r / _l (3.6 s, Port 3 / Starboard 2):
    # §14 speaker: lean 15-20 deg to that side toward neighbour's ear, 1.4 s hold with 2-3 small head/hand beats
    def beat_lean_word(arm_obj, t, dur, w):
        # 3 small speaking head/hand beats during the 1.4 s hold (t = 0.85..2.25)
        b1 = pulse(t, 0.90, 1.28)
        b2 = pulse(t, 1.38, 1.76)
        b3 = pulse(t, 1.84, 2.20)
        b = b1 + 0.85 * b2 + 0.7 * b3
        if b > 0.0:
            add_bone_delta(arm_obj, "Head", 4.5 * b, -3.5 * b, 0.0)
            add_bone_delta(arm_obj, "neck_01", 2.0 * b, 0.0, 0.0)
        # Subtle right-hand gesture outward toward neighbour's knee/arm (clear of reserve)
        gw = trap(t, 0.55, 2.65, r_in=0.45, r_out=0.50)
        if gw > 0.0:
            add_bone_delta(arm_obj, "upperarm_r", (6.0 + 4.0 * b) * gw, -6.0 * gw, (10.0 + 4.0 * b) * gw, order="ZXY")
            add_bone_delta(arm_obj, "lowerarm_r", (14.0 + 8.0 * b) * gw, -8.0 * gw, -6.0 * gw)
            add_bone_delta(arm_obj, "hand_r", -6.0 * gw, 8.0 * b * gw, 0.0)

    f_lean_r = look_once(
        arm, neutral, dur=3.6,
        yaw_deg=-34.0, pitch_deg=4.0, roll_deg=6.0,
        t_in=0.80, t_hold=1.40,
        lean_rz_deg=18.0, lean_rx_deg=5.0,
        beat_fn=beat_lean_word,
    )
    add_clip(
        "once_lean_word_r",
        f_lean_r,
        "Port 3: lean 18 deg right toward Port 4's ear, 1.4 s hold with 3 head/hand beats, lean back.",
    )
    add_clip(
        "once_lean_word_l",
        mirror_frames(arm, neutral, f_lean_r),
        "Starboard 2: mirrored twin — lean 18 deg left toward Starboard 3's ear, 1.4 s hold with beats, lean back.",
    )

    # 15 & 16. once_nod_reply_l / _r (3.2 s, Port 4 / Starboard 3):
    # §14 listener: turn 25-30 deg to that side, hold 1.0 s, two firm nods (+12 deg, 0.35 s each), turn back
    def beat_nod_reply(arm_obj, t, dur, w):
        n1 = pulse(t, 1.45, 1.80)
        n2 = pulse(t, 1.88, 2.23)
        nod = n1 + n2
        if nod > 0.0:
            add_bone_delta(arm_obj, "neck_01", 5.0 * nod, 0.0, 0.0)
            add_bone_delta(arm_obj, "Head", 10.0 * nod, 0.0, 0.0)

    f_nod_l = look_once(
        arm, neutral, dur=3.2,
        yaw_deg=28.0, pitch_deg=2.0, roll_deg=-5.0,
        t_in=0.55, t_hold=1.80,
        beat_fn=beat_nod_reply,
    )
    add_clip(
        "once_nod_reply_l",
        f_nod_l,
        "Port 4: turn 28 deg left to listen to Port 3, hold, two firm +15 deg nods (0.35 s each), turn back.",
    )
    add_clip(
        "once_nod_reply_r",
        mirror_frames(arm, neutral, f_nod_l),
        "Starboard 3: mirrored twin — turn 28 deg right to listen to Starboard 2, hold, two firm nods, turn back.",
    )

    # Export pack, compact constant/orphaned tracks to stay well under 500 KB, then write clip list
    out_glb = export_pack(arm, specs, "pack4_oneoffs.glb")
    compact_glb_tracks(out_glb)
    write_clip_entries("pack4_oneoffs.glb", entries)


def compact_glb_tracks(glb_path):
    """Collapse constant animation channels to 2 keyframes and rebuild the BIN buffer
    without orphaned channels (finger/scale/non-pelvis translation data stripped by w7_clips)."""
    with open(glb_path, "rb") as f:
        raw = f.read()
    magic, version, _ = struct.unpack_from("<III", raw, 0)
    json_len, json_type = struct.unpack_from("<II", raw, 12)
    gltf = json.loads(raw[20 : 20 + json_len].decode("utf-8"))
    bin_hdr = 20 + json_len
    bin_len, bin_type = struct.unpack_from("<II", raw, bin_hdr)
    bin_data = raw[bin_hdr + 8 : bin_hdr + 8 + bin_len]

    old_accs = gltf.get("accessors", [])
    old_bvs = gltf.get("bufferViews", [])
    type_comps = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}

    def read_f32(acc_idx):
        acc = old_accs[acc_idx]
        bv = old_bvs[acc["bufferView"]]
        off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        k = type_comps[acc["type"]]
        n = acc["count"]
        vals = struct.unpack_from(f"<{n * k}f", bin_data, off)
        return [vals[i * k : (i + 1) * k] for i in range(n)], acc["type"]

    new_bin = bytearray()
    new_bvs = []
    new_accs = []
    cache = {}  # (type_str, bytes) -> acc_idx

    def add_f32_acc(rows, type_str, with_minmax=False):
        flat = [x for r in rows for x in r]
        payload = struct.pack(f"<{len(flat)}f", *flat)
        key = (type_str, with_minmax, payload)
        if key in cache:
            return cache[key]
        while len(new_bin) % 4:
            new_bin.append(0)
        bv_off = len(new_bin)
        new_bin.extend(payload)
        bv_idx = len(new_bvs)
        new_bvs.append({"buffer": 0, "byteOffset": bv_off, "byteLength": len(payload)})
        acc = {
            "bufferView": bv_idx,
            "componentType": 5126,
            "count": len(rows),
            "type": type_str,
        }
        if with_minmax:
            k = len(rows[0])
            acc["min"] = [min(r[j] for r in rows) for j in range(k)]
            acc["max"] = [max(r[j] for r in rows) for j in range(k)]
        acc_idx = len(new_accs)
        new_accs.append(acc)
        cache[key] = acc_idx
        return acc_idx

    def is_constant(rows, is_quat):
        if len(rows) <= 2:
            return False
        r0 = rows[0]
        for r in rows[1:]:
            d_pos = max(abs(a - b) for a, b in zip(r, r0))
            if is_quat:
                d_neg = max(abs(a + b) for a, b in zip(r, r0))
                if min(d_pos, d_neg) > 1e-4:
                    return False
            elif d_pos > 1e-4:
                return False
        return True

    # Preserve any skin inverseBindMatrices accessors
    for skin in gltf.get("skins", []):
        if "inverseBindMatrices" in skin:
            rows, tstr = read_f32(skin["inverseBindMatrices"])
            skin["inverseBindMatrices"] = add_f32_acc(rows, tstr, with_minmax=False)

    for anim in gltf.get("animations", []):
        old_samplers = anim.get("samplers", [])
        new_samplers = []
        for ch in anim.get("channels", []):
            smp = old_samplers[ch["sampler"]]
            t_rows, _ = read_f32(smp["input"])
            v_rows, v_type = read_f32(smp["output"])
            is_quat = ch.get("target", {}).get("path") == "rotation"
            if is_constant(v_rows, is_quat):
                t_rows = [t_rows[0], t_rows[-1]]
                v_rows = [v_rows[0], v_rows[0]]
            in_acc = add_f32_acc(t_rows, "SCALAR", with_minmax=True)
            out_acc = add_f32_acc(v_rows, v_type, with_minmax=False)
            ch["sampler"] = len(new_samplers)
            new_samplers.append({
                "input": in_acc,
                "interpolation": smp.get("interpolation", "LINEAR"),
                "output": out_acc,
            })
        anim["samplers"] = new_samplers

    while len(new_bin) % 4:
        new_bin.append(0)
    gltf["bufferViews"] = new_bvs
    gltf["accessors"] = new_accs
    gltf["buffers"] = [{"byteLength": len(new_bin)}]

    new_json = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(new_json) % 4:
        new_json += b" "
    total_len = 12 + 8 + len(new_json) + 8 + len(new_bin)
    with open(glb_path, "wb") as f:
        f.write(struct.pack("<III", magic, version, total_len))
        f.write(struct.pack("<II", len(new_json), json_type))
        f.write(new_json)
        f.write(struct.pack("<II", len(new_bin), bin_type))
        f.write(new_bin)


if __name__ == "__main__":
    main()

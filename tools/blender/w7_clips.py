"""Shared clip-building helpers for every Whiskey 7 clip pack (anim_pack*.py).

One place for: UAL mocap sampling, retarget onto the W7 rig (armature-space, pelvis x1.0353),
pose layers (bone deltas, w7_poses fidgets), seated/standing base poses, keyframing, GLB export
(scale / non-pelvis translation / finger channels stripped), and the per-pack clip list.

A pack script does:  arm, w7_rest_pelvis = load_rig()  ->  build frames  ->
                     export_pack(arm, specs, "packN_name.glb")  ->  write_clip_entries("packN_name.glb", entries)
Never edit clips.json by hand: it is rebuilt from every assets/men/anims/*.clips.json (clips_index.py).
Extracted from anim_pack1.py by Claude (session 23); pack1 output is byte-identical before/after.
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

import w7_poses  # noqa: E402
import clips_index  # noqa: E402

REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
# W7_RIG overrides the rig path (only for Blender builds without Draco, e.g. pip bpy on Linux).
RIG_PATH = os.environ.get("W7_RIG") or os.path.join(REPO_ROOT, "assets/men/rig/trooper_streak.glb")
UAL1_PATH = os.path.join(REPO_ROOT, "tools/blender/sources/quaternius-anim/UAL1_Standard.glb")
UAL2_PATH = os.path.join(REPO_ROOT, "tools/blender/sources/quaternius-anim/UAL2_Standard.glb")
ANIMS_DIR = os.path.join(REPO_ROOT, "assets/men/anims")

FPS = 30
PELVIS_SCALE = 0.9491 / 0.9167  # ~1.0353
FLOOR_Z = -0.480                # trooper_streak.glb origin is seat-top; soles at -0.480 m

# Drop finger tracks where the hand shape doesn't change to keep pack1.glb compact
FINGER_PREFIXES = ("index_", "middle_", "ring_", "pinky_", "thumb_")


def is_finger_bone(name):
    return name.startswith(FINGER_PREFIXES)


def smoothstep(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3.0 - 2.0 * x)


def bell(t, t0, t1, ramp=0.25):
    """Smooth 0 -> 1 -> 0 envelope over [t0, t1] with cosine/smoothstep ramps."""
    if t <= t0 or t >= t1:
        return 0.0
    dur = t1 - t0
    r = min(ramp, dur * 0.45)
    if t < t0 + r:
        return smoothstep((t - t0) / r)
    if t > t1 - r:
        return smoothstep((t1 - t) / r)
    return 1.0


def assign_action(arm, action):
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action
    if hasattr(arm.animation_data, "action_slot") and hasattr(action, "slots") and len(action.slots) > 0:
        arm.animation_data.action_slot = action.slots[0]


def sample_ual_clip(ual_path, clip_name, times_sec, rest_relative=True):
    """Import UAL GLB in a clean scene, sample clip at given times (seconds).

    Returns list of dicts: {bone_name: (quat_armature_or_basis, pelvis_world_pos)}
    If rest_relative=True, returns armature-space bone rotations (world_rot) and
    pelvis height above floor, so retargeting preserves true bone directions
    regardless of rest-pose angle differences.
    If rest_relative=False, returns raw local matrix_basis quaternions.
    """
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=ual_path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    act = bpy.data.actions[clip_name]
    assign_action(arm, act)
    f0, f1 = act.frame_range
    dur_frames = max(1.0, f1 - f0)
    # UAL GLBs are 24 fps
    src_fps = 24.0
    clip_dur = dur_frames / src_fps

    bone_order = []
    def walk(b):
        bone_order.append(b.name)
        for c in b.children:
            walk(c)
    for b in arm.data.bones:
        if b.parent is None:
            walk(b)

    rest_pelvis = arm.data.bones["pelvis"].head_local.copy()
    samples = []
    for t in times_sec:
        u = (t / clip_dur) if clip_dur > 0 else 0.0
        u = max(0.0, min(1.0, u))
        fr = f0 + u * dur_frames
        bpy.context.scene.frame_set(int(round(fr)), subframe=fr - int(round(fr)))
        bpy.context.view_layer.update()
        pelvis_pb = arm.pose.bones["pelvis"]
        pelvis_pos = (arm.matrix_world @ pelvis_pb.head).copy()
        rots = {}
        for bn in bone_order:
            pb = arm.pose.bones[bn]
            if rest_relative:
                rots[bn] = pb.matrix.to_3x3().to_quaternion().copy()
            else:
                rots[bn] = pb.matrix_basis.to_quaternion().copy()
        samples.append((rots, pelvis_pos))
    return bone_order, rest_pelvis, samples


def set_pelvis_armature_pos(arm, target_arm_pos):
    """Set pelvis pose.location so pelvis.head lands at target_arm_pos in armature space."""
    pb = arm.pose.bones["pelvis"]
    delta_arm = target_arm_pos - pb.bone.head_local
    pb.location = pb.bone.matrix_local.to_3x3().inverted() @ delta_arm


def apply_armature_space_pose(dst_arm, bone_order, target_world_rots, pelvis_arm_pos, skip_fingers=True):
    """Set dst_arm pose so each bone's armature-space orientation matches target_world_rots.
    Leaves `root` unrotated/unkeyed; converts pelvis_arm_pos into pelvis bone-local space.
    """
    for bn in bone_order:
        if bn == "root":
            continue
        if skip_fingers and is_finger_bone(bn):
            continue
        pb = dst_arm.pose.bones.get(bn)
        if pb is None or bn not in target_world_rots:
            continue
        target_w = target_world_rots[bn].to_matrix()
        if pb.parent is None or pb.parent.name == "root":
            parent_w = mathutils.Matrix.Identity(3)
            rest_rel = (
                pb.parent.bone.matrix_local.to_3x3().inverted() @ pb.bone.matrix_local.to_3x3()
                if pb.parent else pb.bone.matrix_local.to_3x3()
            )
        else:
            p_rot = target_world_rots.get(pb.parent.name)
            parent_w = p_rot.to_matrix() if p_rot is not None else pb.parent.matrix.to_3x3()
            rest_rel = pb.parent.bone.matrix_local.to_3x3().inverted() @ pb.bone.matrix_local.to_3x3()
        local_mat = parent_w.inverted() @ target_w
        basis_mat = rest_rel.inverted() @ local_mat
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = basis_mat.to_quaternion()
        if bn == "pelvis" and pelvis_arm_pos is not None:
            set_pelvis_armature_pos(dst_arm, pelvis_arm_pos)
    bpy.context.view_layer.update()


def apply_raw_basis_pose(dst_arm, bone_order, raw_quats, pelvis_arm_pos):
    """Apply raw UAL local basis quaternions directly (for retarget-compare.jpg)."""
    for bn in bone_order:
        if bn == "root":
            continue
        pb = dst_arm.pose.bones.get(bn)
        if pb is None or bn not in raw_quats:
            continue
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = raw_quats[bn]
        if bn == "pelvis" and pelvis_arm_pos is not None:
            set_pelvis_armature_pos(dst_arm, pelvis_arm_pos)
    bpy.context.view_layer.update()


def add_bone_delta(arm, bone_name, rx_deg, ry_deg, rz_deg, order="XYZ", weight=1.0):
    pb = arm.pose.bones.get(bone_name)
    if pb is None or weight == 0.0:
        return
    eul = mathutils.Euler(
        (math.radians(rx_deg * weight), math.radians(ry_deg * weight), math.radians(rz_deg * weight)),
        order,
    )
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = pb.rotation_quaternion @ eul.to_quaternion()


def apply_fidget_dict(arm, fidget_name, weight):
    if weight == 0.0:
        return
    for bn, (rx, ry, rz, order) in w7_poses.FIDGETS[fidget_name].items():
        add_bone_delta(arm, bn, rx, ry, rz, order, weight)




def create_action_from_frames(arm, name, frames_data):
    """Create a Blender Action from a list of (frame_idx, {bone: quat}, pelvis_loc) tuples.

    Only keys bones whose rotation varies or differs from identity, and location on pelvis only.
    Never keys scale.
    """
    act = bpy.data.actions.new(name=name)
    assign_action(arm, act)

    # Determine which bones are actually animated (skip static fingers)
    all_bones = list(frames_data[0][1].keys())
    active_bones = []
    for bn in all_bones:
        if bn == "root" or is_finger_bone(bn):
            continue
        q0 = frames_data[0][1][bn]
        if any(q.rotation_difference(q0).angle > 1e-4 for _, rots, _ in frames_data for q in [rots[bn]]) or q0.angle > 1e-3:
            active_bones.append(bn)

    for fr, rots, p_loc in frames_data:
        for bn in active_bones:
            pb = arm.pose.bones[bn]
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = rots[bn]
            pb.keyframe_insert(data_path="rotation_quaternion", frame=fr)
            if bn == "pelvis":
                pb.location = p_loc
                pb.keyframe_insert(data_path="location", frame=fr)
    return act


def capture_pose(arm):
    rots = {pb.name: pb.rotation_quaternion.copy() for pb in arm.pose.bones}
    ploc = arm.pose.bones["pelvis"].location.copy()
    return rots, ploc


def blend_poses(arm, pose_a, pose_b, alpha):
    rots_a, loc_a = pose_a
    rots_b, loc_b = pose_b
    for pb in arm.pose.bones:
        bn = pb.name
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = rots_a[bn].slerp(rots_b[bn], alpha)
        if bn == "pelvis":
            pb.location = loc_a.lerp(loc_b, alpha)


def make_seated_pose(arm, bone_order, ual_rot, ual_ppos, ual_rest_pelvis, w7_rest_pelvis, sit_y_shift):
    """Apply UAL Sitting_Idle_Loop frame and adjust for W7 seat & 40kg kit clearance."""
    dp = (ual_ppos - ual_rest_pelvis) * PELVIS_SCALE
    ppos = mathutils.Vector((
        w7_rest_pelvis.x + dp.x,
        w7_rest_pelvis.y + dp.y + sit_y_shift,
        w7_rest_pelvis.z + dp.z - 0.015,
    ))
    apply_armature_space_pose(arm, bone_order, ual_rot, ppos)
    # Slight forward perch & knee splay so reserve clears thighs and pack clears wall
    add_bone_delta(arm, "pelvis", -3.0, 0.0, 0.0)
    add_bone_delta(arm, "spine_01", 3.0, 0.0, 0.0)
    add_bone_delta(arm, "spine_02", 3.0, 0.0, 0.0)
    add_bone_delta(arm, "thigh_l", 3.5, 0.0, -7.0)
    add_bone_delta(arm, "calf_l", -3.5, 0.0, 0.0)
    add_bone_delta(arm, "thigh_r", 3.5, 0.0, 7.0)
    add_bone_delta(arm, "calf_r", -3.5, 0.0, 0.0)
    # Keep hands comfortably in lap / clear of reserve
    add_bone_delta(arm, "upperarm_l", 4.0, 0.0, -4.0, order="ZXY")
    add_bone_delta(arm, "upperarm_r", 4.0, 0.0, 4.0, order="ZXY")


def make_standing_pose_base(arm, bone_order, ual_rot, stand_arm_pos, right_arm_hooked=True):
    """Apply standing pose at stand_arm_pos (origin X/Y, floor-calibrated Z)."""
    apply_armature_space_pose(arm, bone_order, ual_rot, stand_arm_pos)
    # Slight braced knee flex
    add_bone_delta(arm, "thigh_l", -6.0, 0.0, -3.0)
    add_bone_delta(arm, "calf_l", 10.0, 0.0, 1.0)
    add_bone_delta(arm, "foot_l", -4.0, 0.0, 0.0)
    add_bone_delta(arm, "thigh_r", -6.0, 0.0, 3.0)
    add_bone_delta(arm, "calf_r", 10.0, 0.0, -1.0)
    add_bone_delta(arm, "foot_r", -4.0, 0.0, 0.0)

    if right_arm_hooked:
        # Right arm raised to shoulder/head height holding static line
        pb_cr = arm.pose.bones["clavicle_r"]
        pb_ur = arm.pose.bones["upperarm_r"]
        pb_lr = arm.pose.bones["lowerarm_r"]
        pb_hr = arm.pose.bones["hand_r"]
        pb_cr.rotation_quaternion = mathutils.Euler((math.radians(4), 0, math.radians(-14)), "XYZ").to_quaternion()
        pb_ur.rotation_quaternion = mathutils.Euler((math.radians(48), math.radians(10), math.radians(-42)), "ZXY").to_quaternion()
        pb_lr.rotation_quaternion = mathutils.Euler((math.radians(44), math.radians(-10), math.radians(-10)), "XYZ").to_quaternion()
        pb_hr.rotation_quaternion = mathutils.Euler((math.radians(-8), math.radians(-6), math.radians(6)), "XYZ").to_quaternion()
        # Left hand resting on chest reserve
        pb_cl = arm.pose.bones["clavicle_l"]
        pb_ul = arm.pose.bones["upperarm_l"]
        pb_ll = arm.pose.bones["lowerarm_l"]
        pb_hl = arm.pose.bones["hand_l"]
        pb_cl.rotation_quaternion = mathutils.Euler((math.radians(2), 0, math.radians(-6)), "XYZ").to_quaternion()
        pb_ul.rotation_quaternion = mathutils.Euler((math.radians(20), math.radians(-12), math.radians(-70)), "ZXY").to_quaternion()
        pb_ll.rotation_quaternion = mathutils.Euler((math.radians(90), math.radians(32), math.radians(24)), "XYZ").to_quaternion()
        pb_hl.rotation_quaternion = mathutils.Euler((math.radians(-8), math.radians(-10), math.radians(10)), "XYZ").to_quaternion()




def load_rig():
    """Fresh scene with only the W7 armature. Returns (arm, w7_rest_pelvis)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=RIG_PATH)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    w7_rest_pelvis = arm.data.bones["pelvis"].head_local.copy()
    for o in list(bpy.data.objects):
        if o is not arm:
            bpy.data.objects.remove(o, do_unlink=True)
    return arm, w7_rest_pelvis


def export_pack(arm, specs, glb_name):
    """specs = [(clip_name, frames)] with frames = [(frame, rots, pelvis_loc)].
    Writes assets/men/anims/<glb_name>: one glTF animation per clip, rotations + pelvis translation only."""
    out_glb = os.path.join(ANIMS_DIR, glb_name)
    bpy.context.scene.render.fps = FPS
    arm.animation_data_create()
    for name, fdata in specs:
        act = create_action_from_frames(arm, name, fdata)
        act.use_fake_user = True
        track = arm.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 0, act)
        strip.action_frame_start = 0
        strip.action_frame_end = len(fdata) - 1

    # Clear active action so NLA tracks export cleanly as separate glTF animations
    arm.animation_data.action = None

    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_frame_range=False,
        export_force_sampling=True,
        export_sampling_interpolation_fallback="LINEAR",
        export_yup=True,
        export_apply=False,
    )
    strip_glb_channels(out_glb)
    return out_glb


def strip_glb_channels(out_glb):
    """Drop scale channels, translation on any bone but pelvis, and finger rotations."""
    with open(out_glb, "rb") as f:
        raw = f.read()
    magic, version, _ = struct.unpack_from("<III", raw, 0)
    json_len, json_type = struct.unpack_from("<II", raw, 12)
    gltf = json.loads(raw[20 : 20 + json_len].decode("utf-8"))
    rest = raw[20 + json_len :]
    nodes = gltf.get("nodes", [])
    for anim in gltf.get("animations", []):
        kept = []
        for ch in anim.get("channels", []):
            tgt = ch.get("target", {})
            path = tgt.get("path")
            node_idx = tgt.get("node")
            node_name = nodes[node_idx].get("name", "") if node_idx is not None and node_idx < len(nodes) else ""
            if path == "scale":
                continue
            if path == "translation" and node_name != "pelvis":
                continue
            if path == "rotation" and is_finger_bone(node_name):
                continue
            kept.append(ch)
        anim["channels"] = kept
    new_json = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    pad = (-len(new_json)) % 4
    new_json += b" " * pad
    total_len = 12 + 8 + len(new_json) + len(rest)
    with open(out_glb, "wb") as f:
        f.write(struct.pack("<III", magic, version, total_len))
        f.write(struct.pack("<II", len(new_json), json_type))
        f.write(new_json)
        f.write(rest)


def write_clip_entries(glb_name, entries):
    """Write this pack's clip list (assets/men/anims/<pack>.clips.json), then rebuild clips.json."""
    for e in entries:
        e.setdefault("file", glb_name)
    side = os.path.join(ANIMS_DIR, os.path.splitext(glb_name)[0] + ".clips.json")
    with open(side, "w", encoding="utf-8") as f:
        json.dump(entries, f, indent=2)
        f.write("\n")
    clips_index.rebuild(ANIMS_DIR)
    size_kb = os.path.getsize(os.path.join(ANIMS_DIR, glb_name)) / 1024.0
    print(f"Wrote {glb_name} ({size_kb:.1f} KB), {os.path.basename(side)} and clips.json")


# ---------------------------------------------------------------------------
# Seated neutral: the pose every seated idle loops through and every seated one-off starts and ends in.
# It is exactly idle_nervous frame 0 (UAL1 Sitting_Idle_Loop t=0 through make_seated_pose), so clips built
# in different packs at the same time still meet without a snap. anim_check.py can't see a `from` idle in
# another pack file, so each pack script runs check_pose_ends() itself and prints the result.

def sample_seated_idle(n_frames=270, span_sec=1.67):
    """Call BEFORE load_rig() (it resets the scene). Returns (bone_order, ual_rest_pelvis, samples)."""
    times = [(i / n_frames) * span_sec for i in range(n_frames + 1)]
    return sample_ual_clip(UAL1_PATH, "Sitting_Idle_Loop", times, rest_relative=True)


def seat_y_shift(w7_rest_pelvis, ual_rest_pelvis, sit_samples):
    """Shift that puts the UAL seated pelvis onto the W7 seat-top origin (y = 0), as pack1 does."""
    return -w7_rest_pelvis.y - (sit_samples[0][1].y - ual_rest_pelvis.y) * PELVIS_SCALE


def seated_neutral(arm, bone_order, ual_rest_pelvis, w7_rest_pelvis, sit_samples):
    """Pose the rig in the seated neutral and return it as (rots, pelvis_loc) (same shape as capture_pose)."""
    shift = seat_y_shift(w7_rest_pelvis, ual_rest_pelvis, sit_samples)
    rot0, ppos0 = sit_samples[0]
    make_seated_pose(arm, bone_order, rot0, ppos0, ual_rest_pelvis, w7_rest_pelvis, shift)
    return capture_pose(arm)


def pose_diff_deg(pose_a, pose_b):
    """Largest bone rotation difference in degrees (fingers and root ignored) -> (deg, bone)."""
    worst, worst_bone = 0.0, ""
    for bn, qa in pose_a[0].items():
        if bn == "root" or is_finger_bone(bn) or bn not in pose_b[0]:
            continue
        d = math.degrees(qa.rotation_difference(pose_b[0][bn]).angle)
        if d > worst:
            worst, worst_bone = d, bn
    return worst, worst_bone


def check_pose_ends(name, frames, ref_pose, ref_name="seated_neutral", limit_deg=3.0):
    """Print PASS/FAIL: first and last frame of `frames` within limit_deg of ref_pose. Returns True on PASS."""
    first = (frames[0][1], frames[0][2])
    last = (frames[-1][1], frames[-1][2])
    d0, b0 = pose_diff_deg(first, ref_pose)
    d1, b1 = pose_diff_deg(last, ref_pose)
    ok = d0 <= limit_deg and d1 <= limit_deg
    print(f"[{name}] ends_vs_{ref_name}: {'PASS' if ok else 'FAIL'} "
          f"(start {d0:.2f} deg on {b0}, end {d1:.2f} deg on {b1}, allowed {limit_deg})")
    return ok

"""Build pack3_sleep_pray.glb + pack3_sleep_pray.clips.json (NEON-051).

Seven clips for the two sleepers and two praying men, plus their story moments:
  idle_sleep        (13.0 s, loop)  — Port 5: slumped forward on reserve, heavy breath, micro-nod
  idle_sleep_back   (14.0 s, loop)  — Starboard 5: head back against wall, rolled, vibe-slide
  idle_pray_rosary  (10.0 s, loop)  — Port 2: bowed, hands at chest w/ rosary, 3 bead advances + chin lift
  idle_pray         (12.0 s, loop)  — Starboard 4: bowed, hands clasped on reserve, slow squeeze
  once_wake_jolt    (2.0 s, once)   — from idle_sleep -> seated_neutral: freeze, snap up, look L/R, settle
  idle_awake_after  (9.0 s, loop)   — seated_neutral at f0: rattled fast breath, reserve grip, 2 window looks
  once_cross_self   (3.0 s, once)   — from idle_pray_rosary: forehead -> chest -> L shoulder -> R shoulder -> chest

Usage (one command, headless):
  blender --background --python tools/blender/anim_pack3_sleep_pray.py
"""

import math
import os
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
    bell,
    blend_poses,
    capture_pose,
    check_pose_ends,
    export_pack,
    load_rig,
    pose_diff_deg,
    sample_seated_idle,
    seated_neutral,
    smoothstep,
    write_clip_entries,
)


def asym_breath(phase, inhale=0.40):
    """Smooth asymmetric 0 -> 1 -> 0 wave for phase in [0, 1); 0 at phase=0 and 1."""
    p = phase % 1.0
    if p < inhale:
        return smoothstep(p / inhale)
    return 1.0 - smoothstep((p - inhale) / (1.0 - inhale))


def ease_out_cubic(x):
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def aim_bone_armature(arm, bn, target_dir, up_hint=(0.0, 0.0, 1.0)):
    """Orient pose bone `bn` so its +Y axis points along `target_dir` in armature space."""
    pb = arm.pose.bones[bn]
    d = mathutils.Vector(target_dir).normalized()
    up = mathutils.Vector(up_hint).normalized()
    if abs(d.dot(up)) > 0.98:
        up = mathutils.Vector((1.0, 0.0, 0.0))
    x_ax = d.cross(up).normalized()
    z_ax = x_ax.cross(d).normalized()
    target_w = mathutils.Matrix((
        (x_ax.x, d.x, z_ax.x),
        (x_ax.y, d.y, z_ax.y),
        (x_ax.z, d.z, z_ax.z),
    ))
    parent_w = pb.parent.matrix.to_3x3() if pb.parent else mathutils.Matrix.Identity(3)
    rest_rel = (
        pb.parent.bone.matrix_local.to_3x3().inverted() @ pb.bone.matrix_local.to_3x3()
        if pb.parent else pb.bone.matrix_local.to_3x3()
    )
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = (rest_rel.inverted() @ (parent_w.inverted() @ target_w)).to_quaternion()
    bpy.context.view_layer.update()


def set_arm_aim(arm, side, upper_dir, lower_dir, clav_eul=(0.0, 0.0, 0.0), hand_eul=(0.0, 0.0, 0.0)):
    """Set clavicle, upperarm, lowerarm (via armature-space aim) and hand rotation for side ('l' or 'r')."""
    s = side
    add_bone_delta(arm, f"clavicle_{s}", clav_eul[0], clav_eul[1], clav_eul[2])
    bpy.context.view_layer.update()
    aim_bone_armature(arm, f"upperarm_{s}", upper_dir)
    aim_bone_armature(arm, f"lowerarm_{s}", lower_dir)
    pb_h = arm.pose.bones[f"hand_{s}"]
    pb_h.rotation_mode = "QUATERNION"
    pb_h.rotation_quaternion = mathutils.Euler(
        (math.radians(hand_eul[0]), math.radians(hand_eul[1]), math.radians(hand_eul[2])),
        "XYZ",
    ).to_quaternion()
    bpy.context.view_layer.update()


def copy_bones(arm, src_rots, bone_names):
    for bn in bone_names:
        pb = arm.pose.bones.get(bn)
        if pb is not None and bn in src_rots:
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = src_rots[bn].copy()


ARM_BONES = ("upperarm_l", "lowerarm_l", "hand_l", "upperarm_r", "lowerarm_r", "hand_r")


def build_idle_sleep(arm, base_pose):
    """13.0 s (390 frames), loop — Port 5 slumped forward on the reserve (§5)."""
    # Precompute base slumped arm local rotations (kept constant so arms ride with breathing spine/clavicles)
    blend_poses(arm, base_pose, base_pose, 1.0)
    add_bone_delta(arm, "spine_01", 6.0, 0.0, 0.0)
    add_bone_delta(arm, "spine_02", 8.0, 0.0, 0.0)
    add_bone_delta(arm, "spine_03", 7.0, 0.0, 0.0)
    # Elbows near ribs/sides clear of reserve; forearms resting naturally across top of reserve
    set_arm_aim(
        arm, "l",
        upper_dir=(0.34, -0.56, -0.75),
        lower_dir=(-0.70, -0.54, 0.47),
        clav_eul=(2.0, 0.0, 0.0),
        hand_eul=(-6.0, 12.0, -8.0),
    )
    set_arm_aim(
        arm, "r",
        upper_dir=(-0.34, -0.56, -0.75),
        lower_dir=(0.70, -0.54, 0.49),
        clav_eul=(2.0, 0.0, 0.0),
        hand_eul=(-6.0, -12.0, 8.0),
    )
    sleep_arm_rots = capture_pose(arm)[0]

    n_frames = 390
    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        blend_poses(arm, base_pose, base_pose, 1.0)

        # Heavy 6.5 s breathing cycle (2 full cycles in 13.0 s)
        br = asym_breath(t / 6.5, inhale=0.38)

        # Micro-nod slip (+11 deg over 1.5 s) -> sharp 0.5 s half-catch -> settle
        nod_slip = 0.0
        nod_roll = 0.0
        sh_twitch = 0.0
        if 6.2 <= t < 7.7:
            k = smoothstep((t - 6.2) / 1.5)
            nod_slip = 11.0 * k
            nod_roll = 7.0 * k
        elif 7.7 <= t < 8.2:
            k = ease_out_cubic((t - 7.7) / 0.5)
            nod_slip = 11.0 * (1.0 - k) - 4.0 * k
            nod_roll = 7.0 * (1.0 - k)
            sh_twitch = math.sin(math.pi * (t - 7.7) / 0.5)
        elif 8.2 <= t < 9.6:
            k = smoothstep((t - 8.2) / 1.4)
            nod_slip = -4.0 * (1.0 - k)

        # Slumped forward spine (spine_01 constant, breath in spine_02/03)
        add_bone_delta(arm, "spine_01", 6.0, 0.0, 0.0)
        add_bone_delta(arm, "spine_02", 8.0 - 2.2 * br, 0.0, 0.0)
        add_bone_delta(arm, "spine_03", 7.0 - 1.8 * br, 0.0, 0.0)

        # Head hanging ~40 deg down (clearly slumped asleep from across the cabin)
        add_bone_delta(arm, "neck_01", 17.0 - 1.2 * br + 0.45 * nod_slip, 0.0, 0.3 * nod_roll)
        add_bone_delta(arm, "Head", 22.0 - 1.5 * br + 0.55 * nod_slip, 0.0, 0.7 * nod_roll)

        sh_lift = 2.0 * br + 3.0 * sh_twitch
        add_bone_delta(arm, "clavicle_l", 2.0 - 1.0 * br, 0.0, sh_lift)
        add_bone_delta(arm, "clavicle_r", 2.0 - 1.0 * br, 0.0, -sh_lift)
        copy_bones(arm, sleep_arm_rots, ARM_BONES)

        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    frames[-1] = (n_frames, frames[0][1], frames[0][2])
    return frames


def build_idle_sleep_back(arm, base_pose):
    """14.0 s (420 frames), loop — Starboard 5 head back against wall, rolled, vibe-slide (§6)."""
    n_frames = 420
    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        blend_poses(arm, base_pose, base_pose, 1.0)

        # Slow 7.0 s breathing cycle (2 cycles in 14.0 s)
        br = asym_breath(t / 7.0, inhale=0.40)

        # One vibration slide (+7 deg extra roll over 1.0 s, hold, slow settle)
        slide = bell(t, 6.8, 10.8, ramp=1.0)

        # Reclined slightly against T-5 main pack/wall (spine_01 static, breath in spine_02/03)
        add_bone_delta(arm, "spine_01", -2.0, 0.0, 0.0)
        add_bone_delta(arm, "spine_02", -3.0 - 2.0 * br, 0.0, 0.0)
        add_bone_delta(arm, "spine_03", -2.5 - 1.5 * br, 0.0, 0.0)

        # Head tilted back (chin up = mouth-open read) and rolled ~13 deg to right
        add_bone_delta(arm, "neck_01", -10.0 - 0.8 * br - 1.0 * slide, -3.0, -4.5 - 2.0 * slide)
        add_bone_delta(arm, "Head", -15.0 - 1.0 * br - 1.5 * slide, -5.0, -8.5 - 5.0 * slide)

        # Shoulders & limp arms resting down on thighs beside the reserve
        add_bone_delta(arm, "clavicle_l", -1.5 * br, 0.0, 2.5 * br)
        add_bone_delta(arm, "clavicle_r", -1.5 * br, 0.0, -2.5 * br)
        add_bone_delta(arm, "upperarm_l", -6.0, 0.0, -4.0, order="ZXY")
        add_bone_delta(arm, "upperarm_r", -6.0, 0.0, 4.0, order="ZXY")
        add_bone_delta(arm, "lowerarm_l", -8.0, 0.0, 0.0)
        add_bone_delta(arm, "lowerarm_r", -8.0, 0.0, 0.0)

        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    frames[-1] = (n_frames, frames[0][1], frames[0][2])
    return frames


def precompute_rosary_arms(arm, base_pose):
    """Compute base rosary arm local rotations clear of the chest reserve."""
    blend_poses(arm, base_pose, base_pose, 1.0)
    add_bone_delta(arm, "spine_01", 4.5, 0.0, 0.0)
    add_bone_delta(arm, "spine_02", 5.5, 0.0, 0.0)
    add_bone_delta(arm, "spine_03", 5.0, 0.0, 0.0)
    # Elbows tucked near ribs clear of reserve; hands held neatly at chest height above reserve
    set_arm_aim(
        arm, "l",
        upper_dir=(0.26, -0.50, -0.83),
        lower_dir=(-0.58, -0.46, 0.67),
        clav_eul=(2.0, 0.0, 0.0),
        hand_eul=(-10.0, -18.0, 12.0),
    )
    set_arm_aim(
        arm, "r",
        upper_dir=(-0.26, -0.50, -0.83),
        lower_dir=(0.58, -0.46, 0.67),
        clav_eul=(2.0, 0.0, 0.0),
        hand_eul=(-10.0, 18.0, -12.0),
    )
    return capture_pose(arm)[0]


def apply_rosary_pose(arm, base_pose, rosary_arm_rots, br=0.0, bead=0.0, lift=0.0):
    """Apply bowed rosary-holding pose (shared by idle_pray_rosary and once_cross_self)."""
    blend_poses(arm, base_pose, base_pose, 1.0)

    # Spine bowed ~15 deg forward (spine_01 static, breath in spine_02/03)
    add_bone_delta(arm, "spine_01", 4.5, 0.0, 0.0)
    add_bone_delta(arm, "spine_02", 5.5 - 1.8 * br, 0.0, 0.0)
    add_bone_delta(arm, "spine_03", 5.0 - 1.4 * br, 0.0, 0.0)

    # Head bowed ~32 deg down (+2 deg on bead advance, +5 deg on chin lift)
    add_bone_delta(arm, "neck_01", 14.0 - 0.8 * br + 1.0 * bead + 2.0 * lift, 0.0, 0.0)
    add_bone_delta(arm, "Head", 18.0 - 1.0 * br + 1.5 * bead + 3.5 * lift, 0.0, 0.0)

    add_bone_delta(arm, "clavicle_l", 2.0, 0.0, 0.0)
    add_bone_delta(arm, "clavicle_r", 2.0, 0.0, 0.0)
    copy_bones(arm, rosary_arm_rots, ARM_BONES)

    # Chin lift (~7 cm up via elbow flexion) and bead advance (right wrist/forearm twitch)
    if lift > 0.0:
        add_bone_delta(arm, "upperarm_l", 8.0 * lift, 0.0, 0.0)
        add_bone_delta(arm, "upperarm_r", 8.0 * lift, 0.0, 0.0)
        add_bone_delta(arm, "lowerarm_l", 14.0 * lift, 0.0, 0.0)
        add_bone_delta(arm, "lowerarm_r", 14.0 * lift, 0.0, 0.0)
    if bead > 0.0:
        add_bone_delta(arm, "lowerarm_r", 4.0 * bead, 0.0, 0.0)
        add_bone_delta(arm, "hand_r", 10.0 * bead, 14.0 * bead, -8.0 * bead)


def build_idle_pray_rosary(arm, base_pose, rosary_arm_rots):
    """10.0 s (300 frames), loop — Port 2 bowed, rosary in hands, 3 beads + 1 chin lift (§3)."""
    n_frames = 300
    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        br = asym_breath(t / 5.0, inhale=0.40)

        # 3 bead advances (0.4 s each)
        bead = (
            bell(t, 1.0, 1.4, ramp=0.14)
            + bell(t, 3.0, 3.4, ramp=0.14)
            + bell(t, 5.0, 5.4, ramp=0.14)
        )
        # One lift toward chin (1.5 s)
        lift = bell(t, 6.8, 8.3, ramp=0.42)

        apply_rosary_pose(arm, base_pose, rosary_arm_rots, br=br, bead=bead, lift=lift)
        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    frames[-1] = (n_frames, frames[0][1], frames[0][2])
    return frames


def build_idle_pray(arm, base_pose):
    """12.0 s (360 frames), loop — Starboard 4 hands clasped on reserve, head ~28 deg, 1 squeeze (§4)."""
    # Precompute base clasped arm pose clear of the chest reserve
    blend_poses(arm, base_pose, base_pose, 1.0)
    add_bone_delta(arm, "spine_01", 4.0, 0.0, 0.0)
    add_bone_delta(arm, "spine_02", 5.0, 0.0, 0.0)
    add_bone_delta(arm, "spine_03", 4.5, 0.0, 0.0)
    # Elbows near ribs; forearms in a natural V resting across top of reserve, hands clasped at midline
    set_arm_aim(
        arm, "l",
        upper_dir=(0.32, -0.56, -0.76),
        lower_dir=(-0.68, -0.46, 0.57),
        clav_eul=(2.0, 0.0, 0.0),
        hand_eul=(-8.0, -24.0, 16.0),
    )
    set_arm_aim(
        arm, "r",
        upper_dir=(-0.32, -0.56, -0.76),
        lower_dir=(0.68, -0.46, 0.57),
        clav_eul=(2.0, 0.0, 0.0),
        hand_eul=(-8.0, 24.0, -16.0),
    )
    pray_arm_rots = capture_pose(arm)[0]

    n_frames = 360
    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        blend_poses(arm, base_pose, base_pose, 1.0)

        # Slow calming breathing: 6.0 s cycle (2 cycles in 12.0 s)
        br = asym_breath(t / 6.0, inhale=0.40)

        # Mostly still holds with one slow squeeze (1.0 s press, hold, slow settle)
        sq = bell(t, 5.0, 7.6, ramp=0.95)

        add_bone_delta(arm, "spine_01", 4.0, 0.0, 0.0)
        add_bone_delta(arm, "spine_02", 5.0 - 1.5 * br + 1.2 * sq, 0.0, 0.0)
        add_bone_delta(arm, "spine_03", 4.5 - 1.2 * br + 1.4 * sq, 0.0, 0.0)

        # Head bowed ~28 deg, dips to ~32 deg during squeeze
        add_bone_delta(arm, "neck_01", 12.0 - 0.6 * br + 1.8 * sq, 0.0, 0.0)
        add_bone_delta(arm, "Head", 16.0 - 0.8 * br + 2.4 * sq, 0.0, 0.0)

        add_bone_delta(arm, "clavicle_l", 2.0 + 2.5 * sq, 0.0, 1.5 * br - 2.0 * sq)
        add_bone_delta(arm, "clavicle_r", 2.0 + 2.5 * sq, 0.0, -1.5 * br + 2.0 * sq)
        copy_bones(arm, pray_arm_rots, ARM_BONES)

        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    frames[-1] = (n_frames, frames[0][1], frames[0][2])
    return frames


def build_once_wake_jolt(arm, base_pose, sleep_start_pose):
    """2.0 s (60 frames), non-loop — from idle_sleep -> seated_neutral (§7)."""
    # 1. Snap-up peak pose (t=0.45 s): upright + startle overshoot, hands gripping reserve sides
    blend_poses(arm, base_pose, base_pose, 1.0)
    add_bone_delta(arm, "spine_01", -2.5, 0.0, 0.0)
    add_bone_delta(arm, "spine_02", -3.0, 0.0, 0.0)
    add_bone_delta(arm, "spine_03", -2.0, 0.0, 0.0)
    add_bone_delta(arm, "neck_01", -3.0, 0.0, 0.0)
    add_bone_delta(arm, "Head", -5.0, 0.0, 0.0)
    add_bone_delta(arm, "thigh_l", 0.0, 0.0, 2.5)
    add_bone_delta(arm, "thigh_r", 0.0, 0.0, -2.5)
    set_arm_aim(
        arm, "l",
        upper_dir=(0.42, -0.62, -0.66),
        lower_dir=(0.04, -0.94, 0.34),
        clav_eul=(-3.0, 0.0, 6.0),
        hand_eul=(8.0, -10.0, 8.0),
    )
    set_arm_aim(
        arm, "r",
        upper_dir=(-0.42, -0.62, -0.66),
        lower_dir=(-0.04, -0.94, 0.34),
        clav_eul=(-3.0, 0.0, -6.0),
        hand_eul=(8.0, 10.0, -8.0),
    )
    snap_pose = capture_pose(arm)

    # 2. Look 25 deg left (t=0.85 s)
    blend_poses(arm, base_pose, base_pose, 1.0)
    add_bone_delta(arm, "spine_02", -1.0, 2.0, 0.0)
    add_bone_delta(arm, "neck_01", -1.0, 9.0, 2.0)
    add_bone_delta(arm, "Head", 0.0, 16.0, 3.0)
    set_arm_aim(
        arm, "l",
        upper_dir=(0.40, -0.58, -0.71),
        lower_dir=(0.02, -0.96, 0.28),
        clav_eul=(-1.5, 0.0, 4.0),
        hand_eul=(4.0, -8.0, 6.0),
    )
    set_arm_aim(
        arm, "r",
        upper_dir=(-0.40, -0.58, -0.71),
        lower_dir=(-0.02, -0.96, 0.28),
        clav_eul=(-1.5, 0.0, -4.0),
        hand_eul=(4.0, 8.0, -6.0),
    )
    look_l_pose = capture_pose(arm)

    # 3. Look 30 deg right toward windows (t=1.35 s)
    blend_poses(arm, base_pose, base_pose, 1.0)
    add_bone_delta(arm, "spine_02", -1.0, -2.5, 0.0)
    add_bone_delta(arm, "neck_01", -2.0, -11.0, -2.0)
    add_bone_delta(arm, "Head", -1.0, -19.0, -3.0)
    set_arm_aim(
        arm, "l",
        upper_dir=(0.40, -0.56, -0.72),
        lower_dir=(0.02, -0.97, 0.24),
        clav_eul=(-1.0, 0.0, 3.0),
        hand_eul=(2.0, -6.0, 4.0),
    )
    set_arm_aim(
        arm, "r",
        upper_dir=(-0.40, -0.56, -0.72),
        lower_dir=(-0.02, -0.97, 0.24),
        clav_eul=(-1.0, 0.0, -3.0),
        hand_eul=(2.0, 6.0, -4.0),
    )
    look_r_pose = capture_pose(arm)

    n_frames = 60
    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        if t <= 0.15:
            blend_poses(arm, sleep_start_pose, sleep_start_pose, 1.0)
        elif t <= 0.45:
            k = ease_out_cubic((t - 0.15) / 0.30)
            blend_poses(arm, sleep_start_pose, snap_pose, k)
        elif t <= 0.85:
            k = smoothstep((t - 0.45) / 0.40)
            blend_poses(arm, snap_pose, look_l_pose, k)
        elif t <= 1.35:
            k = smoothstep((t - 0.85) / 0.50)
            blend_poses(arm, look_l_pose, look_r_pose, k)
        else:
            k = smoothstep((t - 1.35) / 0.65)
            blend_poses(arm, look_r_pose, base_pose, k)

        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    frames[0] = (0, sleep_start_pose[0], sleep_start_pose[1])
    frames[-1] = (n_frames, base_pose[0], base_pose[1])
    return frames


def build_idle_awake_after(arm, base_pose):
    """9.0 s (270 frames), loop — seated_neutral at f0, fast breathing, reserve grip, 2 window looks."""
    n_frames = 270
    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        blend_poses(arm, base_pose, base_pose, 1.0)

        # Fast rattled breathing: 3 cycles in 9.0 s (3.0 s/cycle, sharp 36% inhale)
        br = asym_breath(t / 3.0, inhale=0.36)
        add_bone_delta(arm, "spine_02", -4.2 * br, 0.0, 0.0)
        add_bone_delta(arm, "spine_03", -3.6 * br, 0.0, 0.0)
        add_bone_delta(arm, "clavicle_l", -2.2 * br, 0.0, 4.5 * br)
        add_bone_delta(arm, "clavicle_r", -2.2 * br, 0.0, -4.5 * br)
        add_bone_delta(arm, "neck_01", 2.2 * br, 0.0, 0.0)

        # Hands gripping reserve sides (eases in from seated_neutral at f0 and back at f270)
        grip = bell(t, 0.0, 9.0, ramp=0.45)
        if grip > 0.0:
            add_bone_delta(arm, "upperarm_l", 10.0 * grip, 0.0, -4.0 * grip, order="ZXY")
            add_bone_delta(arm, "upperarm_r", 10.0 * grip, 0.0, 4.0 * grip, order="ZXY")
            add_bone_delta(arm, "lowerarm_l", 16.0 * grip, 8.0 * grip, 6.0 * grip)
            add_bone_delta(arm, "lowerarm_r", 16.0 * grip, -8.0 * grip, -6.0 * grip)

        # Two quick nervous looks at the windows
        look1 = bell(t, 1.3, 3.2, ramp=0.28)
        look2_l = bell(t, 5.2, 6.2, ramp=0.25)
        look2_r = bell(t, 6.0, 7.8, ramp=0.28)
        apply_fidget_dict(arm, "head_right", 1.05 * look1 + 0.95 * look2_r)
        apply_fidget_dict(arm, "head_left", 0.80 * look2_l)
        if look1 > 0.0 or look2_r > 0.0:
            up_k = max(look1, look2_r)
            add_bone_delta(arm, "neck_01", -4.0 * up_k, 0.0, 0.0)

        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    frames[0] = (0, base_pose[0], base_pose[1])
    frames[-1] = (n_frames, base_pose[0], base_pose[1])
    return frames


def build_once_cross_self(arm, base_pose, rosary_arm_rots, rosary_start_pose):
    """3.0 s (90 frames), non-loop — from idle_pray_rosary: forehead -> chest -> L -> R -> chest."""
    def make_cross_waypoint(r_upper, r_lower, r_clav, r_hand, head_lift=8.0):
        apply_rosary_pose(arm, base_pose, rosary_arm_rots, br=0.0, bead=0.0, lift=0.0)
        add_bone_delta(arm, "neck_01", -0.4 * head_lift, 0.0, 0.0)
        add_bone_delta(arm, "Head", -0.6 * head_lift, 0.0, 0.0)
        set_arm_aim(
            arm, "r",
            upper_dir=r_upper,
            lower_dir=r_lower,
            clav_eul=r_clav,
            hand_eul=r_hand,
        )
        return capture_pose(arm)

    # Waypoint 1: Forehead (hand_r up in front of brow, clear of helmet brim & reserve)
    p_forehead = make_cross_waypoint(
        r_upper=(-0.24, -0.82, -0.52),
        r_lower=(0.30, -0.54, 0.78),
        r_clav=(4.0, 0.0, -10.0),
        r_hand=(-18.0, 22.0, -14.0),
        head_lift=10.0,
    )
    # Waypoint 2: Chest (hand_r centered in front of sternum, above reserve)
    p_chest = make_cross_waypoint(
        r_upper=(-0.30, -0.68, -0.67),
        r_lower=(0.56, -0.52, 0.64),
        r_clav=(2.0, 0.0, -3.0),
        r_hand=(-12.0, 20.0, -10.0),
        head_lift=6.0,
    )
    # Waypoint 3: Left shoulder (hand_r reaches across in front of chest to left shoulder)
    p_l_shoulder = make_cross_waypoint(
        r_upper=(-0.18, -0.78, -0.60),
        r_lower=(0.74, -0.40, 0.54),
        r_clav=(5.0, 0.0, -5.0),
        r_hand=(-10.0, 26.0, -12.0),
        head_lift=6.0,
    )
    # Waypoint 4: Right shoulder (hand_r sweeps out to right shoulder)
    p_r_shoulder = make_cross_waypoint(
        r_upper=(-0.40, -0.66, -0.63),
        r_lower=(0.08, -0.64, 0.76),
        r_clav=(3.0, 0.0, -8.0),
        r_hand=(-14.0, 12.0, -6.0),
        head_lift=6.0,
    )

    waypoints = [
        (0.00, rosary_start_pose),
        (0.45, p_forehead),
        (0.65, p_forehead),
        (1.05, p_chest),
        (1.25, p_chest),
        (1.65, p_l_shoulder),
        (1.85, p_l_shoulder),
        (2.25, p_r_shoulder),
        (2.45, p_r_shoulder),
        (3.00, rosary_start_pose),
    ]

    n_frames = 90
    frames = []
    for i in range(n_frames + 1):
        t = i / FPS
        for k in range(len(waypoints) - 1):
            t0, pa = waypoints[k]
            t1, pb = waypoints[k + 1]
            if t <= t1 or k == len(waypoints) - 2:
                u = (t - t0) / max(1e-6, t1 - t0)
                blend_poses(arm, pa, pb, smoothstep(u))
                break
        rots, ploc = capture_pose(arm)
        frames.append((i, rots, ploc))

    frames[0] = (0, rosary_start_pose[0], rosary_start_pose[1])
    frames[-1] = (n_frames, rosary_start_pose[0], rosary_start_pose[1])
    return frames


def main():
    # 1. Sample UAL1 Sitting_Idle_Loop (lower body + seated neutral base)
    bone_order, ual_rest_pelvis, sit_samples = sample_seated_idle(n_frames=30)

    # 2. Load target W7 rig (armature only)
    arm, w7_rest_pelvis = load_rig()
    neutral_pose = seated_neutral(arm, bone_order, ual_rest_pelvis, w7_rest_pelvis, sit_samples)
    rosary_arm_rots = precompute_rosary_arms(arm, neutral_pose)

    # 3. Build all 7 clips
    sleep_frames = build_idle_sleep(arm, neutral_pose)
    sleep_start_pose = (sleep_frames[0][1], sleep_frames[0][2])

    sleep_back_frames = build_idle_sleep_back(arm, neutral_pose)

    rosary_frames = build_idle_pray_rosary(arm, neutral_pose, rosary_arm_rots)
    rosary_start_pose = (rosary_frames[0][1], rosary_frames[0][2])

    pray_frames = build_idle_pray(arm, neutral_pose)

    jolt_frames = build_once_wake_jolt(arm, neutral_pose, sleep_start_pose)
    awake_frames = build_idle_awake_after(arm, neutral_pose)
    cross_frames = build_once_cross_self(arm, neutral_pose, rosary_arm_rots, rosary_start_pose)

    # 4. Pose-end checks required by NEON-051
    d_jolt_start, b_jolt_start = pose_diff_deg((jolt_frames[0][1], jolt_frames[0][2]), sleep_start_pose)
    d_jolt_end, b_jolt_end = pose_diff_deg((jolt_frames[-1][1], jolt_frames[-1][2]), neutral_pose)
    ok_jolt_end = d_jolt_end <= 3.0
    print(
        f"[once_wake_jolt] ends_vs_seated_neutral: {'PASS' if ok_jolt_end else 'FAIL'} "
        f"(start_vs_idle_sleep {d_jolt_start:.2f} deg on {b_jolt_start}, "
        f"end_vs_seated_neutral {d_jolt_end:.2f} deg on {b_jolt_end}, allowed 3.0)"
    )
    check_pose_ends("idle_awake_after", awake_frames, neutral_pose, ref_name="seated_neutral")
    check_pose_ends("once_cross_self", cross_frames, rosary_start_pose, ref_name="idle_pray_rosary")

    # 5. Export GLB + per-pack clip list + rebuild clips.json
    glb_name = "pack3_sleep_pray.glb"
    specs = [
        ("idle_sleep", sleep_frames),
        ("idle_sleep_back", sleep_back_frames),
        ("idle_pray_rosary", rosary_frames),
        ("idle_pray", pray_frames),
        ("once_wake_jolt", jolt_frames),
        ("idle_awake_after", awake_frames),
        ("once_cross_self", cross_frames),
    ]
    export_pack(arm, specs, glb_name)

    entries = [
        {
            "name": "idle_sleep",
            "file": glb_name,
            "loop": True,
            "seconds": 13.0,
            "from": None,
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Sitting_Idle_Loop",
            "notes": "Port 5 asleep slumped forward on reserve: head ~40 deg down, 6.5 s heavy breathing, one micro-nod slip and half-catch.",
        },
        {
            "name": "idle_sleep_back",
            "file": glb_name,
            "loop": True,
            "seconds": 14.0,
            "from": None,
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Sitting_Idle_Loop",
            "notes": "Starboard 5 asleep head back against wall: chin up, head rolled ~13 deg sideways, 7 s breathing, one vibration slide.",
        },
        {
            "name": "idle_pray_rosary",
            "file": glb_name,
            "loop": True,
            "seconds": 10.0,
            "from": None,
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Sitting_Idle_Loop",
            "notes": "Port 2 praying with rosary: head bowed ~32 deg, hands at chest holding rosary, 3 bead advances and one lift toward chin.",
        },
        {
            "name": "idle_pray",
            "file": glb_name,
            "loop": True,
            "seconds": 12.0,
            "from": None,
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Sitting_Idle_Loop",
            "notes": "Starboard 4 praying hands clasped on reserve: head bowed ~28 deg, long still holds, one slow squeeze to 32 deg.",
        },
        {
            "name": "once_wake_jolt",
            "file": glb_name,
            "loop": False,
            "seconds": 2.0,
            "from": "idle_sleep",
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Sitting_Idle_Loop",
            "notes": "Sleepers jolt awake at first big flak burst: 0.15 s freeze, 0.3 s sharp snap upright, look 25 deg L then 30 deg R, settle to seated neutral.",
        },
        {
            "name": "idle_awake_after",
            "file": glb_name,
            "loop": True,
            "seconds": 9.0,
            "from": None,
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Sitting_Idle_Loop",
            "notes": "Awake and rattled after jolt: seated neutral at frame 0, fast breathing, hands gripping reserve sides, two quick window looks.",
        },
        {
            "name": "once_cross_self",
            "file": glb_name,
            "loop": False,
            "seconds": 3.0,
            "from": "idle_pray_rosary",
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Sitting_Idle_Loop",
            "notes": "Port 2 crosses himself at red light: right hand (rosary) touches forehead, chest, left shoulder, right shoulder, returns to chest.",
        },
    ]
    write_clip_entries(glb_name, entries)


if __name__ == "__main__":
    main()

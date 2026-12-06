"""Build pack1.glb (idle_nervous, move_stand_up, move_hook_up, idle_hooked) + clips.json.

Usage (one command, headless):
  blender --background --python tools/blender/anim_pack1.py
"""

import json
import math
import os
import struct
import sys
import tempfile

import bpy
import mathutils
import numpy as np

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import w7_poses  # noqa: E402

REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
RIG_PATH = os.path.join(REPO_ROOT, "assets/men/rig/trooper_streak.glb")
UAL1_PATH = os.path.join(REPO_ROOT, "tools/blender/sources/quaternius-anim/UAL1_Standard.glb")
UAL2_PATH = os.path.join(REPO_ROOT, "tools/blender/sources/quaternius-anim/UAL2_Standard.glb")
OUT_GLB = os.path.join(REPO_ROOT, "assets/men/anims/pack1.glb")
OUT_JSON = os.path.join(REPO_ROOT, "assets/men/anims/clips.json")
COMPARE_JPG = os.path.join(REPO_ROOT, "review/NEON-044/retarget-compare.jpg")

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


def render_retarget_compare(bone_order, ual_rest_pelvis, raw_sample, rel_sample, out_jpg):
    """Render raw copy (left) vs rest-relative copy (right) on trooper_streak.glb."""
    os.makedirs(os.path.dirname(out_jpg), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=RIG_PATH)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name in ("man_far", "Icosphere"):
            o.hide_render = True

    scene = bpy.context.scene
    engines = {e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    world = bpy.data.worlds.new("CmpWorld")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.14, 0.14, 0.16, 1.0)

    key = bpy.data.lights.new("CmpKey", type="SUN")
    key.energy = 2.5
    kobj = bpy.data.objects.new("CmpKey", key)
    scene.collection.objects.link(kobj)
    kobj.rotation_euler = (math.radians(50), math.radians(15), math.radians(-55))

    cam_data = bpy.data.cameras.new("CmpCam")
    cam_data.lens = 35.0
    cam_obj = bpy.data.objects.new("CmpCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    cam_obj.location = (3.0, 0.15, 0.25)
    cam_obj.rotation_euler = (mathutils.Vector((0.0, 0.12, 0.22)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()

    w7_rest_pelvis = arm.data.bones["pelvis"].head_local.copy()
    panels = []
    with tempfile.TemporaryDirectory() as tmpdir:
        for idx, (mode, (rots, ppos)) in enumerate([("raw", raw_sample), ("rel", rel_sample)]):
            w_pos = w7_rest_pelvis + (ppos - ual_rest_pelvis) * PELVIS_SCALE
            if mode == "raw":
                apply_raw_basis_pose(arm, bone_order, rots, w_pos)
            else:
                apply_armature_space_pose(arm, bone_order, rots, w_pos, skip_fingers=False)
            p_path = os.path.join(tmpdir, f"{mode}.png")
            scene.render.image_settings.file_format = "PNG"
            scene.render.filepath = p_path
            bpy.ops.render.render(write_still=True)
            img = bpy.data.images.load(p_path)
            panels.append(np.array(img.pixels[:], dtype=np.float32).reshape((512, 512, 4)))
            bpy.data.images.remove(img)

        strip = np.concatenate(panels, axis=1)  # 1024x512
        out_img = bpy.data.images.new("CmpOut", width=1024, height=512, alpha=False)
        out_img.pixels.foreach_set(strip.ravel())
        out_img.filepath_raw = out_jpg
        out_img.file_format = "JPEG"
        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.quality = 90
        out_img.save_render(out_jpg)
        bpy.data.images.remove(out_img)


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


def main():
    # 1. Sample UAL clips
    _, ual_rest_pelvis, raw_sit_idle = sample_ual_clip(UAL1_PATH, "Sitting_Idle_Loop", [0.0], rest_relative=False)
    bone_order, _, rel_sit_idle_0 = sample_ual_clip(UAL1_PATH, "Sitting_Idle_Loop", [0.0], rest_relative=True)

    # Render retarget comparison (raw vs rest-relative)
    render_retarget_compare(bone_order, ual_rest_pelvis, raw_sit_idle[0], rel_sit_idle_0[0], COMPARE_JPG)

    # Sample full clips
    n_idle = 270  # 9.0 s @ 30 fps
    t_idle = [(i / n_idle) * 1.67 for i in range(n_idle + 1)]
    _, _, sit_idle_samples = sample_ual_clip(UAL1_PATH, "Sitting_Idle_Loop", t_idle, rest_relative=True)

    n_stand = 75  # 2.5 s @ 30 fps
    t_stand = [(i / n_stand) * 1.03 for i in range(n_stand + 1)]
    _, _, sit_exit_samples = sample_ual_clip(UAL1_PATH, "Sitting_Exit", t_stand, rest_relative=True)

    n_hook = 54   # 1.8 s @ 30 fps

    n_hooked_idle = 150  # 5.0 s @ 30 fps
    t_hooked_idle = [(i / n_hooked_idle) * 2.50 for i in range(n_hooked_idle + 1)]
    _, _, idle_loop_samples = sample_ual_clip(UAL1_PATH, "Idle_Loop", t_hooked_idle, rest_relative=True)

    # 2. Load target rig (trooper_streak.glb) and build actions
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=RIG_PATH)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    w7_rest_pelvis = arm.data.bones["pelvis"].head_local.copy()
    # Remove meshes before exporting anim-only GLB later
    for o in list(bpy.data.objects):
        if o is not arm:
            bpy.data.objects.remove(o, do_unlink=True)

    # Shift UAL seated Y onto W7 seat-top origin (y = 0)
    sit_y_shift = -w7_rest_pelvis.y - (sit_idle_samples[0][1].y - ual_rest_pelvis.y) * PELVIS_SCALE
    # Standing pelvis Z from UAL Idle_Loop delta + 0.018 m floor/knee-flex calibration
    stand_dp0 = (idle_loop_samples[0][1] - ual_rest_pelvis) * PELVIS_SCALE
    stand_arm_pos = mathutils.Vector((0.0, 0.0, w7_rest_pelvis.z + stand_dp0.z + 0.018))

    # --- Clip 1: idle_nervous (9.0 s, 270 frames, loop) ---
    idle_frames = []
    for i in range(n_idle + 1):
        t = i / FPS
        # Ping-pong index into 1.67 s UAL idle for smooth loop
        u = 0.5 - 0.5 * math.cos(2.0 * math.pi * (i / n_idle) * 5.0)
        idx = int(round(u * n_idle))
        ual_rot, ual_ppos = sit_idle_samples[idx]
        make_seated_pose(arm, bone_order, ual_rot, ual_ppos, ual_rest_pelvis, w7_rest_pelvis, sit_y_shift)

        # Breathing in chest (2 slow cycles over 9s)
        br = 0.5 - 0.5 * math.cos(2.0 * math.pi * t / 4.5)
        apply_fidget_dict(arm, "breathe", 0.90 * br)

        # Broken-rhythm knee bounces: knee rises 2-3 cm on the heel, toes planted
        kb_l = (
            bell(t, 0.4, 0.80, 0.14) * 0.45
            + bell(t, 0.85, 1.22, 0.14) * 0.42
            + bell(t, 3.1, 3.50, 0.14) * 0.48
            + bell(t, 6.2, 6.60, 0.14) * 0.45
            + bell(t, 6.65, 7.05, 0.14) * 0.38
        )
        kb_r = (
            bell(t, 1.8, 2.20, 0.14) * 0.42
            + bell(t, 4.4, 4.80, 0.14) * 0.48
            + bell(t, 4.85, 5.25, 0.14) * 0.38
            + bell(t, 7.6, 8.00, 0.14) * 0.45
        )
        if kb_l > 0:
            add_bone_delta(arm, "thigh_l", -6.0 * kb_l, 0.0, -1.2 * kb_l)
            add_bone_delta(arm, "calf_l", 3.5 * kb_l, 0.0, 0.0)
            add_bone_delta(arm, "foot_l", 16.0 * kb_l, 0.0, 0.0)
        if kb_r > 0:
            add_bone_delta(arm, "thigh_r", -6.0 * kb_r, 0.0, 1.2 * kb_r)
            add_bone_delta(arm, "calf_r", 3.5 * kb_r, 0.0, 0.0)
            add_bone_delta(arm, "foot_r", 16.0 * kb_r, 0.0, 0.0)

        # Two quick glances (>= 25 deg head turn): left (toward door) and right (across aisle)
        gl_l = bell(t, 1.0, 2.5, 0.32)
        gl_r = bell(t, 5.2, 6.9, 0.32)
        apply_fidget_dict(arm, "head_left", 1.0 * gl_l)
        apply_fidget_dict(arm, "head_right", 1.0 * gl_r)

        # Right hand lands on reserve strap and stays a moment
        hs = bell(t, 2.1, 4.5, 0.50)
        apply_fidget_dict(arm, "hand_to_strap", 0.90 * hs)
        if hs > 0:
            add_bone_delta(arm, "upperarm_r", 0.0, 0.0, 4.0 * hs, order="ZXY")

        rots, ploc = capture_pose(arm)
        idle_frames.append((i, rots, ploc))

    # Exact loop closure
    idle_frames[-1] = (n_idle, idle_frames[0][1], idle_frames[0][2])
    idle_start_pose = (idle_frames[0][1], idle_frames[0][2])

    # --- Precompute standing_hooked start pose (used at end of move_hook_up & in idle_hooked) ---
    make_standing_pose_base(arm, bone_order, idle_loop_samples[0][0], stand_arm_pos, right_arm_hooked=True)
    hooked_start_pose = capture_pose(arm)

    # Precompute standing unhooked pose (end of move_stand_up / start of move_hook_up)
    make_standing_pose_base(arm, bone_order, idle_loop_samples[0][0], stand_arm_pos, right_arm_hooked=False)
    stand_unhooked_pose = capture_pose(arm)

    # --- Clip 2: move_stand_up (2.5 s, 75 frames, from: idle_nervous) ---
    # Ends 0.45 m into aisle (-Y in Blender, which is forward -> endOffset [0.45, 0]),
    # turned +90 deg around Z (+pi/2) to face aft (toward the jump door).
    END_OFFSET_Y = -0.45
    END_YAW_RAD = math.pi / 2.0
    stand_frames = []
    # Compute UAL exit total Y change so we can smoothly add the remainder to hit END_OFFSET_Y
    ual_exit_y0 = (sit_exit_samples[0][1].y - ual_rest_pelvis.y) * PELVIS_SCALE
    ual_exit_y1 = (sit_exit_samples[-1][1].y - ual_rest_pelvis.y) * PELVIS_SCALE
    ual_exit_dy = ual_exit_y1 - ual_exit_y0
    extra_y = END_OFFSET_Y - ual_exit_dy
    for i in range(n_stand + 1):
        u = i / n_stand
        ual_rot, ual_ppos = sit_exit_samples[i]
        dp = (ual_ppos - ual_rest_pelvis) * PELVIS_SCALE
        # Advance pelvis from seated (0, 0, sit_z) to (0, END_OFFSET_Y, stand_z)
        ppos = mathutils.Vector((
            (w7_rest_pelvis.x + dp.x) * (1.0 - smoothstep((u - 0.70) / 0.30)),
            w7_rest_pelvis.y + dp.y + sit_y_shift + extra_y * smoothstep((u - 0.25) / 0.75),
            w7_rest_pelvis.z + dp.z - 0.015 + 0.033 * smoothstep((u - 0.35) / 0.65),
        ))
        apply_armature_space_pose(arm, bone_order, ual_rot, ppos)
        # Reduce forward lean in mid-stand so chest reserve clears thighs and gasmask
        lean_fix = bell(u, 0.04, 0.68, 0.16)
        add_bone_delta(arm, "spine_01", -13.0 * lean_fix, 0.0, 0.0)
        add_bone_delta(arm, "spine_02", -11.0 * lean_fix, 0.0, 0.0)
        add_bone_delta(arm, "spine_03", -8.0 * lean_fix, 0.0, 0.0)
        add_bone_delta(arm, "thigh_l", 0.0, 0.0, -6.0 * lean_fix)
        add_bone_delta(arm, "thigh_r", 0.0, 0.0, 6.0 * lean_fix)
        # Anticipation at start: hands press knees/seat edge without dipping chest into thighs
        ant = bell(u, 0.05, 0.30, 0.10)
        add_bone_delta(arm, "upperarm_l", 12.0 * ant, 0.0, -8.0 * ant, order="ZXY")
        add_bone_delta(arm, "upperarm_r", 12.0 * ant, 0.0, 8.0 * ant, order="ZXY")
        # Small balance stagger around u=0.65
        stag = bell(u, 0.55, 0.82, 0.12)
        add_bone_delta(arm, "pelvis", 0.0, 4.0 * stag, 0.0)

        # Blend start (0..0.15) from idle_nervous frame 0
        if u < 0.15:
            cur = capture_pose(arm)
            blend_poses(arm, idle_start_pose, cur, smoothstep(u / 0.15))

        # Turn pelvis/body +90 deg around WORLD Z to face aft in final 35% of clip
        turn_k = smoothstep((u - 0.62) / 0.38)
        if turn_k > 0.0:
            pb_p = arm.pose.bones["pelvis"]
            rest_p = pb_p.bone.matrix_local.to_3x3().to_quaternion()
            rot_world_z = mathutils.Quaternion((0.0, 0.0, 1.0), END_YAW_RAD * turn_k)
            rot_local = rest_p.inverted() @ rot_world_z @ rest_p
            pb_p.rotation_quaternion = rot_local @ pb_p.rotation_quaternion

        # Blend end (0.78..1.0) into rotated stand_unhooked_pose at stand_arm_pos + (0, END_OFFSET_Y, 0)
        if u > 0.78:
            cur = capture_pose(arm)
            pb_p = arm.pose.bones["pelvis"]
            rest_p = pb_p.bone.matrix_local.to_3x3().to_quaternion()
            rot_z_full = rest_p.inverted() @ mathutils.Quaternion((0.0, 0.0, 1.0), END_YAW_RAD) @ rest_p
            end_rots = dict(stand_unhooked_pose[0])
            end_rots["pelvis"] = rot_z_full @ end_rots["pelvis"]
            end_arm_pos = stand_arm_pos + mathutils.Vector((0.0, END_OFFSET_Y, 0.0))
            end_loc = pb_p.bone.matrix_local.to_3x3().inverted() @ (end_arm_pos - pb_p.bone.head_local)
            blend_poses(arm, cur, (end_rots, end_loc), smoothstep((u - 0.78) / 0.22))

        rots, ploc = capture_pose(arm)
        stand_frames.append((i, rots, ploc))

    # --- Clip 3: move_hook_up (1.8 s, 54 frames) ---
    # Standing at origin: right arm reaches up to anchor cable (1.74 m above floor = 1.26 m above seat origin),
    # clips on, then comes down to shoulder height holding static line (standing_hooked).
    blend_poses(arm, stand_unhooked_pose, stand_unhooked_pose, 1.0)
    arm.pose.bones["clavicle_r"].rotation_quaternion = mathutils.Euler((math.radians(8), 0, math.radians(-30)), "XYZ").to_quaternion()
    bpy.context.view_layer.update()

    def aim_bone_armature(bn, target_dir):
        pb = arm.pose.bones[bn]
        d = mathutils.Vector(target_dir).normalized()
        target_w = d.to_track_quat("Y", "Z").to_matrix()
        parent_w = pb.parent.matrix.to_3x3() if pb.parent else mathutils.Matrix.Identity(3)
        rest_rel = (
            pb.parent.bone.matrix_local.to_3x3().inverted() @ pb.bone.matrix_local.to_3x3()
            if pb.parent else pb.bone.matrix_local.to_3x3()
        )
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (rest_rel.inverted() @ (parent_w.inverted() @ target_w)).to_quaternion()
        bpy.context.view_layer.update()

    # Mid-reach waypoint (arm forward at chest height so it swings forward, never back into pack)
    blend_poses(arm, stand_unhooked_pose, stand_unhooked_pose, 1.0)
    arm.pose.bones["clavicle_r"].rotation_quaternion = mathutils.Euler((math.radians(4), 0, math.radians(-16)), "XYZ").to_quaternion()
    bpy.context.view_layer.update()
    aim_bone_armature("upperarm_r", (-0.30, -0.84, 0.45))
    aim_bone_armature("lowerarm_r", (-0.20, -0.72, 0.66))
    for bn in ("clavicle_l", "upperarm_l", "lowerarm_l", "hand_l"):
        arm.pose.bones[bn].rotation_quaternion = hooked_start_pose[0][bn]
    bpy.context.view_layer.update()
    mid_reach_pose = capture_pose(arm)

    # Overhead reach target pose (hand_r at ~1.74 m above -0.48 m floor = z ~ 1.26 m)
    blend_poses(arm, stand_unhooked_pose, stand_unhooked_pose, 1.0)
    arm.pose.bones["clavicle_r"].rotation_quaternion = mathutils.Euler((math.radians(6), 0, math.radians(-24)), "XYZ").to_quaternion()
    bpy.context.view_layer.update()
    aim_bone_armature("upperarm_r", (-0.42, -0.78, 0.46))
    aim_bone_armature("lowerarm_r", (-0.22, -0.74, 0.64))
    arm.pose.bones["hand_r"].rotation_quaternion = mathutils.Euler((math.radians(-10), 0, 0), "XYZ").to_quaternion()
    add_bone_delta(arm, "neck_01", -2.0, 0.0, 0.0)
    for bn in ("clavicle_l", "upperarm_l", "lowerarm_l", "hand_l"):
        arm.pose.bones[bn].rotation_quaternion = hooked_start_pose[0][bn]
    bpy.context.view_layer.update()
    reach_z_above_floor = (arm.matrix_world @ arm.pose.bones["hand_r"].head).z - FLOOR_Z
    print(f"move_hook_up peak hand_r height above floor: {reach_z_above_floor:.3f} m")
    overhead_pose = capture_pose(arm)

    hook_frames = []
    for i in range(n_hook + 1):
        u = i / n_hook
        if u <= 0.16:
            blend_poses(arm, stand_unhooked_pose, mid_reach_pose, smoothstep(u / 0.16))
        elif u <= 0.38:
            blend_poses(arm, mid_reach_pose, overhead_pose, smoothstep((u - 0.16) / 0.22))
        elif u <= 0.60:
            blend_poses(arm, overhead_pose, overhead_pose, 1.0)
            k_clip = math.sin(math.pi * (u - 0.38) / 0.22)
            add_bone_delta(arm, "lowerarm_r", 12.0 * k_clip, 0.0, 0.0)
            add_bone_delta(arm, "hand_r", 0.0, 18.0 * k_clip, -10.0 * k_clip)
        else:
            k_down = smoothstep((u - 0.60) / 0.40)
            blend_poses(arm, overhead_pose, hooked_start_pose, k_down)

        rots, ploc = capture_pose(arm)
        hook_frames.append((i, rots, ploc))

    # --- Clip 4: idle_hooked (5.0 s, 150 frames, loop) ---
    # Feet stay planted (<= 1 cm); weight shifts come from hips, knees, and spine.
    hooked_frames = []
    for i in range(n_hooked_idle + 1):
        t = i / FPS
        make_standing_pose_base(arm, bone_order, idle_loop_samples[0][0], stand_arm_pos, right_arm_hooked=True)

        # Gentle plane sway & weight shift in hips/knees/spine without sliding feet
        sway = math.sin(2.0 * math.pi * t / 5.0)
        dip = 0.5 - 0.5 * math.cos(4.0 * math.pi * t / 5.0)
        add_bone_delta(arm, "pelvis", 1.2 * dip, 1.5 * sway, 1.2 * sway)
        add_bone_delta(arm, "spine_01", -0.8 * dip, -1.2 * sway, -1.0 * sway)
        add_bone_delta(arm, "spine_02", 0.0, -0.8 * sway, -0.6 * sway)
        # Subtle knee flex absorb so feet stay planted
        add_bone_delta(arm, "thigh_l", -1.5 * dip, 0.0, 0.0)
        add_bone_delta(arm, "calf_l", 2.5 * dip, 0.0, 0.0)
        add_bone_delta(arm, "foot_l", -1.0 * dip, 0.0, 0.0)
        add_bone_delta(arm, "thigh_r", -1.5 * dip, 0.0, 0.0)
        add_bone_delta(arm, "calf_r", 2.5 * dip, 0.0, 0.0)
        add_bone_delta(arm, "foot_r", -1.0 * dip, 0.0, 0.0)

        # Free (left) hand touches/adjusts reserve once around t=1.6..3.4
        res_t = bell(t, 1.6, 3.4, 0.45)
        if res_t > 0:
            add_bone_delta(arm, "upperarm_l", 6.0 * res_t, 4.0 * res_t, 6.0 * res_t, order="ZXY")
            add_bone_delta(arm, "lowerarm_l", 12.0 * res_t, 6.0 * res_t, 4.0 * res_t)
            add_bone_delta(arm, "hand_l", -6.0 * res_t, 4.0 * res_t, 0.0)

        rots, ploc = capture_pose(arm)
        hooked_frames.append((i, rots, ploc))

    # Exact loop closure
    hooked_frames[-1] = (n_hooked_idle, hooked_frames[0][1], hooked_frames[0][2])

    # 3. Create Actions + NLA tracks so glTF exporter writes all 4 clips
    specs = [
        ("idle_nervous", idle_frames),
        ("move_stand_up", stand_frames),
        ("move_hook_up", hook_frames),
        ("idle_hooked", hooked_frames),
    ]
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

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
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

    # Strip scale channels and non-pelvis translation channels from the GLB
    with open(OUT_GLB, "rb") as f:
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
    with open(OUT_GLB, "wb") as f:
        f.write(struct.pack("<III", magic, version, total_len))
        f.write(struct.pack("<II", len(new_json), json_type))
        f.write(new_json)
        f.write(rest)

    # 4. Write clips.json
    clips_json = [
        {
            "name": "idle_nervous",
            "file": "pack1.glb",
            "loop": True,
            "seconds": round(n_idle / FPS, 2),
            "from": None,
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Sitting_Idle_Loop",
            "notes": "Seated nervous idle: broken-rhythm knee bounces, glances to door and aisle, hand to reserve strap, breathing.",
        },
        {
            "name": "move_stand_up",
            "file": "pack1.glb",
            "loop": False,
            "seconds": round(n_stand / FPS, 2),
            "from": "idle_nervous",
            "endOffset": [0.45, 0.0],
            "endYaw": round(END_YAW_RAD, 4),
            "source": "UAL1:Sitting_Exit",
            "notes": "Anticipation lean, slow heavy stand-up with reduced forward lean for reserve clearance, balance stagger, step 0.45 m into aisle and turn aft.",
        },
        {
            "name": "move_hook_up",
            "file": "pack1.glb",
            "loop": False,
            "seconds": round(n_hook / FPS, 2),
            "from": None,
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL2:Yes",
            "notes": "Right arm reaches up to 1.74 m overhead anchor cable, short clip-on motion, returns to shoulder height holding static line.",
        },
        {
            "name": "idle_hooked",
            "file": "pack1.glb",
            "loop": True,
            "seconds": round(n_hooked_idle / FPS, 2),
            "from": None,
            "endOffset": [0, 0],
            "endYaw": 0,
            "source": "UAL1:Idle_Loop",
            "notes": "Standing hooked up: gentle turbulence sway, weight shifts, free left hand touches chest reserve.",
        },
    ]
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(clips_json, f, indent=2)
        f.write("\n")

    size_kb = os.path.getsize(OUT_GLB) / 1024.0
    print(f"Wrote {OUT_GLB} ({size_kb:.1f} KB) and {OUT_JSON}")


if __name__ == "__main__":
    main()

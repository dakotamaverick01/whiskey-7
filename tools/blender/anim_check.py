"""Reusable clip checker for Whiskey 7 paratrooper animations.

Usage (one command, headless):
  blender --background --python tools/blender/anim_check.py -- \
    --pack assets/men/anims/pack1.glb \
    [--rig assets/men/rig/trooper_streak.glb] \
    [--clips-json assets/men/anims/clips.json] \
    [--job NEON-044] \
    [--out-dir review/NEON-044]
"""

import json
import math
import os
import sys
import tempfile

import bpy
import mathutils
import numpy as np

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import assemble  # noqa: E402

REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
BASE_BODY_PATH = os.path.join(REPO_ROOT, "tools/blender/sources/quaternius/Superhero_Male_FullBody.gltf")
PARTS_DIR = os.path.join(REPO_ROOT, "assets/men/parts")

REQUIRED_CLIP_FIELDS = (
    "name",
    "file",
    "loop",
    "seconds",
    "from",
    "endOffset",
    "endYaw",
    "source",
    "notes",
)


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1 :] if "--" in argv else []
    out = {
        "pack": "assets/men/anims/pack1.glb",
        "rig": "assets/men/rig/trooper_streak.glb",
        "clips_json": None,
        "job": "NEON-044",
        "out_dir": None,
        "chain": None,
    }
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--pack" and i + 1 < len(args):
            out["pack"] = args[i + 1]
            i += 2
        elif a == "--rig" and i + 1 < len(args):
            out["rig"] = args[i + 1]
            i += 2
        elif a == "--clips-json" and i + 1 < len(args):
            out["clips_json"] = args[i + 1]
            i += 2
        elif a == "--job" and i + 1 < len(args):
            out["job"] = args[i + 1]
            i += 2
        elif a == "--out-dir" and i + 1 < len(args):
            out["out_dir"] = args[i + 1]
            i += 2
        elif a == "--chain" and i + 1 < len(args):
            out["chain"] = [s.strip() for s in args[i + 1].split(",") if s.strip()]
            i += 2
        else:
            raise SystemExit(f"Unknown argument: {a}")
    out["pack"] = os.path.abspath(out["pack"])
    out["rig"] = os.path.abspath(out["rig"]) if out["rig"] else ""
    if out["clips_json"] is None:
        out["clips_json"] = os.path.join(os.path.dirname(out["pack"]), "clips.json")
    else:
        out["clips_json"] = os.path.abspath(out["clips_json"])
    if out["out_dir"] is None:
        out["out_dir"] = os.path.join(REPO_ROOT, "review", out["job"])
    else:
        out["out_dir"] = os.path.abspath(out["out_dir"])
    return out


def iter_action_fcurves(action):
    """Yield all FCurves in an Action (supports Blender 4.x legacy and 5.x layered actions)."""
    if hasattr(action, "fcurves") and len(action.fcurves) > 0:
        for fc in action.fcurves:
            yield fc
        return
    if hasattr(action, "layers"):
        for layer in action.layers:
            for strip in layer.strips:
                if hasattr(strip, "channelbags"):
                    for bag in strip.channelbags:
                        for fc in bag.fcurves:
                            yield fc


def import_pack_actions(pack_path):
    """Import pack GLB and return {action_name: (action, anim_arm_obj)} without deleting existing objects."""
    before_objs = set(bpy.data.objects)
    before_actions = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=pack_path)
    added_objs = [o for o in bpy.data.objects if o not in before_objs]
    added_actions = [a for a in bpy.data.actions if a not in before_actions]

    pack_arm = next((o for o in added_objs if o.type == "ARMATURE"), None)
    # Remove any extra non-armature objects imported from pack
    for o in added_objs:
        if o is not pack_arm:
            bpy.data.objects.remove(o, do_unlink=True)

    actions = {}
    for act in added_actions:
        actions[act.name] = act
    return actions, pack_arm


def assign_action(arm, action):
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action
    if hasattr(arm.animation_data, "action_slot") and hasattr(action, "slots") and len(action.slots) > 0:
        arm.animation_data.action_slot = action.slots[0]


def quat_angle_deg(q1, q2):
    dot = min(1.0, abs(q1.dot(q2)))
    return math.degrees(2.0 * math.acos(dot))


def sample_pose_quats(arm):
    return {pb.name: pb.matrix_basis.to_quaternion().copy() for pb in arm.pose.bones}


def max_pose_diff_deg(qmap_a, qmap_b):
    max_deg = 0.0
    max_bone = ""
    for bname, qa in qmap_a.items():
        qb = qmap_b.get(bname)
        if qb is None:
            continue
        d = quat_angle_deg(qa, qb)
        if d > max_deg:
            max_deg = d
            max_bone = bname
    return max_deg, max_bone


def get_action_frame_range(action):
    f0, f1 = action.frame_range
    if f1 <= f0:
        f1 = f0 + 1.0
    return f0, f1


def check_fcurve_rules(action):
    scale_bones = set()
    bad_loc_bones = set()
    for fc in iter_action_fcurves(action):
        dp = fc.data_path
        if dp.endswith(".scale"):
            scale_bones.add(dp)
        elif dp.endswith(".location"):
            if 'pose.bones["pelvis"]' not in dp:
                bad_loc_bones.add(dp)
    return sorted(scale_bones), sorted(bad_loc_bones)


def check_clips_json_entry(entry, pack_filename):
    if entry is None:
        return False, "missing entry in clips.json"
    missing = [k for k in REQUIRED_CLIP_FIELDS if k not in entry]
    if missing:
        return False, f"missing fields: {missing}"
    if not isinstance(entry["loop"], bool):
        return False, "loop must be bool"
    if not isinstance(entry["endOffset"], list) or len(entry["endOffset"]) != 2:
        return False, "endOffset must be [x, z]"
    if not isinstance(entry["endYaw"], (int, float)):
        return False, "endYaw must be number"
    src = str(entry["source"])
    if not (src.startswith("UAL1:") or src.startswith("UAL2:") or src == "scripted"):
        return False, f"invalid source {src!r}"
    if entry["file"] != pack_filename and not entry["file"].endswith("/" + pack_filename):
        return False, f"file field {entry['file']!r} != {pack_filename!r}"
    return True, "all fields valid"


def setup_strip_studio(target_arm):
    """Set up a clean side-view studio camera and lighting for 200x400 contact strip panels."""
    scene = bpy.context.scene
    engines = {e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.resolution_x = 200
    scene.render.resolution_y = 400
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 90

    world = bpy.data.worlds.new("StripWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.14, 0.14, 0.16, 1.0)
        bg.inputs[1].default_value = 1.0

    # Key light from front-side (+X, +Y, +Z)
    key = bpy.data.lights.new("StripKey", type="SUN")
    key.energy = 2.5
    key_obj = bpy.data.objects.new("StripKey", key)
    scene.collection.objects.link(key_obj)
    key_obj.rotation_euler = (math.radians(50), math.radians(15), math.radians(-55))

    fill = bpy.data.lights.new("StripFill", type="SUN")
    fill.energy = 1.0
    fill_obj = bpy.data.objects.new("StripFill", fill)
    scene.collection.objects.link(fill_obj)
    fill_obj.rotation_euler = (math.radians(65), 0.0, math.radians(120))

    # Floor plane at z = -0.48 (trooper_streak.glb origin is seat-top = 0, floor = -0.48)
    # and a thin reference bar at z = 1.26 (1.74 m above floor = -0.48 + 1.74 = 1.26)
    pelvis_z = target_arm.data.bones["pelvis"].head_local.z
    floor_z = -0.48 if pelvis_z < 0.7 else 0.0
    cable_z = floor_z + 1.74

    bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0.0, 0.4, floor_z))
    floor_obj = bpy.context.active_object
    floor_obj.name = "StripFloor"
    fmat = bpy.data.materials.new("StripFloorMat")
    fmat.use_nodes = True
    fmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.08, 0.08, 0.09, 1.0)
    floor_obj.data.materials.append(fmat)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.45, cable_z))
    cable_obj = bpy.context.active_object
    cable_obj.name = "StripCableRef"
    cable_obj.scale = (0.015, 1.6, 0.015)
    cmat = bpy.data.materials.new("StripCableMat")
    cmat.use_nodes = True
    cmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.8, 0.25, 0.15, 1.0)
    cable_obj.data.materials.append(cmat)

    cam_data = bpy.data.cameras.new("StripCam")
    cam_data.lens = 50.0
    cam_obj = bpy.data.objects.new("StripCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj, floor_z


def render_contact_strip(arm, action, cam_obj, floor_z, out_jpg):
    """Render 8 evenly spaced frames (200x400 each, side view) and stitch into 1600x400 JPG."""
    scene = bpy.context.scene
    assign_action(arm, action)
    f0, f1 = get_action_frame_range(action)
    frames = [f0 + (f1 - f0) * i / 7.0 for i in range(8)]

    # Side view from +X looking toward -X (character faces +Y in Blender)
    center_z = floor_z + 0.92
    cam_obj.location = (3.4, 0.28, center_z)
    direction = mathutils.Vector((0.0, 0.28, center_z)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    panels = []
    with tempfile.TemporaryDirectory() as tmpdir:
        for idx, fr in enumerate(frames):
            scene.frame_set(int(round(fr)), subframe=fr - int(round(fr)))
            bpy.context.view_layer.update()
            panel_path = os.path.join(tmpdir, f"p{idx}.png")
            scene.render.image_settings.file_format = "PNG"
            scene.render.filepath = panel_path
            bpy.ops.render.render(write_still=True)
            img = bpy.data.images.load(panel_path)
            arr = np.array(img.pixels[:], dtype=np.float32).reshape((400, 200, 4))
            panels.append(arr)
            bpy.data.images.remove(img)

        strip = np.concatenate(panels, axis=1)  # (400, 1600, 4)
        out_img = bpy.data.images.new("StripOut", width=1600, height=400, alpha=False)
        out_img.pixels.foreach_set(strip.ravel())
        out_img.filepath_raw = out_jpg
        out_img.file_format = "JPEG"
        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.quality = 90
        out_img.save_render(out_jpg)
        bpy.data.images.remove(out_img)


def build_dressed_slim_rig_for_kit_checks():
    """Build the dressed, slimmed rig using assemble.py so we can run check_overlaps and check_gaps."""
    arm, ref_body = assemble.import_base_rig(BASE_BODY_PATH)
    part_files = [
        ("body_streak.glb", ()),
        ("helmet.glb", ()),
        ("chutes.glb", ()),
        ("harness.glb", ()),
        ("gear.glb", ()),
    ]
    part_objs = []
    for fname, omit in part_files:
        p = os.path.join(PARTS_DIR, fname)
        if not os.path.exists(p):
            return None, [], []
        part_objs.extend(assemble.import_part_glb(p, omit_names=omit))
    skin_objs, rigid_objs = assemble.bind_parts(arm, ref_body, part_objs)
    bpy.data.objects.remove(ref_body, do_unlink=True)
    assemble.apply_slim(arm)
    return arm, skin_objs, rigid_objs


def copy_pose_from_arm(src_arm, dst_arm, pelvis_z_offset=0.0):
    """Copy pose bone rotations and pelvis location from src_arm to dst_arm."""
    for pb_src in src_arm.pose.bones:
        pb_dst = dst_arm.pose.bones.get(pb_src.name)
        if pb_dst is None:
            continue
        pb_dst.rotation_mode = "QUATERNION"
        pb_dst.rotation_quaternion = pb_src.matrix_basis.to_quaternion()
        if pb_src.name == "pelvis":
            loc = pb_src.location.copy()
            # Match world pelvis height regardless of rest-pose Z origin
            src_rest_z = src_arm.data.bones["pelvis"].head_local.z
            dst_rest_z = dst_arm.data.bones["pelvis"].head_local.z
            pb_dst.location = (loc.x, loc.y, loc.z + pelvis_z_offset + (src_rest_z - dst_rest_z))
    bpy.context.view_layer.update()


def main():
    args = parse_args()
    os.makedirs(args["out_dir"], exist_ok=True)

    has_rig = bool(args["rig"]) and os.path.exists(args["rig"])
    has_parts = all(
        os.path.exists(os.path.join(PARTS_DIR, f))
        for f in ("body_streak.glb", "helmet.glb", "chutes.glb", "harness.glb", "gear.glb")
    )

    # Load clips.json
    clips_meta = {}
    if os.path.exists(args["clips_json"]):
        with open(args["clips_json"], "r", encoding="utf-8") as f:
            data = json.load(f)
            entries = data if isinstance(data, list) else data.get("clips", [])
            for e in entries:
                if "name" in e:
                    clips_meta[e["name"]] = e

    # Load primary rig (trooper_streak.glb or fallback base body)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig_path = args["rig"] if has_rig else BASE_BODY_PATH
    if not has_rig:
        print("NO RIG: kit checks skipped")
    bpy.ops.import_scene.gltf(filepath=rig_path)
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise SystemExit(f"No armature in {rig_path}")
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name == "man_far":
            o.hide_render = True
        if o.type == "MESH" and o.name == "Icosphere":
            o.hide_render = True

    actions, pack_arm = import_pack_actions(args["pack"])
    if pack_arm is not None:
        bpy.data.objects.remove(pack_arm, do_unlink=True)

    if not actions:
        raise SystemExit(f"No actions found in {args['pack']}")

    cam_obj, floor_z = setup_strip_studio(arm)
    pack_filename = os.path.basename(args["pack"])

    # First pass: sample start poses for `from` checks, run clip checks, render strips
    start_poses = {}
    for name, act in actions.items():
        assign_action(arm, act)
        f0, _ = get_action_frame_range(act)
        bpy.context.scene.frame_set(int(round(f0)))
        bpy.context.view_layer.update()
        start_poses[name] = sample_pose_quats(arm)

    all_pass = True
    clip_results = {}
    mesh_obj = bpy.data.objects.get("man_near") or next(
        (o for o in bpy.data.objects if o.type == "MESH" and not o.hide_render), None
    )
    depsgraph = bpy.context.evaluated_depsgraph_get()

    for name in sorted(actions.keys()):
        act = actions[name]
        meta = clips_meta.get(name)
        is_loop = meta.get("loop", name.startswith("idle_")) if meta else name.startswith("idle_")
        from_idle = meta.get("from") if meta else None

        # 1. Scale / location keys check
        scale_bones, bad_loc = check_fcurve_rules(act)
        keys_ok = (len(scale_bones) == 0) and (len(bad_loc) == 0)
        print(f"[{name}] keys: {'PASS' if keys_ok else 'FAIL'} (scale_keys={len(scale_bones)}, bad_loc={len(bad_loc)})")
        if not keys_ok:
            all_pass = False

        # 2. clips.json entry check
        json_ok, json_msg = check_clips_json_entry(meta, pack_filename)
        print(f"[{name}] clips_json: {'PASS' if json_ok else 'FAIL'} ({json_msg})")
        if not json_ok:
            all_pass = False

        # 3. Loop seam / from-pose seam check
        assign_action(arm, act)
        f0, f1 = get_action_frame_range(act)
        bpy.context.scene.frame_set(int(round(f0)))
        bpy.context.view_layer.update()
        q_start = sample_pose_quats(arm)
        bpy.context.scene.frame_set(int(round(f1)))
        bpy.context.view_layer.update()
        q_end = sample_pose_quats(arm)

        if is_loop:
            seam_deg, seam_bone = max_pose_diff_deg(q_start, q_end)
            seam_ok = seam_deg <= 0.5
            print(f"[{name}] loop_seam: {'PASS' if seam_ok else 'FAIL'} (max={seam_deg:.3f} deg on {seam_bone})")
            if not seam_ok:
                all_pass = False
        else:
            if from_idle and from_idle in start_poses:
                from_deg, from_bone = max_pose_diff_deg(q_start, start_poses[from_idle])
                seam_ok = from_deg <= 3.0
                print(f"[{name}] start_pose_vs_{from_idle}: {'PASS' if seam_ok else 'FAIL'} (max={from_deg:.3f} deg on {from_bone})")
                if not seam_ok:
                    all_pass = False
            else:
                print(f"[{name}] start_pose: PASS (no 'from' idle specified)")

        # 4. Toe and seat contact drift in seated clips (<= 1 cm; toes planted during heel-lift knee bounce)
        pelvis_z0 = (arm.matrix_world @ arm.pose.bones["pelvis"].head).z
        is_seated = ("nervous" in name) or ("seated" in name) or (is_loop and pelvis_z0 < (floor_z + 0.70))
        if is_seated:
            toe_l = "ball_l" if "ball_l" in arm.pose.bones else "foot_l"
            toe_r = "ball_r" if "ball_r" in arm.pose.bones else "foot_r"
            frames = [f0 + (f1 - f0) * i / 7.0 for i in range(8)]
            foot_l0 = (arm.matrix_world @ arm.pose.bones[toe_l].head).copy()
            foot_r0 = (arm.matrix_world @ arm.pose.bones[toe_r].head).copy()
            max_foot_cm = 0.0
            max_seat_cm = 0.0
            for fr in frames:
                bpy.context.scene.frame_set(int(round(fr)), subframe=fr - int(round(fr)))
                bpy.context.view_layer.update()
                fl = arm.matrix_world @ arm.pose.bones[toe_l].head
                fr_p = arm.matrix_world @ arm.pose.bones[toe_r].head
                pz = (arm.matrix_world @ arm.pose.bones["pelvis"].head).z
                max_foot_cm = max(max_foot_cm, (fl - foot_l0).length * 100.0, (fr_p - foot_r0).length * 100.0)
                max_seat_cm = max(max_seat_cm, abs(pz - pelvis_z0) * 100.0)
            contact_ok = (max_foot_cm <= 1.0) and (max_seat_cm <= 1.0)
            print(f"[{name}] seated_contact: {'PASS' if contact_ok else 'FAIL'} (foot_drift={max_foot_cm:.2f}cm, seat_drift={max_seat_cm:.2f}cm)")
            if not contact_ok:
                all_pass = False
        else:
            print(f"[{name}] seated_contact: PASS (non-seated clip)")

        # 4b. Floor contact check on re-imported pack action (lowest mesh point within +-2 cm of floor_z)
        if mesh_obj is not None:
            assign_action(arm, act)
            n_floor = 16
            floor_frames = [f0 + (f1 - f0) * i / (n_floor - 1) for i in range(n_floor)]
            min_zs = []
            for fr in floor_frames:
                bpy.context.scene.frame_set(int(round(fr)), subframe=fr - int(round(fr)))
                bpy.context.view_layer.update()
                ev = mesh_obj.evaluated_get(depsgraph)
                me = ev.to_mesh()
                mz = min((ev.matrix_world @ v.co).z for v in me.vertices)
                ev.to_mesh_clear()
                min_zs.append(mz)
            lo_cm = (min(min_zs) - floor_z) * 100.0
            hi_cm = (max(min_zs) - floor_z) * 100.0
            floor_ok = (lo_cm >= -2.0) and (hi_cm <= 2.0)
            print(f"[{name}] floor: {'PASS' if floor_ok else 'FAIL'} ({lo_cm:+.2f} .. {hi_cm:+.2f} cm from floor, allowed +-2.0)")
            if not floor_ok:
                all_pass = False

        # 5. Render 8-frame contact strip
        strip_path = os.path.join(args["out_dir"], f"{name}-strip.jpg")
        render_contact_strip(arm, act, cam_obj, floor_z, strip_path)
        print(f"[{name}] strip: PASS ({os.path.relpath(strip_path, REPO_ROOT)})")

        clip_results[name] = (f0, f1)

    # 5b. Chain continuity check (--chain a,b,c) on re-imported pack actions
    if args["chain"]:
        chain_bones = ("pelvis", "foot_l", "foot_r", "Head")
        def sample_bone_pos(cname, frame_val):
            assign_action(arm, actions[cname])
            bpy.context.scene.frame_set(int(round(frame_val)), subframe=frame_val - int(round(frame_val)))
            bpy.context.view_layer.update()
            return {bn: (arm.matrix_world @ arm.pose.bones[bn].head).copy() for bn in chain_bones if bn in arm.pose.bones}

        for a_name, b_name in zip(args["chain"], args["chain"][1:]):
            if a_name not in actions or b_name not in actions:
                print(f"[chain {a_name}->{b_name}] FAIL (missing clip)")
                all_pass = False
                continue
            _, a_f1 = get_action_frame_range(actions[a_name])
            b_f0, _ = get_action_frame_range(actions[b_name])
            pa = sample_bone_pos(a_name, a_f1)
            pb = sample_bone_pos(b_name, b_f0)
            meta_a = clips_meta.get(a_name, {})
            ox, oz = meta_a.get("endOffset", [0.0, 0.0])
            eyaw = float(meta_a.get("endYaw", 0.0))
            # Game holder endOffset [ox, oz] -> Blender (-oz, -ox, 0); endYaw around +Y -> Blender +Z
            offset_bl = mathutils.Vector((-oz, -ox, 0.0))
            rot_bl = mathutils.Matrix.Rotation(eyaw, 3, "Z")
            diffs = {}
            for bn in chain_bones:
                if bn in pa and bn in pb:
                    pb_in_a = offset_bl + (rot_bl @ pb[bn])
                    diffs[bn] = (pa[bn] - pb_in_a).length * 100.0
            worst_bn = max(diffs, key=diffs.get)
            worst_cm = diffs[worst_bn]
            chain_ok = worst_cm <= 2.0
            detail = ", ".join(f"{k}={v:.2f}cm" for k, v in diffs.items())
            print(f"[chain {a_name}->{b_name}] {'PASS' if chain_ok else 'FAIL'} (max={worst_cm:.2f}cm on {worst_bn}; {detail})")
            if not chain_ok:
                all_pass = False

    # 6. Kit overlap + gap checks on dressed, slimmed rig at 8 frames per clip
    if has_rig and has_parts:
        # Sample all poses from pack_arm/rig first, then apply to assemble's dressed slim rig
        sampled_frames = {}
        for name, (f0, f1) in clip_results.items():
            act = actions[name]
            assign_action(arm, act)
            frames = [f0 + (f1 - f0) * i / 7.0 for i in range(8)]
            pose_list = []
            for fr in frames:
                bpy.context.scene.frame_set(int(round(fr)), subframe=fr - int(round(fr)))
                bpy.context.view_layer.update()
                pose_list.append({
                    pb.name: (pb.matrix_basis.to_quaternion().copy(), pb.location.copy())
                    for pb in arm.pose.bones
                })
            sampled_frames[name] = pose_list

        kit_arm, skin_objs, rigid_objs = build_dressed_slim_rig_for_kit_checks()
        if kit_arm is None:
            print("NO RIG: kit checks skipped (missing parts)")
        else:
            # Measure baseline overlaps/gaps on rest + seated_b + standing_hooked from parts/*.glb
            import w7_poses
            base_ov_pairs = set()
            base_gap_parts = set()
            for ref_pose in (None, "seated_b", "standing_hooked"):
                w7_poses.reset_pose(kit_arm)
                if ref_pose:
                    w7_poses.apply_pose(kit_arm, ref_pose, weight=1.0)
                assemble.apply_slim(kit_arm)
                for a, b, _ in assemble.check_overlaps(f"base_{ref_pose or 'rest'}", skin_objs, rigid_objs):
                    base_ov_pairs.add(f"{a}<->{b}")
                for pname, _ in assemble.check_gaps(f"base_{ref_pose or 'rest'}", skin_objs, rigid_objs):
                    base_gap_parts.add(pname)
            w7_poses.reset_pose(kit_arm)
            assemble.apply_slim(kit_arm)

            for name, pose_list in sampled_frames.items():
                max_ov = 0
                worst_gap = 0.0
                new_ov_pairs = set()
                new_gap_parts = set()
                for idx, pdata in enumerate(pose_list):
                    for bname, (q, loc) in pdata.items():
                        pb = kit_arm.pose.bones.get(bname)
                        if pb is None:
                            continue
                        pb.rotation_mode = "QUATERNION"
                        pb.rotation_quaternion = q
                        if bname == "pelvis":
                            pb.location = (loc.x, loc.y, loc.z)
                    bpy.context.view_layer.update()
                    hits = assemble.check_overlaps(f"{name}_f{idx}", skin_objs, rigid_objs)
                    bad_gaps = assemble.check_gaps(f"{name}_f{idx}", skin_objs, rigid_objs)
                    for a, b, n in hits:
                        pair = f"{a}<->{b}"
                        if a == "BodySkin" or b == "BodySkin":
                            continue  # BodySkin sits inside M1942_JumpSuit; suit-vs-kit catches real clipping
                        is_pack_clip = ("chute_reserve" in pair or "chute_main" in pair) and (pair not in base_ov_pairs) and n > 60
                        if (pair not in base_ov_pairs and n > 40) or is_pack_clip:
                            max_ov = max(max_ov, n)
                            new_ov_pairs.add(pair)
                    for pname, dcm in bad_gaps:
                        if pname not in base_gap_parts and dcm > 3.5:
                            worst_gap = max(worst_gap, dcm)
                            new_gap_parts.add(pname)
                kit_ok = (len(new_ov_pairs) == 0) and (len(new_gap_parts) == 0)
                print(
                    f"[{name}] kit_check: {'PASS' if kit_ok else 'FAIL'} "
                    f"(new_overlaps={len(new_ov_pairs)} max_tris={max_ov}, new_gaps={len(new_gap_parts)} worst={worst_gap:.2f}cm)"
                )
                if not kit_ok:
                    all_pass = False
    else:
        print("NO RIG: kit checks skipped")

    print("\nANIM_CHECK:", "PASS" if all_pass else "FAIL")
    if not all_pass:
        sys.exit(1)


if __name__ == "__main__":
    main()

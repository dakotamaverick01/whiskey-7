"""Build a seated proof-of-concept paratrooper GLB from a rigged CC0 base mesh.

Usage (one command, headless):
  blender --background --python tools/blender/proof_man.py -- <input_model> <output_glb> [preview_jpg]

Tested with Blender 4.2.3 LTS (uses BLENDER_EEVEE_NEXT; falls back to BLENDER_EEVEE on 4.0/4.1).
On headless Linux without a display, prefix with `xvfb-run -a`.
"""

import math
import os
import sys
import time
import bpy
import mathutils


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1 :] if "--" in argv else []
    if len(args) < 2:
        raise SystemExit(
            "Usage: blender --background --python tools/blender/proof_man.py -- <input_model> <output_glb> [preview_jpg]"
        )
    in_path = os.path.abspath(args[0])
    out_glb = os.path.abspath(args[1])
    out_jpg = (
        os.path.abspath(args[2])
        if len(args) >= 3
        else os.path.abspath("review/NEON-020/blender-preview.jpg")
    )
    return in_path, out_glb, out_jpg


def make_flat_material(name, rgba, roughness, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def assign_materials_from_weights(mesh_obj, mat_od, mat_skin, mat_boots):
    """Assign OD uniform, skin (head/hands), and boots (feet/lower calf) using rest-pose weights."""
    mesh = mesh_obj.data
    mesh.materials.clear()
    mesh.materials.append(mat_od)     # slot 0
    mesh.materials.append(mat_skin)   # slot 1
    mesh.materials.append(mat_boots)  # slot 2

    if mesh_obj.name.lower() in ("eyes", "eyebrows"):
        for poly in mesh.polygons:
            poly.material_index = 2
        return

    vg_names = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
    head_bones = {"Head", "head"}
    neck_bones = {"neck_01", "neck"}
    hand_keys = ("hand_", "thumb", "index", "middle", "ring", "pinky", "finger")
    foot_bones = {"foot_l", "foot_r", "ball_l", "ball_r", "ball_leaf_l", "ball_leaf_r"}
    calf_bones = {"calf_l", "calf_r"}

    # Precompute dominant bone name and rest-pose Z for each vertex.
    vert_bone = {}
    vert_z = {}
    for v in mesh.vertices:
        vert_z[v.index] = v.co.z
        best_name, best_w = "", -1.0
        for g in v.groups:
            if g.weight > best_w:
                best_w = g.weight
                best_name = vg_names.get(g.group, "")
        vert_bone[v.index] = best_name

    for poly in mesh.polygons:
        counts = {0: 0, 1: 0, 2: 0}
        for vi in poly.vertices:
            b = vert_bone.get(vi, "")
            z = vert_z.get(vi, 0.0)
            bl = b.lower()
            if b in head_bones or (b in neck_bones and z > 1.545) or any(k in bl for k in hand_keys):
                counts[1] += 1
            elif b in foot_bones or (b in calf_bones and z < 0.25):
                counts[2] += 1
            else:
                counts[0] += 1
        poly.material_index = max(counts, key=counts.get)


def set_bone_euler(arm, name, rx, ry, rz, order="XYZ"):
    pb = arm.pose.bones.get(name)
    if pb is None:
        return
    pb.rotation_mode = order
    pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))


def pose_seated(arm):
    """Pose the Quaternius humanoid rig seated: thighs level, knees ~90 deg, slight lean, hands on thighs."""
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")

    # Torso: upright, slightly forward; head gently bowed.
    set_bone_euler(arm, "pelvis", -4, 0, 0)
    set_bone_euler(arm, "spine_01", 6, 0, 0)
    set_bone_euler(arm, "spine_02", 6, 0, 0)
    set_bone_euler(arm, "spine_03", 4, 0, 0)
    set_bone_euler(arm, "neck_01", 6, 0, 0)
    set_bone_euler(arm, "Head", 10, 0, 0)

    # Legs: thighs level & slightly splayed apart, knees ~90 deg, feet flat.
    set_bone_euler(arm, "thigh_l", -86, 0, -9)
    set_bone_euler(arm, "calf_l", 91, 0, 2)
    set_bone_euler(arm, "foot_l", -5, 0, 0)

    set_bone_euler(arm, "thigh_r", -86, 0, 9)
    set_bone_euler(arm, "calf_r", 91, 0, -2)
    set_bone_euler(arm, "foot_r", -5, 0, 0)

    # Arms: drop from T-pose to sides, bend elbows forward so hands rest on top of thighs.
    # Both arms have +Z = forward (-Y_world), so +rx bends forward on BOTH left and right;
    # +Y is outward (+X_world on L, -X_world on R), so ry and rz are mirrored (opposite sign).
    set_bone_euler(arm, "clavicle_l", 0, 0, -6)
    set_bone_euler(arm, "upperarm_l", 16, -8, -72, order="ZXY")
    set_bone_euler(arm, "lowerarm_l", 52, 22, 16, order="XYZ")
    set_bone_euler(arm, "hand_l", -14, -8, 10, order="XYZ")

    set_bone_euler(arm, "clavicle_r", 0, 0, 6)
    set_bone_euler(arm, "upperarm_r", 16, 8, 72, order="ZXY")
    set_bone_euler(arm, "lowerarm_r", 52, -22, -16, order="XYZ")
    set_bone_euler(arm, "hand_r", -14, 8, -10, order="XYZ")

    # Relaxed finger curl so hands don't stick out flat.
    for side, sgn in (("l", 1), ("r", -1)):
        for finger in ("index", "middle", "ring", "pinky"):
            for seg, deg in (("01", 22), ("02", 28), ("03", 18)):
                set_bone_euler(arm, f"{finger}_{seg}_{side}", 0, 0, sgn * deg)
        set_bone_euler(arm, f"thumb_01_{side}", sgn * 15, 0, sgn * 15)
        set_bone_euler(arm, f"thumb_02_{side}", 0, 0, sgn * 18)

    bpy.context.view_layer.update()
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_and_merge(arm, mesh_objs):
    """Apply armature deformation, join into one mesh, remove rig, and seat origin at seat-top."""
    for obj in mesh_objs:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            if mod.type == "ARMATURE":
                bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
        obj.vertex_groups.clear()

    # Delete the armature and any stray helper objects.
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.ops.object.delete()

    # Join all character meshes into one object.
    bpy.ops.object.select_all(action="DESELECT")
    for obj in mesh_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]
    if len(mesh_objs) > 1:
        bpy.ops.object.join()
    man = bpy.context.view_layer.objects.active
    man.name = "ProofMan"
    man.data.name = "ProofManMesh"

    # Scale slightly from 1.82 m superhero base to ~1.73 m (5'8" 1944 trooper) so knee-to-sole ≈ 0.47 m.
    scale_factor = 0.93
    man.scale = (scale_factor, scale_factor, scale_factor)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    # Place origin: X centered, soles at Z = -0.47 m (floor below seat top), seat contact at Z ≈ 0, Y ≈ 0.
    coords = [man.matrix_world @ v.co for v in man.data.vertices]
    min_z = min(c.z for c in coords)
    max_z = max(c.z for c in coords)
    min_y = min(c.y for c in coords)
    max_y = max(c.y for c in coords)
    # Center X, put soles at Z = -0.47, put rear of pelvis at Y = +0.16 (so back stays clear of cabin wall).
    dx = -0.5 * (min(c.x for c in coords) + max(c.x for c in coords))
    dz = -0.47 - min_z
    dy = 0.16 - max_y
    man.location = (dx, dy, dz)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Smooth shading for organic silhouette.
    bpy.ops.object.shade_smooth()

    coords = [man.matrix_world @ v.co for v in man.data.vertices]
    tris = sum(len(p.vertices) - 2 for p in man.data.polygons)
    print(
        f"Baked ProofMan: verts={len(man.data.vertices)} tris={tris} "
        f"X=[{min(c.x for c in coords):.3f},{max(c.x for c in coords):.3f}] "
        f"Y=[{min(c.y for c in coords):.3f},{max(c.y for c in coords):.3f}] "
        f"Z=[{min(c.z for c in coords):.3f},{max(c.z for c in coords):.3f}]"
    )
    return man


def export_glb(man, out_glb):
    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    man.select_set(True)
    bpy.context.view_layer.objects.active = man

    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_animations=False,
        export_skins=False,
        export_morph=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    size_kb = os.path.getsize(out_glb) / 1024.0
    print(f"Exported {out_glb} ({size_kb:.1f} KB)")


def render_preview(man, out_jpg):
    os.makedirs(os.path.dirname(out_jpg), exist_ok=True)
    scene = bpy.context.scene

    # Eevee Next in Blender 4.2+, Eevee in 4.0/4.1.
    engines = {e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.resolution_x = 800
    scene.render.resolution_y = 600
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 88
    scene.render.filepath = out_jpg
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 8

    # Plain grey background.
    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.18, 0.19, 0.20, 1.0)
        bg.inputs["Strength"].default_value = 0.7

    # Subtle seat reference slab (dark grey) so seated posture & floor height read clearly.
    bpy.ops.mesh.primitive_plane_add(size=2.5, location=(0, -0.2, -0.47))
    floor = bpy.context.active_object
    floor.data.materials.append(make_flat_material("PreviewFloor", (0.10, 0.10, 0.11, 1.0), 0.9))

    # Front three-quarter camera framed head-to-boots.
    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 40
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    target = mathutils.Vector((0.0, -0.22, 0.15))
    cam.location = mathutils.Vector((1.55, -2.25, 0.42))
    direction = target - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # Three-point studio lights.
    def add_light(name, loc, energy, size, color=(1.0, 0.98, 0.95)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (target - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    add_light("Key", (1.6, -1.8, 1.8), 160.0, 1.2, (1.0, 0.96, 0.90))
    add_light("Fill", (-1.8, -1.2, 0.8), 55.0, 1.8, (0.85, 0.92, 1.0))
    add_light("Rim", (-0.8, 1.6, 1.5), 90.0, 1.0, (1.0, 0.95, 0.88))

    bpy.ops.render.render(write_still=True)
    size_kb = os.path.getsize(out_jpg) / 1024.0
    print(f"Rendered {out_jpg} ({size_kb:.1f} KB)")


def main():
    t0 = time.time()
    in_path, out_glb, out_jpg = parse_args()

    bpy.ops.wm.read_factory_settings(use_empty=True)
    if in_path.lower().endswith((".gltf", ".glb")):
        bpy.ops.import_scene.gltf(filepath=in_path)
    elif in_path.lower().endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=in_path)
    else:
        raise SystemExit(f"Unsupported input format: {in_path}")

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise SystemExit("No armature found in imported model.")

    # Keep only meshes parented to the armature (drops stray helper meshes like Icosphere).
    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    for o in list(bpy.data.objects):
        if o is not arm and o not in mesh_objs:
            bpy.data.objects.remove(o, do_unlink=True)

    # Flat materials (no image textures): olive drab uniform, skin, dark brown boots.
    mat_od = make_flat_material("Uniform_OD", (0.105, 0.112, 0.062, 1.0), roughness=0.90)
    mat_skin = make_flat_material("Skin", (0.24, 0.145, 0.105, 1.0), roughness=0.78)
    mat_boots = make_flat_material("Boots", (0.045, 0.024, 0.014, 1.0), roughness=0.62, metallic=0.05)

    for obj in mesh_objs:
        assign_materials_from_weights(obj, mat_od, mat_skin, mat_boots)

    # Purge imported image textures and unused materials before export.
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)
    for mat in list(bpy.data.materials):
        if mat.users == 0:
            bpy.data.materials.remove(mat)

    pose_seated(arm)
    man = bake_and_merge(arm, mesh_objs)
    export_glb(man, out_glb)
    render_preview(man, out_jpg)
    print(f"Done in {time.time() - t0:.2f}s")


if __name__ == "__main__":
    main()

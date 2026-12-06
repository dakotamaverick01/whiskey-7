"""Assemble one dressed Whiskey 7 paratrooper from tier-4 part GLBs.

Combines base armature (Quaternius) + body (NEON-021) + helmet (NEON-022) +
chutes & harness (NEON-023) + carried gear (NEON-024), slims the superhero
proportions via pose-bone scale, checks BVH overlaps in rest and seated poses,
exports a static Draco-compressed GLB, and renders 1024x768 review JPGs.

Usage (one command, headless):
  blender --background --python tools/blender/assemble.py
  blender --background --python tools/blender/assemble.py -- [--out assets/men/trooper_mock.glb] [--review review/NEON-025]

On headless Linux without a display, prefix with `xvfb-run -a`.
"""

import argparse
import os
import sys
import time

import bpy
import mathutils
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.dont_write_bytecode = True
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)
import w7_poses  # noqa: E402
import rig_export  # noqa: E402

REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
DEFAULT_SRC = os.path.join(SCRIPT_DIR, "sources", "quaternius", "Superhero_Male_FullBody.gltf")
DEFAULT_PARTS = os.path.join(REPO_ROOT, "assets", "men", "parts")
DEFAULT_OUT = os.path.join(REPO_ROOT, "assets", "men", "trooper_mock.glb")
DEFAULT_RIG_DIR = os.path.join(REPO_ROOT, "assets", "men", "rig")
DEFAULT_REVIEW = os.path.join(REPO_ROOT, "review", "NEON-025b")
DEFAULT_RIG_REVIEW = os.path.join(REPO_ROOT, "review", "NEON-043")
ALL_FACE_BODIES = ("body_clean.glb", "body_full.glb", "body_streak.glb")

TRI_BUDGET = 18000

# Pose-bone slimming table: {bone_name: (sx, sy, sz)}.
# Bone local Y is ALWAYS bone length; X and Z are cross-section width and depth.
# Never scale bone length (sy = 1.00 everywhere) so clips made on the unslimmed skeleton fit.
# Applied with inherit_scale='NONE' on all bones so height (~1.78 m), head and hands stay natural.
SLIM = {
    "spine_02": (0.94, 1.00, 0.96),
    "spine_03": (0.90, 1.00, 0.94),
    "neck_01": (0.90, 1.00, 0.90),
    "clavicle_l": (0.94, 1.00, 0.94),
    "clavicle_r": (0.94, 1.00, 0.94),
    "upperarm_l": (0.85, 1.00, 0.85),
    "upperarm_r": (0.85, 1.00, 0.85),
    "lowerarm_l": (0.85, 1.00, 0.85),
    "lowerarm_r": (0.85, 1.00, 0.85),
}

# Exact material palette from tools/blender/README.md (sRGB hex, roughness, metallic).
PALETTE = {
    "w7_suit": ("#7d7457", 0.90, 0.0),
    "w7_webbing": ("#6b6646", 0.90, 0.0),
    "w7_canvas": ("#4f5236", 0.92, 0.0),
    "w7_helmet": ("#3c3f2e", 0.95, 0.0),
    "w7_net": ("#4a4a33", 0.95, 0.0),
    "w7_leather": ("#4a2f1d", 0.70, 0.0),
    "w7_skin": ("#b98a6e", 0.60, 0.0),
    "w7_metal": ("#2e302c", 0.45, 0.8),
    "w7_wood": ("#5a3a22", 0.60, 0.0),
    "w7_white": ("#b9b4a0", 0.90, 0.0),
}

# Default rifleman loadout: omit gear_carbine (trooper carries Garand in Griswold OR carbine, not both).
OMIT_PARTS = {"gear_carbine"}


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1 :] if "--" in argv else []
    ap = argparse.ArgumentParser(description="Assemble Whiskey 7 paratrooper GLB.")
    ap.add_argument("--src", default=DEFAULT_SRC, help="Quaternius base glTF/FBX.")
    ap.add_argument("--parts", default=DEFAULT_PARTS, help="Parts directory.")
    ap.add_argument("--body", default="body_streak.glb", help="Body GLB filename in parts dir.")
    ap.add_argument("--pose", default="seated_b", help="Export pose name from w7_poses.py.")
    ap.add_argument("--out", default=None, help="Output GLB path (or directory with --rig --all-faces).")
    ap.add_argument("--review", default=None, help="Output review JPG folder.")
    ap.add_argument("--rig", action="store_true", help="Export skinned rig GLB (w7_rig + man_near + man_far).")
    ap.add_argument("--all-faces", action="store_true", help="With --rig, build clean, full and streak in one run.")
    ap.add_argument("--no-render", action="store_true", help="Skip preview renders.")
    return ap.parse_args(args)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), 1.0)


def build_palette_materials():
    """Create canonical palette materials (preserving vertex color multiply on w7_skin)."""
    mats = {}
    for name, (hex_col, rough, metal) in PALETTE.items():
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        nt = mat.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        rgba = hex_to_rgba(hex_col)
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if name == "w7_skin":
            vcol = nt.nodes.new("ShaderNodeVertexColor")
            vcol.layer_name = "Col"
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs["A"].default_value = rgba
            nt.links.new(vcol.outputs["Color"], mix.inputs["B"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        mats[name] = mat
    return mats


def unify_materials(objs, palette_mats):
    """Map imported materials (including .001 duplicates) onto canonical palette materials."""
    for obj in objs:
        mesh = obj.data
        for i, mat in enumerate(mesh.materials):
            if mat is None:
                continue
            base = mat.name.split(".")[0]
            if base in palette_mats:
                mesh.materials[i] = palette_mats[base]
        # Ensure vertex-color attribute on BodySkin is named 'Col' so w7_skin shader reads it.
        if mesh.color_attributes and "Col" not in mesh.color_attributes:
            mesh.color_attributes[0].name = "Col"
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    for mat in list(bpy.data.materials):
        if mat.users == 0:
            bpy.data.materials.remove(mat)
    for name, mat in palette_mats.items():
        if mat.name != name:
            mat.name = name


def import_base_rig(src_path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise SystemExit(f"No armature found in {src_path}")

    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    for o in list(bpy.data.objects):
        if o is not arm and o not in mesh_objs:
            bpy.data.objects.remove(o, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)

    ref_body = max(mesh_objs, key=lambda o: len(o.data.vertices))
    # Drop Eyes/Eyebrows from the base model (body_*.glb supplies them).
    for o in mesh_objs:
        if o is not ref_body:
            bpy.data.objects.remove(o, do_unlink=True)

    # Disable scale inheritance so SLIM scales each bone cleanly without compounding on head/hands.
    for b in arm.data.bones:
        b.inherit_scale = "NONE"

    return arm, ref_body


def import_part_glb(path, omit_names=()):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    added = [o for o in bpy.data.objects if o not in before]
    kept = []
    for o in added:
        if o.type == "MESH":
            base_name = o.name.split(".")[0]
            if base_name in omit_names:
                bpy.data.objects.remove(o, do_unlink=True)
                continue
            kept.append(o)
        else:
            bpy.data.objects.remove(o, do_unlink=True)
    return kept


def bind_parts(arm, ref_body, part_objs):
    """Bind SKIN parts via nearest-face Data Transfer and rigid parts via BONE parenting."""
    skin_objs = []
    rigid_objs = []

    for obj in part_objs:
        bone_name = obj.get("w7_bone", "SKIN")
        if bone_name == "SKIN":
            obj.vertex_groups.clear()
            dt = obj.modifiers.new("CopyWeights", "DATA_TRANSFER")
            dt.object = ref_body
            dt.use_vert_data = True
            dt.data_types_verts = {"VGROUP_WEIGHTS"}
            dt.vert_mapping = "POLYINTERP_NEAREST"
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.datalayout_transfer(modifier=dt.name)
            bpy.ops.object.modifier_apply(modifier=dt.name)
            am = obj.modifiers.new("Armature", "ARMATURE")
            am.object = arm
            skin_objs.append(obj)
        else:
            if bone_name not in arm.pose.bones:
                raise SystemExit(f"Unknown w7_bone {bone_name!r} on {obj.name}")
            saved_world = obj.matrix_world.copy()
            obj.parent = arm
            obj.parent_type = "BONE"
            obj.parent_bone = bone_name
            bpy.context.view_layer.update()
            pbone = arm.pose.bones[bone_name]
            bone_mat = arm.matrix_world @ pbone.matrix @ Matrix.Translation((0.0, pbone.length, 0.0))
            obj.matrix_parent_inverse = bone_mat.inverted()
            obj.matrix_world = saved_world
            rigid_objs.append(obj)

    return skin_objs, rigid_objs


def apply_slim(arm):
    """Apply SLIM pose-bone scale table on top of the current pose."""
    for bname, scale in SLIM.items():
        pb = arm.pose.bones.get(bname)
        if pb is not None:
            pb.scale = scale
    bpy.context.view_layer.update()


def eval_mesh_world(obj, depsgraph, exclude_mats=()):
    ev = obj.evaluated_get(depsgraph)
    me = ev.to_mesh()
    mat = ev.matrix_world
    nmat = mat.to_3x3().inverted_safe().transposed()
    verts = [mat @ v.co for v in me.vertices]
    normals = [(nmat @ v.normal).normalized() for v in me.vertices]
    mat_names = [m.name.split(".")[0] if m else "" for m in me.materials]
    tris = []
    for p in me.polygons:
        if exclude_mats and p.material_index < len(mat_names) and mat_names[p.material_index] in exclude_mats:
            continue
        pv = tuple(p.vertices)
        for i in range(1, len(pv) - 1):
            tris.append((pv[0], pv[i], pv[i + 1]))
    ev.to_mesh_clear()
    return verts, normals, tris


def eval_bvh(obj, depsgraph, exclude_mats=()):
    verts, _, tris = eval_mesh_world(obj, depsgraph, exclude_mats=exclude_mats)
    return BVHTree.FromPolygons(verts, tris)


# Strap materials on limb-strapped parts (straps wrapping the suit/boot are allowed to touch the suit).
STRAP_ONLY_MATS = {
    "gear_gasmask": ("w7_webbing",),
    "gear_knife": ("w7_leather",),
    "helmet_straps": ("w7_webbing", "w7_leather"),
}


def check_overlaps(label, body_objs, rigid_objs):
    """Check BVH triangle overlaps between every rigid/rigid pair and body/rigid pair."""
    deps = bpy.context.evaluated_depsgraph_get()
    bvhs = {}
    bvhs_nostrap = {}
    for o in body_objs + rigid_objs:
        bvhs[o.name] = eval_bvh(o, deps)
        ex = STRAP_ONLY_MATS.get(o.name, ())
        bvhs_nostrap[o.name] = eval_bvh(o, deps, exclude_mats=ex) if ex else bvhs[o.name]

    hits = []
    strap_touches = []
    # Rigid vs rigid (full geometry)
    for i in range(len(rigid_objs)):
        for j in range(i + 1, len(rigid_objs)):
            a, b = rigid_objs[i].name, rigid_objs[j].name
            # Skip internal helmet sub-parts (shell/net/straps are one assembly).
            if a.startswith("helmet_") and b.startswith("helmet_"):
                continue
            ov = bvhs[a].overlap(bvhs[b])
            if ov:
                hits.append((a, b, len(ov)))

    # Body/suit/boots vs rigid (excluding wrap-around straps that touch the suit)
    for bo in body_objs:
        for ro in rigid_objs:
            ov = bvhs[bo.name].overlap(bvhs_nostrap[ro.name])
            if ov:
                hits.append((bo.name, ro.name, len(ov)))
            elif ro.name in STRAP_ONLY_MATS:
                ov_s = bvhs[bo.name].overlap(bvhs[ro.name])
                if ov_s:
                    strap_touches.append((bo.name, ro.name, len(ov_s)))

    print(f"\n--- Overlap check ({label}) ---")
    if not hits:
        print("  NONE" + (f" ({len(strap_touches)} strap-on-suit touches allowed)" if strap_touches else ""))
    else:
        for a, b, n in sorted(hits, key=lambda x: -x[2]):
            print(f"  OVERLAP: {a:18s} <-> {b:18s} : {n:4d} tri pairs")
    return hits


def check_gaps(label, body_objs, rigid_objs):
    """Measure gap between each rigid part's inner/back face and the body/suit under it (target <= 2 cm)."""
    deps = bpy.context.evaluated_depsgraph_get()
    b_verts, b_tris = [], []
    for bo in body_objs:
        v, _, t = eval_mesh_world(bo, deps)
        off = len(b_verts)
        b_verts.extend(v)
        b_tris.extend([(a + off, b + off, c + off) for a, b, c in t])
    body_bvh = BVHTree.FromPolygons(b_verts, b_tris)

    # helmet_net rests on helmet_shell rather than directly on the skull.
    shell = next((o for o in rigid_objs if o.name == "helmet_shell"), None)
    shell_bvh = None
    if shell is not None:
        sv, _, st = eval_mesh_world(shell, deps)
        off = len(b_verts)
        shell_bvh = BVHTree.FromPolygons(b_verts + sv, b_tris + [(a + off, b + off, c + off) for a, b, c in st])

    print(f"\n--- Gap check ({label}) [target <= 2.0 cm] ---")
    bad = []
    for ro in rigid_objs:
        verts, normals, _ = eval_mesh_world(ro, deps)
        ref_bvh = shell_bvh if (ro.name == "helmet_net" and shell_bvh is not None) else body_bvh
        if not verts:
            continue
        # Part bounding-box center and primary inward direction toward the body surface.
        c = Vector((
            0.5 * (min(v.x for v in verts) + max(v.x for v in verts)),
            0.5 * (min(v.y for v in verts) + max(v.y for v in verts)),
            0.5 * (min(v.z for v in verts) + max(v.z for v in verts)),
        ))
        loc_c, _, _, _ = ref_bvh.find_nearest(c)
        d_in = (loc_c - c).normalized() if (loc_c is not None and (loc_c - c).length > 1e-5) else None

        inner_pts = []
        all_dists = []
        for v, n in zip(verts, normals):
            loc, _, _, d = ref_bvh.find_nearest(v)
            if loc is None:
                continue
            all_dists.append(d)
            if d_in is not None and n.dot(d_in) > 0.25 and (v - c).dot(d_in) >= 0.0:
                inner_pts.append((v.z, d))
        all_dists.sort()
        if len(inner_pts) >= 8:
            inner_dists = sorted(d for _, d in inner_pts)
        else:
            inner_dists = all_dists[: max(1, len(all_dists) // 5)]
        d_min = all_dists[0] * 100.0 if all_dists else 0.0
        # Contact-strip gap (10th percentile of inner-facing surface; captures where a flat pack
        # contacts a curved torso while still catching floating or tilted packs).
        d_contact = inner_dists[len(inner_dists) // 10] * 100.0 if inner_dists else 0.0
        extra = ""
        if ro.name == "chute_main" and inner_pts:
            top_d = sorted(d for z, d in inner_pts if z >= c.z)
            bot_d = sorted(d for z, d in inner_pts if z < c.z)
            t_cm = (top_d[len(top_d) // 10] if top_d else 0.0) * 100.0
            b_cm = (bot_d[len(bot_d) // 10] if bot_d else 0.0) * 100.0
            d_contact = max(t_cm, b_cm)
            extra = f" (top={t_cm:.2f}cm bot={b_cm:.2f}cm)"
        ok = d_contact <= 2.0
        status = "OK" if ok else "GAP!"
        if not ok:
            bad.append((ro.name, d_contact))
        print(
            f"  {ro.name:16s} ({str(ro.get('w7_bone')):8s}) "
            f"min={d_min:4.2f}cm  contact={d_contact:5.2f}cm{extra}  [{status}]"
        )
    return bad


def setup_studio():
    scene = bpy.context.scene
    engines = {e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 768
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 85
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16

    world = bpy.data.worlds.new("AssembleWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.20, 0.21, 0.22, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 42
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    target = Vector((0.0, 0.0, 1.0))

    def add_light(name, loc, energy, size, color=(1.0, 0.98, 0.95)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (target - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    add_light("Key", (1.6, -2.2, 2.2), 210.0, 1.4, (1.0, 0.97, 0.92))
    add_light("Fill", (-2.0, -1.5, 1.3), 90.0, 2.0, (0.88, 0.94, 1.0))
    add_light("Rim", (-0.6, 2.1, 2.0), 140.0, 1.2, (1.0, 0.96, 0.90))
    return cam


def render_view(cam, loc, target, out_jpg, lens=42):
    os.makedirs(os.path.dirname(out_jpg), exist_ok=True)
    cam.data.lens = lens
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_jpg
    bpy.ops.render.render(write_still=True)
    kb = os.path.getsize(out_jpg) / 1024.0
    print(f"Rendered {out_jpg} ({kb:.1f} KB)")


def bake_merge_and_export(arm, ref_body, part_objs, out_glb):
    """Apply pose + SLIM, merge all parts into one static mesh, place seat origin, export Draco GLB."""
    # Remove reference base body before baking.
    bpy.data.objects.remove(ref_body, do_unlink=True)

    # Apply armature modifiers on SKIN parts and clear bone parenting on rigid parts.
    for obj in part_objs:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
        obj.vertex_groups.clear()

    bpy.data.objects.remove(arm, do_unlink=True)

    # Ensure every part has a 'Col' vertex color attribute (white default) before joining,
    # so BodySkin's charcoal face streaks survive bpy.ops.object.join().
    for obj in part_objs:
        me = obj.data
        if "Col" not in me.color_attributes:
            ca = me.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
            for c in ca.data:
                c.color = (1.0, 1.0, 1.0, 1.0)
        me.color_attributes.active_color = me.color_attributes["Col"]

    # Measure chute_main rear Y and boots min Z before joining so seat placement is exact.
    chute_main = next((o for o in part_objs if o.name == "chute_main"), None)
    boots = next((o for o in part_objs if o.name == "Corcoran_Boots"), None)
    if boots:
        sole_z = min((boots.matrix_world @ v.co).z for v in boots.data.vertices)
    else:
        sole_z = min((o.matrix_world @ v.co).z for o in part_objs for v in o.data.vertices)
    if chute_main:
        pack_back_y = max((chute_main.matrix_world @ v.co).y for v in chute_main.data.vertices)
    else:
        pack_back_y = max((o.matrix_world @ v.co).y for o in part_objs for v in o.data.vertices)

    # Join all parts into one static mesh object.
    bpy.ops.object.select_all(action="DESELECT")
    for obj in part_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = part_objs[0]
    bpy.ops.object.join()
    man = bpy.context.view_layer.objects.active
    man.name = "TrooperMock"
    man.data.name = "TrooperMockMesh"

    # Keep natural ~1.78 m scale (base Superhero height is 1.81 m -> 0.983 -> 1.78 m).
    scale_factor = 0.98
    man.scale = (scale_factor, scale_factor, scale_factor)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    # Origin at seat-top center: soles at Z = -0.48 m (cabin floor below SEAT_Y + SEAT_TOP = 0.48),
    # rear of main pack at Y = +0.19 m (so pack sits against seat back/wall without clipping fuselage).
    coords = [man.matrix_world @ v.co for v in man.data.vertices]
    cx = 0.5 * (min(c.x for c in coords) + max(c.x for c in coords))
    dz = -0.48 - sole_z * scale_factor
    dy = 0.19 - pack_back_y * scale_factor
    man.location = (-cx, dy, dz)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    coords = [man.matrix_world @ v.co for v in man.data.vertices]
    tris = sum(max(0, len(p.vertices) - 2) for p in man.data.polygons)
    mats = [m.name for m in man.data.materials]
    print(
        f"\nBaked {man.name}: tris={tris} (budget <= {TRI_BUDGET}) mats={mats}\n"
        f"  X=[{min(c.x for c in coords):+.3f},{max(c.x for c in coords):+.3f}] "
        f"Y=[{min(c.y for c in coords):+.3f},{max(c.y for c in coords):+.3f}] "
        f"Z=[{min(c.z for c in coords):+.3f},{max(c.z for c in coords):+.3f}]"
    )
    if tris > TRI_BUDGET:
        raise SystemExit(f"Triangle budget exceeded: {tris} > {TRI_BUDGET}")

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
    kb = os.path.getsize(out_glb) / 1024.0
    print(f"Exported {out_glb} ({kb:.1f} KB)")
    return man, tris


def _face_name_from_body(body_filename):
    stem = os.path.splitext(os.path.basename(body_filename))[0]
    if stem.startswith("body_"):
        return stem[len("body_") :]
    return stem


def _assemble_one(args, body_file):
    arm, ref_body = import_base_rig(args.src)
    ref_body.hide_render = True
    ref_body.hide_viewport = True

    part_files = [
        body_file,
        "helmet.glb",
        "chutes.glb",
        "harness.glb",
        "gear.glb",
    ]
    part_objs = []
    for fname in part_files:
        path = os.path.join(args.parts, fname)
        part_objs.extend(import_part_glb(path, omit_names=OMIT_PARTS))

    palette_mats = build_palette_materials()
    unify_materials(part_objs, palette_mats)

    print(f"\n--- Part triangle counts ({body_file}) ---")
    total_tris = 0
    for o in part_objs:
        t = sum(max(0, len(p.vertices) - 2) for p in o.data.polygons)
        total_tris += t
        print(f"  {o.name:20s} w7_bone={str(o.get('w7_bone')):10s} tris={t:5d}")
    print(f"  {'TOTAL':39s} tris={total_tris:5d}")

    skin_objs, rigid_objs = bind_parts(arm, ref_body, part_objs)
    return arm, ref_body, part_objs, skin_objs, rigid_objs


def main():
    t0 = time.time()
    args = parse_args()

    if args.rig:
        review_dir = args.review or DEFAULT_RIG_REVIEW
        bodies = list(ALL_FACE_BODIES) if args.all_faces else [args.body]
        for idx, body_file in enumerate(bodies):
            face = _face_name_from_body(body_file)
            if args.out and not args.all_faces:
                out_glb = args.out
            else:
                out_dir = args.out if (args.out and args.all_faces) else DEFAULT_RIG_DIR
                out_glb = os.path.join(out_dir, f"trooper_{face}.glb")
            arm, ref_body, part_objs, skin_objs, rigid_objs = _assemble_one(args, body_file)
            # Render the studio review shots once (on body_streak if --all-faces, else on the single face).
            render_this = (not args.no_render) and (not args.all_faces or face == "streak")
            rig_export.build_and_export_rig(
                arm=arm,
                ref_body=ref_body,
                part_objs=part_objs,
                skin_objs=skin_objs,
                rigid_objs=rigid_objs,
                slim_table=SLIM,
                palette_dict=PALETTE,
                hex_to_rgba_fn=hex_to_rgba,
                out_glb=out_glb,
                review_dir=review_dir,
                setup_studio_fn=setup_studio,
                render_view_fn=render_view,
                do_render=render_this,
            )
        print(f"\nAll rig exports done in {time.time() - t0:.2f}s")
        return

    out_glb = args.out or DEFAULT_OUT
    review_dir = args.review or DEFAULT_REVIEW
    arm, ref_body, part_objs, skin_objs, rigid_objs = _assemble_one(args, args.body)
    body_objs = [o for o in skin_objs if o.name in ("BodySkin", "M1942_JumpSuit", "Corcoran_Boots")]

    # 1. Rest pose + SLIM: main pack thickness, overlap & gap checks + 3 renders.
    w7_poses.reset_pose(arm)
    chute_main = next((o for o in rigid_objs if o.name == "chute_main"), None)
    if chute_main is not None:
        deps = bpy.context.evaluated_depsgraph_get()
        cm_v, _, _ = eval_mesh_world(chute_main, deps)
        cm_thick = (max(p.y for p in cm_v) - min(p.y for p in cm_v)) * 100.0
        print(f"\nMain pack (chute_main) thickness: {cm_thick:.2f} cm (budget <= 14.0 cm)")
    apply_slim(arm)
    check_overlaps("rest + SLIM", body_objs, rigid_objs)
    check_gaps("rest + SLIM", body_objs, rigid_objs)

    cam = None
    if not args.no_render:
        cam = setup_studio()
        render_view(cam, (1.65, -2.90, 1.12), (0.0, 0.0, 0.92), os.path.join(review_dir, "rest-front34.jpg"))
        render_view(cam, (3.15, -0.08, 1.05), (0.0, 0.0, 0.92), os.path.join(review_dir, "rest-side.jpg"))
        render_view(cam, (0.60, 3.15, 1.08), (0.0, 0.0, 0.92), os.path.join(review_dir, "rest-back.jpg"))

    # 2. Seated A + SLIM: overlap & gap checks + seated side & front 3/4 renders.
    w7_poses.apply_pose(arm, "seated_a", weight=1.0)
    apply_slim(arm)
    check_overlaps("seated_a + SLIM", body_objs, rigid_objs)
    check_gaps("seated_a + SLIM", body_objs, rigid_objs)

    if not args.no_render:
        # Reference seat pan for seated checks (deleted before export).
        pelvis_w = arm.matrix_world @ arm.pose.bones["pelvis"].head
        seat_z = pelvis_w.z - 0.115
        seat_mat = bpy.data.materials.new("SeatRef")
        seat_mat.use_nodes = True
        seat_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.08, 0.09, 0.08, 1.0)
        seat_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.85
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -0.02, seat_z - 0.02))
        seat_obj = bpy.context.active_object
        seat_obj.scale = (0.56, 0.44, 0.04)
        seat_obj.data.materials.append(seat_mat)

        render_view(cam, (2.25, -0.35, seat_z + 0.30), (0.0, -0.10, seat_z + 0.20), os.path.join(review_dir, "seated-side.jpg"))
        render_view(cam, (1.55, -2.05, seat_z + 0.45), (0.0, -0.10, seat_z + 0.22), os.path.join(review_dir, "seated-front34.jpg"))
        bpy.data.objects.remove(seat_obj, do_unlink=True)
        bpy.data.materials.remove(seat_mat)

    # 3. Export pose (default seated_b: upright, level head matching neighbours) + SLIM.
    if args.pose != "seated_a":
        w7_poses.apply_pose(arm, args.pose, weight=1.0)
        apply_slim(arm)
        check_overlaps(f"{args.pose} + SLIM", body_objs, rigid_objs)
        check_gaps(f"{args.pose} + SLIM", body_objs, rigid_objs)

    bake_merge_and_export(arm, ref_body, part_objs, out_glb)
    print(f"Done in {time.time() - t0:.2f}s")


if __name__ == "__main__":
    main()

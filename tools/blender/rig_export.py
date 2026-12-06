"""Skinned rig export, verification and studio rendering for Whiskey 7 paratroopers (NEON-043).

Implements the "Rig and clips" contract in tools/blender/README.md:
- Applies SLIM (width & depth only, never bone length) into the rest pose.
- Origin at seat-top centre (soles at Z = -0.48 m in Blender), armature named `w7_rig`.
- Two skinned meshes bound to `w7_rig`: `man_near` (<= 12k tris) and `man_far` (3.5k-4.5k tris).
- One material `w7_man` with linear vertex colour `COLOR_0` and second UV map `w7_mat`
  whose U = (palette_index + 0.5) / 16.
- Max 4 bone weights per vertex, normalised.
- Re-imports the exported GLB into a fresh scene, poses with w7_poses.py in
  seated_a, standing_hooked, shuffle_l, runs overlap & gap checks on the deformed
  skinned mesh, and renders review JPGs.
"""

import os

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

import w7_poses

# Canonical palette order from tools/blender/README.md (row order: 0..9).
PALETTE_ORDER = [
    "w7_suit",     # 0
    "w7_webbing",  # 1
    "w7_canvas",   # 2
    "w7_helmet",   # 3
    "w7_net",      # 4
    "w7_leather",  # 5
    "w7_skin",     # 6
    "w7_metal",    # 7
    "w7_wood",     # 8
    "w7_white",    # 9
]
PALETTE_INDEX = {name: i for i, name in enumerate(PALETTE_ORDER)}

NEAR_TRI_BUDGET = 12000
FAR_TRI_MIN = 3500
FAR_TRI_MAX = 4500
MAX_GLB_KB = 700.0
MAX_WEIGHTS = 4

# Per-part decimation ratios to reach <= 12k tris for man_near while keeping
# head/hands, suit volume, helmet, packs and rigid kit crisp (so gaps stay <= 2 cm).
NEAR_DECIMATE = {
    "M1942_JumpSuit": 0.70,
    "Corcoran_Boots": 0.36,
    "harness": 0.34,
    "helmet_net": 0.38,
    "helmet_straps": 0.58,
    "gear_belt": 0.36,
    "Eyebrows": 0.30,
    "Eyes": 0.30,
    "gear_knife": 0.48,
    "gear_gasmask": 0.65,
}

# Per-part decimation ratios for man_far (~4k tris: 3.5k-4.5k), keeping silhouette
# on helmet, packs, rifle case, gasmask and boots while reducing suit/body/straps further.
FAR_DECIMATE = {
    "M1942_JumpSuit": 0.19,
    "BodySkin": 0.18,
    "Corcoran_Boots": 0.24,
    "chute_main": 0.26,
    "harness": 0.18,
    "chute_reserve": 0.30,
    "helmet_shell": 0.38,
    "helmet_net": 0.25,
    "helmet_straps": 0.26,
    "helmet_packet": 0.40,
    "gear_belt": 0.22,
    "Eyebrows": 0.20,
    "Eyes": 0.20,
    "gear_knife": 0.45,
    "gear_gasmask": 0.58,
    "gear_griswold": 0.55,
    "gear_musette": 0.52,
    "gear_canteen": 0.50,
    "gear_shovel": 0.50,
}

VERIFY_POSES = ("seated_a", "standing_hooked", "shuffle_l")

# Strap materials that wrap around suit/boot (allowed to touch body/suit).
STRAP_ONLY_MATS = {
    "gear_gasmask": ("w7_webbing",),
    "gear_knife": ("w7_leather",),
    "helmet_straps": ("w7_webbing", "w7_leather"),
}


def _count_tris(mesh_data):
    return sum(max(0, len(p.vertices) - 2) for p in mesh_data.polygons)


def _measure_height(objs):
    deps = bpy.context.evaluated_depsgraph_get()
    min_z = float("inf")
    max_z = float("-inf")
    for obj in objs:
        ev = obj.evaluated_get(deps)
        me = ev.to_mesh()
        mat = ev.matrix_world
        for v in me.vertices:
            z = (mat @ v.co).z
            if z < min_z:
                min_z = z
            if z > max_z:
                max_z = z
        ev.to_mesh_clear()
    return min_z, max_z, max_z - min_z


def apply_slim_to_rest(arm, skin_objs, rigid_objs, slim_table):
    """Apply SLIM (width & depth only, never bone length) into rest pose and deform meshes to match."""
    # Validate SLIM never scales bone length (local Y in Blender).
    for bname, (sx, sy, sz) in slim_table.items():
        if abs(sy - 1.0) > 1e-6:
            raise SystemExit(f"SLIM must never scale bone length (Y): {bname} has sy={sy}")

    bone_len_before = {b.name: b.length for b in arm.data.bones}

    w7_poses.reset_pose(arm)
    bpy.context.view_layer.update()
    all_parts = skin_objs + rigid_objs
    _, _, h_before = _measure_height(all_parts)

    # Apply SLIM pose scale (inherit_scale is already 'NONE' on all bones).
    for bname, scale in slim_table.items():
        pb = arm.pose.bones.get(bname)
        if pb is not None:
            pb.scale = scale
    bpy.context.view_layer.update()

    _, _, h_after = _measure_height(all_parts)
    dh_cm = abs(h_after - h_before) * 100.0
    print(
        f"\nSLIM height check: before={h_before:.4f} m  after={h_after:.4f} m  "
        f"delta={dh_cm:.3f} cm (budget <= 1.0 cm)"
    )
    if dh_cm > 1.0:
        raise SystemExit(f"Height changed by {dh_cm:.3f} cm (> 1.0 cm) after SLIM")

    # Deform SKIN parts to match the slimmed rest pose (keeps vertex groups intact).
    for obj in skin_objs:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            if mod.type == "ARMATURE":
                bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Bake rigid parts in their slimmed world transform and weight 100% to w7_bone.
    for obj in rigid_objs:
        bone_name = obj.get("w7_bone")
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        obj.vertex_groups.clear()
        vg = obj.vertex_groups.new(name=bone_name)
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")

    # Apply pose as rest on armature (since sy == 1.0 everywhere, bone lengths stay identical).
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    w7_poses.reset_pose(arm)

    # Restore standard scale inheritance now that SLIM is baked into the rest mesh.
    for b in arm.data.bones:
        b.inherit_scale = "FULL"

    max_len_diff = max(abs(arm.data.bones[n].length - l0) for n, l0 in bone_len_before.items())
    print(f"Bone length preservation: max delta = {max_len_diff * 1000.0:.4f} mm ({len(bone_len_before)} bones)")
    if max_len_diff > 1e-4:
        raise SystemExit(f"Bone length changed by {max_len_diff:.6f} m after SLIM rest apply")

    arm.name = "w7_rig"
    arm.data.name = "w7_rig"
    return h_before, h_after


def shift_origin_to_seat(arm, part_objs):
    """Shift armature edit bones and mesh vertices in Z so soles sit at Z = -0.48 m."""
    boots = next((o for o in part_objs if o.name == "Corcoran_Boots"), None)
    if boots is not None:
        sole_z = min((boots.matrix_world @ v.co).z for v in boots.data.vertices)
    else:
        sole_z = min((o.matrix_world @ v.co).z for o in part_objs for v in o.data.vertices)
    dz = -0.48 - sole_z

    # Shift edit bones inside w7_rig so armature object transform stays identity.
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for eb in arm.data.edit_bones:
        eb.head.z += dz
        eb.tail.z += dz
    bpy.ops.object.mode_set(mode="OBJECT")

    # Shift all part mesh vertices by the same dz.
    for obj in part_objs:
        for v in obj.data.vertices:
            v.co.z += dz
        obj.data.update()

    new_sole_z = min(v.co.z for v in boots.data.vertices) if boots else -0.48
    print(f"Seat origin shift: dz={dz:+.4f} m -> soles Z={new_sole_z:+.4f} m (target -0.4800 m)")
    return dz


def build_single_material():
    """Create canonical single material `w7_man` driven by vertex colour COLOR_0."""
    mat = bpy.data.materials.new(name="w7_man")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.90
    bsdf.inputs["Metallic"].default_value = 0.0

    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "COLOR_0"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def bake_vertex_color_and_mat_uv(part_objs, palette_dict, hex_to_rgba_fn):
    """Bake linear palette COLOR_0 and second UV map `w7_mat` onto every part, then assign `w7_man`."""
    w7_man = build_single_material()

    for obj in part_objs:
        me = obj.data
        mat_names = [m.name.split(".")[0] if m else "w7_suit" for m in me.materials]

        # Read existing per-corner Col (face camo on BodySkin) before modifying attributes.
        col_src = None
        if "Col" in me.color_attributes:
            ca_old = me.color_attributes["Col"]
            if ca_old.domain == "CORNER":
                col_src = [tuple(c.color) for c in ca_old.data]
            elif ca_old.domain == "POINT":
                pt_cols = [tuple(c.color) for c in ca_old.data]
                col_src = [pt_cols[loop.vertex_index] for loop in me.loops]

        # Ensure UV channel 0 exists and is named 'UVMap' (kept for later textures).
        if len(me.uv_layers) == 0:
            uv0 = me.uv_layers.new(name="UVMap")
            for d in uv0.data:
                d.uv = (0.0, 0.0)
        else:
            me.uv_layers[0].name = "UVMap"
            while len(me.uv_layers) > 1:
                me.uv_layers.remove(me.uv_layers[-1])

        # Create second UV map 'w7_mat' (TEXCOORD_1): U = (palette_index + 0.5) / 16.
        uv_mat = me.uv_layers.new(name="w7_mat")

        # Create linear FLOAT_COLOR attribute 'COLOR_0' on corners.
        if "COLOR_0" in me.color_attributes:
            me.color_attributes.remove(me.color_attributes["COLOR_0"])
        ca_out = me.color_attributes.new(name="COLOR_0", type="FLOAT_COLOR", domain="CORNER")

        for poly in me.polygons:
            base = mat_names[poly.material_index] if poly.material_index < len(mat_names) else "w7_suit"
            if base not in palette_dict:
                base = "w7_suit"
            pr, pg, pb, _ = hex_to_rgba_fn(palette_dict[base][0])
            idx = PALETTE_INDEX.get(base, 0)
            u_val = (idx + 0.5) / 16.0

            for li in poly.loop_indices:
                if base == "w7_skin" and col_src is not None:
                    sr, sg, sb, _ = col_src[li]
                    ca_out.data[li].color = (pr * sr, pg * sg, pb * sb, 1.0)
                else:
                    ca_out.data[li].color = (pr, pg, pb, 1.0)
                uv_mat.data[li].uv = (u_val, 0.5)

        # Remove any old color attributes (e.g. 'Col') so COLOR_0 is the sole vertex colour.
        for ca in list(me.color_attributes):
            if ca.name != "COLOR_0":
                me.color_attributes.remove(ca)
        me.color_attributes.active_color = me.color_attributes["COLOR_0"]
        me.color_attributes.render_color_index = 0

        # Replace material slots with the single w7_man material.
        me.materials.clear()
        me.materials.append(w7_man)
        for poly in me.polygons:
            poly.material_index = 0

    return w7_man


def _enforce_max_weights(obj, arm, max_weights=MAX_WEIGHTS):
    """Limit vertex weights to top `max_weights` valid bone groups and normalise to sum 1.0."""
    valid_bones = set(arm.data.bones.keys())
    vgroups = obj.vertex_groups
    group_is_bone = [vg.name in valid_bones for vg in vgroups]

    # Remove any non-bone vertex groups first.
    for vg in list(vgroups):
        if vg.name not in valid_bones:
            vgroups.remove(vg)

    # Rebuild lookup after removal.
    vgroups = obj.vertex_groups
    fallback_vg = vgroups.get("spine_02") or vgroups.new(name="spine_02")

    max_found = 0
    for v in obj.data.vertices:
        entries = [(g.group, g.weight) for g in v.groups if g.weight > 1e-6]
        if not entries:
            fallback_vg.add([v.index], 1.0, "REPLACE")
            max_found = max(max_found, 1)
            continue
        entries.sort(key=lambda x: -x[1])
        keep = entries[:max_weights]
        drop = entries[max_weights:]
        for gi, _ in drop:
            vgroups[gi].remove([v.index])
        total = sum(w for _, w in keep)
        if total > 0.0:
            inv = 1.0 / total
            for gi, w in keep:
                vgroups[gi].add([v.index], w * inv, "REPLACE")
        max_found = max(max_found, len(keep))

    # Verify actual max weights per vertex after enforcement.
    actual_max = max((sum(1 for g in v.groups if g.weight > 1e-6) for v in obj.data.vertices), default=0)
    return actual_max


def _decimate_and_join(arm, part_objs, name, ratios):
    """Duplicate parts, decimate per-part to preserve material/weight seams, join and bind to w7_rig."""
    dups = []
    for src in part_objs:
        base_name = src.name.split(".")[0]
        dup = src.copy()
        dup.data = src.data.copy()
        bpy.context.scene.collection.objects.link(dup)
        ratio = ratios.get(base_name, 1.0)
        if ratio < 0.999 and _count_tris(dup.data) > 24:
            mod = dup.modifiers.new("Decimate", "DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = ratio
            mod.use_collapse_triangulate = True
            bpy.ops.object.select_all(action="DESELECT")
            dup.select_set(True)
            bpy.context.view_layer.objects.active = dup
            bpy.ops.object.modifier_apply(modifier=mod.name)
        dups.append(dup)

    bpy.ops.object.select_all(action="DESELECT")
    for d in dups:
        d.select_set(True)
    bpy.context.view_layer.objects.active = dups[0]
    bpy.ops.object.join()
    merged = bpy.context.view_layer.objects.active
    merged.name = name
    merged.data.name = f"{name}_mesh"
    merged.data.validate(verbose=False)

    # Ensure UV layer order is UVMap (0), w7_mat (1) and COLOR_0 is active.
    if "COLOR_0" in merged.data.color_attributes:
        merged.data.color_attributes.active_color = merged.data.color_attributes["COLOR_0"]
        merged.data.color_attributes.render_color_index = 0

    max_w = _enforce_max_weights(merged, arm, MAX_WEIGHTS)
    tris = _count_tris(merged.data)

    merged.parent = arm
    merged.parent_type = "OBJECT"
    merged.matrix_parent_inverse = Matrix.Identity(4)
    am = merged.modifiers.new("Armature", "ARMATURE")
    am.object = arm
    return merged, tris, max_w


def snapshot_part_geometry(body_objs, rigid_objs, other_objs=()):
    """Capture pure-Python rest-pose triangles for EVERY part so re-imported triangles classify cleanly."""
    snaps = []
    for role, objs in (("body", body_objs), ("rigid", rigid_objs), ("other", other_objs)):
        for obj in objs:
            me = obj.data
            mat_names = [m.name.split(".")[0] if m else "" for m in me.materials]
            pal_set = {PALETTE_INDEX.get(mn, 0) for mn in mat_names}
            verts = [tuple(v.co) for v in me.vertices]
            tris = []
            tri_mats = []
            for p in me.polygons:
                pv = tuple(p.vertices)
                mname = mat_names[p.material_index] if p.material_index < len(mat_names) else ""
                for i in range(1, len(pv) - 1):
                    tris.append((pv[0], pv[i], pv[i + 1]))
                    tri_mats.append(mname)
            snaps.append({
                "name": obj.name,
                "w7_bone": str(obj.get("w7_bone", "SKIN")),
                "role": role,
                "pal_set": pal_set,
                "verts": verts,
                "tris": tris,
                "tri_mats": tri_mats,
            })
    return snaps


def export_rig_glb(arm, man_near, man_far, out_glb):
    """Export w7_rig + man_near + man_far as Draco-compressed skinned GLB."""
    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (arm, man_near, man_far):
        o.hide_viewport = False
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm

    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_materials="EXPORT",
        export_vertex_color="MATERIAL",
        export_all_vertex_colors=True,
        export_animations=False,
        export_skins=True,
        export_all_influences=False,
        export_influence_nb=MAX_WEIGHTS,
        export_def_bones=False,
        export_morph=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_color_quantization=10,
    )
    kb = os.path.getsize(out_glb) / 1024.0
    print(f"Exported skinned rig {out_glb} ({kb:.1f} KB, budget <= {MAX_GLB_KB:.0f} KB)")
    if kb > MAX_GLB_KB:
        raise SystemExit(f"GLB size exceeded budget: {kb:.1f} KB > {MAX_GLB_KB:.0f} KB")
    return kb


def _classify_reimported_triangles(man_near, part_snapshots):
    """Assign each triangle of re-imported man_near (rest pose) to its source part via palette + bone + BVH."""
    part_bvhs = []
    for snap in part_snapshots:
        bvh = BVHTree.FromPolygons([Vector(v) for v in snap["verts"]], snap["tris"])
        part_bvhs.append((snap["name"], snap["w7_bone"], snap["role"], snap["pal_set"], bvh, snap["tri_mats"]))

    me = man_near.data
    mat = man_near.matrix_world
    verts_w = [mat @ v.co for v in me.vertices]
    uv_mat = me.uv_layers[1] if len(me.uv_layers) > 1 else None
    vg_names = [vg.name for vg in man_near.vertex_groups]

    # Precompute single-bone name per vertex if 100% rigid-weighted (else None).
    vert_rigid_bone = []
    for v in me.vertices:
        nz = [(vg_names[g.group], g.weight) for g in v.groups if g.weight > 1e-4]
        if len(nz) == 1 and nz[0][1] > 0.99:
            vert_rigid_bone.append(nz[0][0])
        else:
            vert_rigid_bone.append(None)

    part_tris = {snap["name"]: [] for snap in part_snapshots}
    part_tris_nostrap = {snap["name"]: [] for snap in part_snapshots}

    for poly in me.polygons:
        pv = tuple(poly.vertices)
        li0 = poly.loop_indices[0]
        pal_idx = round(uv_mat.data[li0].uv.x * 16.0 - 0.5) if uv_mat is not None else None
        for i in range(1, len(pv) - 1):
            tri = (pv[0], pv[i], pv[i + 1])
            centroid = (verts_w[tri[0]] + verts_w[tri[1]] + verts_w[tri[2]]) / 3.0
            b0 = vert_rigid_bone[tri[0]]
            tri_rigid = b0 if (b0 is not None and b0 == vert_rigid_bone[tri[1]] == vert_rigid_bone[tri[2]]) else None

            best_name = None
            best_dist = float("inf")
            best_mat = ""
            # First pass: match palette index and rigid-bone compatibility.
            for pname, w7_bone, role, pal_set, bvh, tri_mats in part_bvhs:
                if pal_idx is not None and pal_idx not in pal_set:
                    continue
                if role == "rigid" and tri_rigid != w7_bone:
                    continue
                loc, _, idx, dist = bvh.find_nearest(centroid)
                if loc is not None and dist < best_dist:
                    best_dist = dist
                    best_name = pname
                    best_mat = tri_mats[idx] if idx < len(tri_mats) else ""
            # Fallback if no filtered match found.
            if best_name is None:
                for pname, _, _, _, bvh, tri_mats in part_bvhs:
                    loc, _, idx, dist = bvh.find_nearest(centroid)
                    if loc is not None and dist < best_dist:
                        best_dist = dist
                        best_name = pname
                        best_mat = tri_mats[idx] if idx < len(tri_mats) else ""
            if best_name is not None:
                part_tris[best_name].append(tri)
                if best_mat not in STRAP_ONLY_MATS.get(best_name, ()):
                    part_tris_nostrap[best_name].append(tri)

    return part_tris, part_tris_nostrap


def _eval_deformed_verts_normals(obj, depsgraph):
    ev = obj.evaluated_get(depsgraph)
    me = ev.to_mesh()
    mat = ev.matrix_world
    nmat = mat.to_3x3().inverted_safe().transposed()
    verts = [mat @ v.co for v in me.vertices]
    normals = [(nmat @ v.normal).normalized() for v in me.vertices]
    ev.to_mesh_clear()
    return verts, normals


def _check_deformed_pose(pose_name, man_near, part_snapshots, part_tris, part_tris_nostrap):
    """Run overlap and gap checks on the deformed re-imported man_near mesh in one pose."""
    deps = bpy.context.evaluated_depsgraph_get()
    verts, normals = _eval_deformed_verts_normals(man_near, deps)

    body_names = [s["name"] for s in part_snapshots if s["role"] == "body"]
    rigid_snaps = [s for s in part_snapshots if s["role"] == "rigid"]

    bvhs = {}
    bvhs_nostrap = {}
    for s in part_snapshots:
        if s["role"] == "other":
            continue
        pname = s["name"]
        tris = part_tris.get(pname, [])
        tris_ns = part_tris_nostrap.get(pname, [])
        bvhs[pname] = BVHTree.FromPolygons(verts, tris) if tris else None
        bvhs_nostrap[pname] = BVHTree.FromPolygons(verts, tris_ns) if tris_ns else None

    # 1. Overlap check (same rules as assemble.py)
    hits = []
    strap_touches = 0
    for i in range(len(rigid_snaps)):
        for j in range(i + 1, len(rigid_snaps)):
            a, b = rigid_snaps[i]["name"], rigid_snaps[j]["name"]
            if a.startswith("helmet_") and b.startswith("helmet_"):
                continue
            if bvhs[a] and bvhs[b]:
                ov = bvhs[a].overlap(bvhs[b])
                if ov:
                    hits.append((a, b, len(ov)))

    for bname in body_names:
        if not bvhs[bname]:
            continue
        for rs in rigid_snaps:
            rname = rs["name"]
            if bvhs_nostrap[rname]:
                ov = bvhs[bname].overlap(bvhs_nostrap[rname])
                if ov:
                    hits.append((bname, rname, len(ov)))
                    continue
            if rname in STRAP_ONLY_MATS and bvhs[rname]:
                if bvhs[bname].overlap(bvhs[rname]):
                    strap_touches += 1

    # 2. Gap check (target <= 2.0 cm)
    b_tris_all = []
    for bname in body_names:
        b_tris_all.extend(part_tris.get(bname, []))
    body_bvh = BVHTree.FromPolygons(verts, b_tris_all)

    shell_tris = part_tris.get("helmet_shell", [])
    shell_bvh = BVHTree.FromPolygons(verts, b_tris_all + shell_tris) if shell_tris else body_bvh

    bad_gaps = []
    max_gap_cm = 0.0
    gap_details = []
    for rs in rigid_snaps:
        rname = rs["name"]
        tris = part_tris.get(rname, [])
        if not tris:
            continue
        v_idx = sorted({vi for t in tris for vi in t})
        # Deduplicate seam-split vertices at the same 3D coordinate so percentile sampling
        # matches the unsplit mesh vertex distribution of assemble.py.
        seen_co = set()
        r_verts = []
        r_norms = []
        for i in v_idx:
            key = (round(verts[i].x, 4), round(verts[i].y, 4), round(verts[i].z, 4))
            if key in seen_co:
                continue
            seen_co.add(key)
            r_verts.append(verts[i])
            r_norms.append(normals[i])
        ref_bvh = shell_bvh if rname in ("helmet_net", "helmet_packet", "helmet_straps") else body_bvh

        c = Vector((
            0.5 * (min(v.x for v in r_verts) + max(v.x for v in r_verts)),
            0.5 * (min(v.y for v in r_verts) + max(v.y for v in r_verts)),
            0.5 * (min(v.z for v in r_verts) + max(v.z for v in r_verts)),
        ))
        loc_c, _, _, _ = ref_bvh.find_nearest(c)
        d_in = (loc_c - c).normalized() if (loc_c is not None and (loc_c - c).length > 1e-5) else None

        inner_pts = []
        all_dists = []
        for v, n in zip(r_verts, r_norms):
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
        d_contact = inner_dists[len(inner_dists) // 10] * 100.0 if inner_dists else 0.0
        if rname == "chute_main" and inner_pts:
            top_d = sorted(d for z, d in inner_pts if z >= c.z)
            bot_d = sorted(d for z, d in inner_pts if z < c.z)
            t_cm = (top_d[len(top_d) // 10] if top_d else 0.0) * 100.0
            b_cm = (bot_d[len(bot_d) // 10] if bot_d else 0.0) * 100.0
            d_contact = max(t_cm, b_cm)
        max_gap_cm = max(max_gap_cm, d_contact)
        ok = d_contact <= 2.0
        if not ok:
            bad_gaps.append((rname, d_contact))
        gap_details.append((rname, rs["w7_bone"], d_contact, ok))

    ov_status = "PASS (0 overlaps)" if not hits else f"OVERLAPS ({len(hits)} pairs)"
    gap_status = f"PASS (max={max_gap_cm:.2f}cm <= 2.0cm)" if not bad_gaps else f"FAIL ({len(bad_gaps)} > 2.0cm, max={max_gap_cm:.2f}cm)"
    print(f"  [{pose_name:15s}] OVERLAP: {ov_status}" + (f" [{strap_touches} strap touches ok]" if strap_touches else ""))
    for a, b, n in sorted(hits, key=lambda x: -x[2]):
        print(f"      overlap: {a:18s} <-> {b:18s} : {n:4d} tri pairs")
    print(f"  [{pose_name:15s}] GAP:     {gap_status}")
    for rname, bname, d_cm, ok in gap_details:
        if not ok:
            print(f"      GAP! {rname:16s} ({bname:8s}) contact={d_cm:5.2f}cm")

    return hits, bad_gaps, max_gap_cm


def verify_and_render_reimported_glb(glb_path, part_snapshots, review_dir, setup_studio_fn, render_view_fn, do_render=True):
    """Re-import exported GLB into a fresh scene, verify contract + poses, and render review JPGs."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    man_near = bpy.data.objects.get("man_near")
    man_far = bpy.data.objects.get("man_far")
    if arm is None or man_near is None or man_far is None:
        raise SystemExit(
            f"Re-import failed: arm={arm}, man_near={man_near}, man_far={man_far}"
        )

    # Contract checks on re-imported GLB.
    near_tris = _count_tris(man_near.data)
    far_tris = _count_tris(man_far.data)
    near_max_w = max((sum(1 for g in v.groups if g.weight > 1e-6) for v in man_near.data.vertices), default=0)
    far_max_w = max((sum(1 for g in v.groups if g.weight > 1e-6) for v in man_far.data.vertices), default=0)
    uv_names_near = [u.name for u in man_near.data.uv_layers]
    col_names_near = [c.name for c in man_near.data.color_attributes]
    mat_names_near = [m.name for m in man_near.data.materials]
    mat_names_far = [m.name for m in man_far.data.materials]
    sole_z = min((man_near.matrix_world @ v.co).z for v in man_near.data.vertices)

    print(f"\n--- Re-imported GLB contract check: {os.path.basename(glb_path)} ---")
    print(f"  Armature:  {arm.name} ({len(arm.data.bones)} bones), soles Z={sole_z:+.4f} m")
    print(f"  man_near:  tris={near_tris} (<= {NEAR_TRI_BUDGET}), max_weights={near_max_w} (<= {MAX_WEIGHTS}), mats={mat_names_near}")
    print(f"  man_far:   tris={far_tris} ({FAR_TRI_MIN}-{FAR_TRI_MAX}), max_weights={far_max_w} (<= {MAX_WEIGHTS}), mats={mat_names_far}")
    print(f"  Attrs:     UVs={uv_names_near}, colors={col_names_near}")

    assert arm.name == "w7_rig", f"Expected armature 'w7_rig', got {arm.name!r}"
    assert near_tris <= NEAR_TRI_BUDGET, f"man_near tris {near_tris} > {NEAR_TRI_BUDGET}"
    assert FAR_TRI_MIN <= far_tris <= FAR_TRI_MAX, f"man_far tris {far_tris} outside {FAR_TRI_MIN}-{FAR_TRI_MAX}"
    assert near_max_w <= MAX_WEIGHTS and far_max_w <= MAX_WEIGHTS, "Exceeded 4 weights per vertex"
    assert len(mat_names_near) == 1 and mat_names_near[0].startswith("w7_man"), f"Bad near mats: {mat_names_near}"
    assert len(mat_names_far) == 1 and mat_names_far[0].startswith("w7_man"), f"Bad far mats: {mat_names_far}"
    assert len(uv_names_near) >= 2, f"Expected 2 UV maps (UVMap + w7_mat), got {uv_names_near}"
    assert len(col_names_near) >= 1, f"Expected COLOR_0 vertex color, got {col_names_near}"

    # Ensure man_near/man_far material renders vertex colors cleanly in studio renders.
    for m in bpy.data.materials:
        if m.name.startswith("w7_man") and m.use_nodes:
            nt = m.node_tree
            bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf and not bsdf.inputs["Base Color"].is_linked and col_names_near:
                vcol = nt.nodes.new("ShaderNodeVertexColor")
                vcol.layer_name = col_names_near[0]
                nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    # Classify re-imported man_near triangles in rest pose before posing.
    part_tris, part_tris_nostrap = _classify_reimported_triangles(man_near, part_snapshots)

    cam = setup_studio_fn() if do_render else None
    man_far.hide_render = True
    man_far.hide_viewport = True

    print(f"\n--- Re-imported deformed mesh checks ({os.path.basename(glb_path)}) ---")
    for pose_name in VERIFY_POSES:
        w7_poses.apply_pose(arm, pose_name, weight=1.0)
        bpy.context.view_layer.update()
        _check_deformed_pose(pose_name, man_near, part_snapshots, part_tris, part_tris_nostrap)

        if do_render:
            if pose_name == "seated_a":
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

                render_view_fn(cam, (2.25, -0.35, seat_z + 0.30), (0.0, -0.10, seat_z + 0.20), os.path.join(review_dir, "seated-side.jpg"))
                render_view_fn(cam, (1.55, -2.05, seat_z + 0.45), (0.0, -0.10, seat_z + 0.22), os.path.join(review_dir, "seated-front34.jpg"))
                bpy.data.objects.remove(seat_obj, do_unlink=True)
                bpy.data.materials.remove(seat_mat)
            elif pose_name == "standing_hooked":
                render_view_fn(cam, (1.60, -2.85, 0.62), (0.0, 0.0, 0.44), os.path.join(review_dir, "standing-hooked-front34.jpg"))
            elif pose_name == "shuffle_l":
                render_view_fn(cam, (3.05, -0.10, 0.56), (0.0, 0.0, 0.44), os.path.join(review_dir, "shuffle-side.jpg"))

    # Render near-vs-far.jpg: both versions side by side, standing, same light.
    if do_render:
        w7_poses.apply_pose(arm, "standing_hooked", weight=1.0)
        bpy.context.view_layer.update()

        # Duplicate armature for man_far so both stand side-by-side in the same pose.
        arm_far = arm.copy()
        arm_far.data = arm.data.copy()
        bpy.context.scene.collection.objects.link(arm_far)
        w7_poses.apply_pose(arm_far, "standing_hooked", weight=1.0)

        man_far.hide_render = False
        man_far.hide_viewport = False
        man_far.parent = arm_far
        for mod in man_far.modifiers:
            if mod.type == "ARMATURE":
                mod.object = arm_far

        arm.location = (-0.48, 0.0, 0.0)
        arm_far.location = (0.48, 0.0, 0.0)
        bpy.context.view_layer.update()

        render_view_fn(cam, (0.0, -5.60, 0.58), (0.0, 0.0, 0.44), os.path.join(review_dir, "near-vs-far.jpg"), lens=72)

    return near_tris, far_tris, near_max_w, far_max_w


def build_and_export_rig(
    arm,
    ref_body,
    part_objs,
    skin_objs,
    rigid_objs,
    slim_table,
    palette_dict,
    hex_to_rgba_fn,
    out_glb,
    review_dir,
    setup_studio_fn,
    render_view_fn,
    do_render=True,
):
    """Full skinned rig pipeline: SLIM into rest -> seat origin -> bake mat/UV -> near & far -> export -> verify."""
    # Remove unused base reference body now that weights are transferred.
    bpy.data.objects.remove(ref_body, do_unlink=True)

    # 1. Apply SLIM (width & depth only) into rest pose and deform meshes to match.
    apply_slim_to_rest(arm, skin_objs, rigid_objs, slim_table)

    # 2. Shift origin to seat-top centre (soles at Z = -0.48 m).
    shift_origin_to_seat(arm, part_objs)

    # Snapshot pre-merge slimmed rest-pose geometry for ALL parts for re-import verification.
    body_objs = [o for o in skin_objs if o.name in ("BodySkin", "M1942_JumpSuit", "Corcoran_Boots")]
    other_objs = [o for o in skin_objs if o not in body_objs]
    part_snapshots = snapshot_part_geometry(body_objs, rigid_objs, other_objs)

    # 3. Bake COLOR_0 (linear palette + face camo) and second UV map w7_mat, assign single material w7_man.
    bake_vertex_color_and_mat_uv(part_objs, palette_dict, hex_to_rgba_fn)

    # 4. Build man_near (<= 12k tris) and man_far (3.5k-4.5k tris) bound to w7_rig.
    man_near, near_tris, near_max_w = _decimate_and_join(arm, part_objs, "man_near", NEAR_DECIMATE)
    man_far, far_tris, far_max_w = _decimate_and_join(arm, part_objs, "man_far", FAR_DECIMATE)
    print(
        f"Built skinned meshes: man_near={near_tris} tris (max_w={near_max_w}), "
        f"man_far={far_tris} tris (max_w={far_max_w})"
    )

    # Remove source per-part meshes before exporting.
    for obj in list(part_objs):
        bpy.data.objects.remove(obj, do_unlink=True)

    # 5. Export GLB with Draco compression.
    kb = export_rig_glb(arm, man_near, man_far, out_glb)

    # 6. Re-import GLB into fresh scene, prove skin works in poses, and render review JPGs.
    verify_and_render_reimported_glb(
        out_glb,
        part_snapshots,
        review_dir,
        setup_studio_fn,
        render_view_fn,
        do_render=do_render,
    )
    return kb, near_tris, far_tris

"""Build the WWII US Army T-5 main parachute, reserve pack, and harness as GLB parts.

Follows tools/blender/README.md (tier 4 men pipeline contract).
Everything is modelled around the Quaternius base body in its rest pose as imported,
sized for a man wearing the M1942 jump suit (2-4 cm bulk over the bare body).

Usage (one command, headless):
  blender --background --python tools/blender/chutes.py -- [--src <base_model>] [--out <parts_dir>] [--review <review_dir>]

On headless Linux without a display, prefix with `xvfb-run -a`.
"""

import argparse
import glob
import math
import os
import sys
import time
import bpy
import bmesh
import mathutils
from mathutils.bvhtree import BVHTree


# Palette from tools/blender/README.md (sRGB hex, roughness, metallic).
PALETTE = {
    "w7_canvas": ("#4f5236", 0.92, 0.0),
    "w7_webbing": ("#6b6646", 0.90, 0.0),
    "w7_metal": ("#2e302c", 0.45, 0.8),
    "w7_suit": ("#7d7457", 0.90, 0.0),
    "w7_skin": ("#b98a6e", 0.60, 0.0),
    "w7_leather": ("#4a2f1d", 0.70, 0.0),
}


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_str):
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, 1.0)


def make_material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    hex_col, rough, metal = PALETTE[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_col)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return mat


def find_default_source(repo_root):
    """Locate the Quaternius Male FullBody base model (prefer regular over Superhero)."""
    search_roots = [
        os.path.join(repo_root, "tools", "blender", "sources", "quaternius"),
        os.path.expanduser("~/w7-sources"),
    ]
    candidates = []
    for root in search_roots:
        if not os.path.isdir(root):
            continue
        for ext in ("*.gltf", "*.glb", "*.fbx"):
            for p in glob.glob(os.path.join(root, "**", ext), recursive=True):
                base = os.path.basename(p).lower()
                if "male" in base and "female" not in base and "fullbody" in base:
                    candidates.append(p)
    if not candidates:
        raise SystemExit(
            "Could not find Quaternius *Male_FullBody* model. Pass --src <path>."
        )

    def sort_key(p):
        b = os.path.basename(p).lower()
        is_super = 1 if "superhero" in b else 0
        is_gltf = 0 if b.endswith((".gltf", ".glb")) else 1
        return (is_super, is_gltf, p)

    candidates.sort(key=sort_key)
    return candidates[0]


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1 :] if "--" in argv else []
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    p = argparse.ArgumentParser(description="Build T-5 chutes and harness GLBs.")
    p.add_argument("--src", default=None, help="Path to Quaternius Male FullBody model.")
    p.add_argument(
        "--out",
        default=os.path.join(repo_root, "assets", "men", "parts"),
        help="Output folder for GLB parts.",
    )
    p.add_argument(
        "--review",
        default=os.path.join(repo_root, "review", "NEON-023"),
        help="Output folder for preview JPG renders.",
    )
    p.add_argument("--no-render", action="store_true", help="Skip preview renders.")
    ns = p.parse_args(args)
    src = os.path.abspath(ns.src) if ns.src else find_default_source(repo_root)
    return src, os.path.abspath(ns.out), os.path.abspath(ns.review), ns.no_render


def import_base_body(src_path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    low = src_path.lower()
    if low.endswith((".gltf", ".glb")):
        bpy.ops.import_scene.gltf(filepath=src_path)
    elif low.endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=src_path)
    else:
        raise SystemExit(f"Unsupported base model format: {src_path}")

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise SystemExit("No armature found in imported base model.")

    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    for o in list(bpy.data.objects):
        if o is not arm and o not in mesh_objs:
            bpy.data.objects.remove(o, do_unlink=True)

    body = max(mesh_objs, key=lambda o: len(o.data.vertices))
    return arm, body, mesh_objs


def build_body_bvh(body):
    deps = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(deps)
    me = ev.to_mesh()
    verts = [body.matrix_world @ v.co for v in me.vertices]
    tris = []
    for poly in me.polygons:
        pv = tuple(poly.vertices)
        for i in range(1, len(pv) - 1):
            tris.append((pv[0], pv[i], pv[i + 1]))
    ev.to_mesh_clear()
    bvh = BVHTree.FromPolygons(verts, tris)
    return bvh, verts


def measure_body(arm, verts):
    """Extract key torso/thigh landmarks so parts adapt to regular or superhero body."""
    def slice_y(z0, x_max=0.14, dz=0.025):
        pts = [p for p in verts if abs(p.z - z0) < dz and abs(p.x) < x_max]
        if not pts:
            return (-0.11, 0.14)
        return (min(p.y for p in pts), max(p.y for p in pts))

    def slice_x(z0, dz=0.025):
        pts = [p for p in verts if abs(p.z - z0) < dz and abs(p.x) < 0.28]
        if not pts:
            return 0.16
        return max(abs(p.x) for p in pts)

    pelvis_z = (arm.matrix_world @ arm.data.bones["pelvis"].head_local).z
    spine1_z = (arm.matrix_world @ arm.data.bones["spine_01"].head_local).z
    spine2_z = (arm.matrix_world @ arm.data.bones["spine_02"].head_local).z
    spine3_z = (arm.matrix_world @ arm.data.bones["spine_03"].head_local).z
    neck_z = (arm.matrix_world @ arm.data.bones["neck_01"].head_local).z
    thigh_l = arm.matrix_world @ arm.data.bones["thigh_l"].head_local

    # Shoulder top Z at x = 0.095..0.155
    sh_pts = [p for p in verts if 0.095 < p.x < 0.155 and neck_z - 0.12 < p.z < neck_z + 0.04]
    shoulder_z = max(p.z for p in sh_pts) if sh_pts else neck_z - 0.02

    chest_front, chest_back = slice_y(spine3_z + 0.06, x_max=0.13)
    upper_back = max(slice_y(spine3_z + 0.08, x_max=0.18)[1], slice_y(spine3_z, x_max=0.18)[1])
    belly_front = min(slice_y(spine1_z + 0.04, x_max=0.12)[0], slice_y(spine2_z, x_max=0.12)[0])
    waist_w = slice_x(spine1_z + 0.02)

    return {
        "pelvis_z": pelvis_z,
        "spine1_z": spine1_z,
        "spine2_z": spine2_z,
        "spine3_z": spine3_z,
        "neck_z": neck_z,
        "shoulder_z": shoulder_z,
        "thigh_x": abs(thigh_l.x),
        "thigh_y": thigh_l.y,
        "thigh_z": thigh_l.z,
        "chest_front": chest_front,
        "chest_back": chest_back,
        "upper_back": upper_back,
        "belly_front": belly_front,
        "waist_w": waist_w,
    }


def add_box(bm, center, size, rot_euler=(0.0, 0.0, 0.0), mat_idx=0):
    """Add an oriented box into bmesh bm."""
    sx, sy, sz = size
    mat = (
        mathutils.Matrix.Translation(center)
        @ mathutils.Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        @ mathutils.Matrix.Diagonal((sx, sy, sz, 1.0))
    )
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = res["verts"]
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
            f.smooth = False
    return verts


def add_rounded_pillow(bm, center, size, segs=(8, 4, 10), bulge=0.18, concave_front=0.0,
                       taper_top=0.0, taper_bot=0.0, mat_idx=0, p=3.2, blend=0.65):
    """Create a smooth rounded-corner canvas pack (pillow/tray) by deforming a subdivided box."""
    cx, cy, cz = center
    hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    nx, ny, nz = segs
    grid = {}

    def get_v(ix, iy, iz):
        key = (ix, iy, iz)
        if key not in grid:
            u = (ix / nx) * 2.0 - 1.0
            v = (iy / ny) * 2.0 - 1.0
            w = (iz / nz) * 2.0 - 1.0
            norm = (abs(u) ** p + abs(v) ** p + abs(w) ** p) ** (1.0 / p)
            if norm > 1e-6:
                su = u * (1.0 - blend) + (u / norm) * blend
                sv = v * (1.0 - blend) + (v / norm) * blend
                sw = w * (1.0 - blend) + (w / norm) * blend
            else:
                su, sv, sw = u, v, w

            mid_z = 1.0 - 0.55 * (sw * sw)
            mid_x = 1.0 - 0.45 * (su * su)
            x = su * hx * (1.0 + bulge * 0.35 * mid_z)
            if sw > 0.0:
                x *= 1.0 - taper_top * (sw ** 1.6)
            else:
                x *= 1.0 - taper_bot * ((-sw) ** 1.6)

            y = sv * hy * (1.0 + bulge * mid_x * mid_z)
            if sv < 0.0 and concave_front > 0.0:
                y += concave_front * (-sv) * (1.0 - su * su) * (1.0 - 0.5 * sw * sw)

            z = sw * hz * (1.0 + bulge * 0.18 * mid_x)
            grid[key] = bm.verts.new((cx + x, cy + y, cz + z))
        return grid[key]

    def add_quad(v0, v1, v2, v3):
        f = bm.faces.new((v0, v1, v2, v3))
        f.material_index = mat_idx
        f.smooth = True

    for ix in range(nx):
        for iz in range(nz):
            add_quad(get_v(ix, 0, iz), get_v(ix + 1, 0, iz), get_v(ix + 1, 0, iz + 1), get_v(ix, 0, iz + 1))
            add_quad(get_v(ix + 1, ny, iz), get_v(ix, ny, iz), get_v(ix, ny, iz + 1), get_v(ix + 1, ny, iz + 1))
    for iy in range(ny):
        for iz in range(nz):
            add_quad(get_v(0, iy + 1, iz), get_v(0, iy, iz), get_v(0, iy, iz + 1), get_v(0, iy + 1, iz + 1))
            add_quad(get_v(nx, iy, iz), get_v(nx, iy + 1, iz), get_v(nx, iy + 1, iz + 1), get_v(nx, iy, iz + 1))
    for ix in range(nx):
        for iy in range(ny):
            add_quad(get_v(ix, iy + 1, 0), get_v(ix + 1, iy + 1, 0), get_v(ix + 1, iy, 0), get_v(ix, iy, 0))
            add_quad(get_v(ix, iy, nz), get_v(ix + 1, iy, nz), get_v(ix + 1, iy + 1, nz), get_v(ix, iy + 1, nz))


def add_strap_strip(bm, points, normals, width=0.045, thickness=0.004, closed=False, mat_idx=1):
    """Sweep a solid flat strap along a 3D polyline with outward normals."""
    n = len(points)
    if n < 2:
        return
    hw = width * 0.5
    ht = thickness * 0.5
    rings = []

    for i in range(n):
        p = mathutils.Vector(points[i])
        if closed:
            p_prev = mathutils.Vector(points[(i - 1) % n])
            p_next = mathutils.Vector(points[(i + 1) % n])
            tang = p_next - p_prev
        elif i == 0:
            tang = mathutils.Vector(points[1]) - p
        elif i == n - 1:
            tang = p - mathutils.Vector(points[n - 2])
        else:
            tang = mathutils.Vector(points[i + 1]) - mathutils.Vector(points[i - 1])
        if tang.length < 1e-6:
            tang = mathutils.Vector((0, 0, 1))
        else:
            tang.normalize()

        nrm = mathutils.Vector(normals[i])
        nrm = nrm - tang * nrm.dot(tang)
        if nrm.length < 1e-6:
            nrm = mathutils.Vector((0, -1, 0))
            nrm = nrm - tang * nrm.dot(tang)
        nrm.normalize()

        side = tang.cross(nrm)
        if side.length < 1e-6:
            side = mathutils.Vector((1, 0, 0))
        else:
            side.normalize()

        v0 = bm.verts.new(p + side * hw + nrm * ht)
        v1 = bm.verts.new(p - side * hw + nrm * ht)
        v2 = bm.verts.new(p - side * hw - nrm * ht)
        v3 = bm.verts.new(p + side * hw - nrm * ht)
        rings.append((v0, v1, v2, v3))

    count = n if closed else n - 1
    for i in range(count):
        r0 = rings[i]
        r1 = rings[(i + 1) % n]
        for k in range(4):
            kn = (k + 1) % 4
            f = bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            f.material_index = mat_idx
            f.smooth = False

    if not closed:
        f_start = bm.faces.new((rings[0][3], rings[0][2], rings[0][1], rings[0][0]))
        f_start.material_index = mat_idx
        f_end = bm.faces.new((rings[-1][0], rings[-1][1], rings[-1][2], rings[-1][3]))
        f_end.material_index = mat_idx


def add_d_ring(bm, center, normal_dir, up_dir, radius=0.022, tube=0.0045, mat_idx=2):
    """Add a compact low-poly metal D-ring oriented in the plane of (up_dir, side)."""
    c = mathutils.Vector(center)
    nrm = mathutils.Vector(normal_dir).normalized()
    up = (mathutils.Vector(up_dir) - nrm * mathutils.Vector(up_dir).dot(nrm)).normalized()
    side = up.cross(nrm).normalized()

    pts = [
        c - side * radius - up * (radius * 0.35),
        c + side * radius - up * (radius * 0.35),
        c + side * (radius * 0.92) + up * (radius * 0.30),
        c + side * (radius * 0.45) + up * (radius * 0.88),
        c - side * (radius * 0.45) + up * (radius * 0.88),
        c - side * (radius * 0.92) + up * (radius * 0.30),
    ]
    add_strap_strip(bm, pts, [nrm] * len(pts), width=tube, thickness=tube, closed=True, mat_idx=mat_idx)


def add_buckle(bm, center, normal_dir, up_dir, width=0.056, height=0.036, thick=0.009, mat_idx=2):
    """Add a metal harness friction buckle / quick-release frame."""
    c = mathutils.Vector(center)
    nrm = mathutils.Vector(normal_dir).normalized()
    up = (mathutils.Vector(up_dir) - nrm * mathutils.Vector(up_dir).dot(nrm)).normalized()
    side = up.cross(nrm).normalized()

    rot = mathutils.Matrix((side, nrm, up)).transposed().to_euler("XYZ")
    bar = 0.0075
    for sgn in (-1, 1):
        add_box(bm, c + up * (sgn * (height * 0.5 - bar * 0.5)), (width, thick, bar), rot, mat_idx=mat_idx)
        add_box(bm, c + side * (sgn * (width * 0.5 - bar * 0.5)), (bar, thick, height - bar * 2.0), rot, mat_idx=mat_idx)
    add_box(bm, c + nrm * (thick * 0.15), (width - bar * 2.0, thick * 0.65, bar * 0.7), rot, mat_idx=mat_idx)


def add_snap_hook(bm, center, along_dir, out_dir, length=0.125, width=0.038, thick=0.011, mat_idx=2):
    """Add the steel 43A9502 static-line snap hook (elongated U-hook with keeper gate)."""
    c = mathutils.Vector(center)
    u = mathutils.Vector(along_dir).normalized()
    n = (mathutils.Vector(out_dir) - u * mathutils.Vector(out_dir).dot(u)).normalized()
    s = u.cross(n).normalized()
    rot = mathutils.Matrix((s, n, u)).transposed().to_euler("XYZ")

    bar = 0.0085
    hl = length * 0.5
    hw = width * 0.5
    add_box(bm, c - u * (hl - bar * 0.5), (width, thick, bar), rot, mat_idx=mat_idx)
    add_box(bm, c + s * (hw - bar * 0.5), (bar, thick, length), rot, mat_idx=mat_idx)
    add_box(bm, c + u * (hl - bar * 0.5), (width, thick, bar), rot, mat_idx=mat_idx)
    add_box(bm, c - s * (hw - bar * 0.5) + u * (hl * 0.52), (bar, thick, hl * 0.75), rot, mat_idx=mat_idx)
    add_box(bm, c - s * (hw - bar * 0.55) - u * (hl * 0.22), (bar * 0.75, thick * 0.7, hl * 0.85), rot, mat_idx=mat_idx)


def finalize_mesh(name, bm, mats, bone_prop):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj["w7_bone"] = bone_prop
    return obj


def build_chute_main(metrics, mats):
    """Build T-5 main parachute pack (~38 cm W x 50 cm H x <= 14 cm D) on the back."""
    bm = bmesh.new()
    pack_w = 0.38
    pack_h = 0.50
    pack_d = 0.080
    suit_gap = 0.027
    front_y = metrics["upper_back"] + suit_gap
    center_y = front_y + pack_d * 0.5
    top_z = min(metrics["shoulder_z"] + 0.010, metrics["neck_z"] + 0.005)
    center_z = top_z - pack_h * 0.5

    # 1. Main canvas pack body (flatter, squarer tray with firm corners).
    add_rounded_pillow(
        bm,
        center=(0.0, center_y, center_z),
        size=(pack_w, pack_d, pack_h),
        segs=(8, 4, 10),
        bulge=0.03,
        concave_front=0.006,
        taper_top=0.05,
        taper_bot=0.04,
        mat_idx=0,
        p=6.0,
        blend=0.22,
    )

    back_y = center_y + pack_d * 0.50

    # 2. Overlapping T-5 pack flaps on rear face (top riser-cover flap + rear breakaway cover).
    add_rounded_pillow(
        bm,
        center=(0.0, back_y - 0.006, top_z - 0.068),
        size=(pack_w * 0.78, 0.014, 0.105),
        segs=(5, 2, 3),
        bulge=0.03,
        mat_idx=0,
        p=5.0,
        blend=0.25,
    )
    add_rounded_pillow(
        bm,
        center=(0.0, back_y - 0.001, center_z - 0.012),
        size=(pack_w * 0.70, 0.008, pack_h * 0.72),
        segs=(4, 2, 5),
        bulge=0.02,
        mat_idx=0,
        p=5.0,
        blend=0.25,
    )

    # 3. Closing ties / horizontal pack-opening elastics across rear face (w7_webbing).
    for z_frac in (-0.30, -0.06, 0.18, 0.35):
        z_tie = center_z + z_frac * pack_h
        pts = [
            (-pack_w * 0.43, center_y + pack_d * 0.28, z_tie),
            (-pack_w * 0.34, back_y + 0.001, z_tie),
            (0.0, back_y + 0.005, z_tie),
            (pack_w * 0.34, back_y + 0.001, z_tie),
            (pack_w * 0.43, center_y + pack_d * 0.28, z_tie),
        ]
        nrms = [(-0.8, 0.6, 0), (-0.3, 0.95, 0), (0, 1, 0), (0.3, 0.95, 0), (0.8, 0.6, 0)]
        add_strap_strip(bm, pts, nrms, width=0.017, thickness=0.004, mat_idx=1)

    # 4. Stowed static line in smooth S-bend loops across the rear flap (w7_webbing).
    sl_y = back_y + 0.007
    sl_pts = []
    sl_nrms = []
    loop_zs = [
        center_z - 0.155,
        center_z - 0.090,
        center_z - 0.025,
        center_z + 0.040,
        center_z + 0.105,
    ]
    w_loop = 0.098
    for idx, lz in enumerate(loop_zs):
        d = 1 if idx % 2 == 0 else -1
        sl_pts.append((-d * w_loop, sl_y - 0.001, lz))
        sl_pts.append((0.0, sl_y + 0.002, lz))
        sl_pts.append((d * w_loop, sl_y - 0.001, lz))
        sl_nrms.extend([(0, 1, 0), (0, 1, 0), (0, 1, 0)])
        if idx < len(loop_zs) - 1:
            z_next = loop_zs[idx + 1]
            z_mid = 0.5 * (lz + z_next)
            r_bend = 0.5 * (z_next - lz)
            # 3-point rounded U-turn
            for a_deg in (-50, 0, 50):
                ar = math.radians(a_deg)
                bx = d * (w_loop + math.cos(ar) * 0.024)
                bz = z_mid + math.sin(ar) * r_bend
                sl_pts.append((bx, sl_y - 0.002, bz))
                sl_nrms.append((d * 0.25, 0.97, 0))

    # Lead diagonally across upper flap to stowed snap hook tucked flat against upper-left flap.
    hook_pos = mathutils.Vector((0.045, sl_y + 0.004, center_z + 0.180))
    sl_pts.append((0.095, sl_y + 0.001, center_z + 0.155))
    sl_nrms.append((0, 1, 0))
    add_strap_strip(bm, sl_pts, sl_nrms, width=0.024, thickness=0.004, mat_idx=1)

    # 5. Steel 43A9502 snap hook stowed neatly across the upper pack face (w7_metal).
    add_snap_hook(
        bm,
        center=hook_pos,
        along_dir=(-0.92, -0.05, 0.38),
        out_dir=(0.05, 1.0, 0.15),
        length=0.125,
        width=0.038,
        thick=0.008,
        mat_idx=2,
    )

    return finalize_mesh("chute_main", bm, mats, "spine_02")


def build_chute_reserve(metrics, mats):
    """Build T-5 chest/belly reserve (~36 x 22 x 14 cm) with right-side metal ripcord handle."""
    bm = bmesh.new()
    res_w = 0.36
    res_h = 0.215
    res_d = 0.136
    # Sit snugly in front of M1942 jacket chest pockets + harness.
    back_y = metrics["belly_front"] - 0.109
    center_y = back_y - res_d * 0.5
    # Center Z at ~1.275 so bottom (~1.168) clears musette & seated thighs
    # while top (~1.382) leaves the chest strap (Z~1.40) cleanly visible above.
    center_z = max(metrics["spine1_z"] + 0.200, 1.275)

    # 1. Plump horizontal rounded reserve body (w7_canvas).
    add_rounded_pillow(
        bm,
        center=(0.0, center_y, center_z),
        size=(res_w, res_d, res_h),
        segs=(8, 4, 6),
        bulge=0.20,
        concave_front=0.0,
        taper_top=0.08,
        taper_bot=0.08,
        mat_idx=0,
    )

    front_y = center_y - res_d * 0.58

    # 2. Central front canvas flap / ripcord housing cover (w7_canvas).
    add_rounded_pillow(
        bm,
        center=(0.0, front_y + 0.006, center_z - 0.004),
        size=(0.135, 0.022, 0.120),
        segs=(3, 2, 3),
        bulge=0.05,
        mat_idx=0,
    )

    # 3. Two vertical pack-closing webbing bands wrapping around the reserve (w7_webbing).
    for sgn in (-1, 1):
        bx = sgn * 0.068
        pts = [
            (bx, back_y - 0.01, center_z + res_h * 0.44),
            (bx, center_y - res_d * 0.25, center_z + res_h * 0.52),
            (bx, front_y - 0.004, center_z + res_h * 0.32),
            (bx, front_y - 0.010, center_z),
            (bx, front_y - 0.004, center_z - res_h * 0.32),
            (bx, center_y - res_d * 0.25, center_z - res_h * 0.52),
            (bx, back_y - 0.01, center_z - res_h * 0.44),
        ]
        nrms = [
            (0, 0.2, 0.98),
            (0, -0.45, 0.89),
            (0, -0.88, 0.48),
            (0, -1.0, 0.0),
            (0, -0.88, -0.48),
            (0, -0.45, -0.89),
            (0, 0.2, -0.98),
        ]
        add_strap_strip(bm, pts, nrms, width=0.022, thickness=0.0045, mat_idx=1)

    # 4. Metal ripcord handle on the RIGHT side (-X in character coordinates!) (w7_metal).
    rx = -res_w * 0.50 - 0.008
    ry = center_y - 0.014
    rz = center_z + 0.004
    # Canvas pocket tab
    add_box(bm, (rx + 0.010, ry + 0.012, rz), (0.020, 0.055, 0.092), (0.0, 0.0, 0.18), mat_idx=0)
    # Steel trapezoidal pull grip angled slightly forward so it reads from front 3/4 and side
    h_pts = [
        (rx + 0.004, ry + 0.018, rz + 0.044),
        (rx - 0.028, ry - 0.024, rz + 0.031),
        (rx - 0.028, ry - 0.024, rz - 0.031),
        (rx + 0.004, ry + 0.018, rz - 0.044),
    ]
    add_strap_strip(bm, h_pts, [(-0.75, -0.66, 0)] * 4, width=0.010, thickness=0.010, closed=True, mat_idx=2)

    # 5. Rear attachment snap-hooks clipping reserve onto the harness D-rings (w7_metal).
    for sgn in (-1, 1):
        add_box(bm, (sgn * 0.112, back_y + 0.002, center_z + 0.018), (0.024, 0.022, 0.036), mat_idx=2)
        add_box(bm, (sgn * 0.112, back_y - 0.010, center_z + 0.018), (0.038, 0.024, 0.044), mat_idx=1)

    return finalize_mesh("chute_reserve", bm, mats, "spine_02")


def project_outside_body(bvh, pt, fallback_dir, min_offset):
    """Push a point outward from the bare body surface so it stays >= min_offset away."""
    p = mathutils.Vector(pt)
    loc, nrm, _, dist = bvh.find_nearest(p)
    if loc is None:
        return p, mathutils.Vector(fallback_dir).normalized()
    diff = p - loc
    if diff.dot(nrm) < 0.0 or dist < min_offset:
        out_n = nrm.normalized()
        return loc + out_n * min_offset, out_n
    return p, diff.normalized()


def fit_polyline_to_body(bvh, raw_pts, fallback_nrms, offset=0.030, smooth_iters=2, closed=False,
                         keep_fallback_normals=False):
    """Project polyline points onto body + offset, smooth gently, and re-clamp clearance."""
    pts = []
    for p, fn in zip(raw_pts, fallback_nrms):
        pp, _ = project_outside_body(bvh, p, fn, offset)
        pts.append(pp)

    for _ in range(smooth_iters):
        new_pts = []
        n = len(pts)
        for i in range(n):
            if not closed and (i == 0 or i == n - 1):
                new_pts.append(pts[i])
                continue
            p_prev = pts[(i - 1) % n]
            p_next = pts[(i + 1) % n]
            blended = pts[i] * 0.5 + (p_prev + p_next) * 0.25
            pp, _ = project_outside_body(bvh, blended, fallback_nrms[i], offset)
            new_pts.append(pp)
        pts = new_pts

    final_nrms = []
    for p, fn in zip(pts, fallback_nrms):
        if keep_fallback_normals:
            final_nrms.append(mathutils.Vector(fn).normalized())
        else:
            loc, _, _, _ = bvh.find_nearest(p)
            if loc is not None and (p - loc).length > 1e-4:
                # Blend BVH radial direction with clean fallback normal to avoid local kinks.
                n_est = (p - loc).normalized() * 0.55 + mathutils.Vector(fn).normalized() * 0.45
                final_nrms.append(n_est.normalized())
            else:
                final_nrms.append(mathutils.Vector(fn).normalized())
    return pts, final_nrms


def build_harness(bvh, metrics, mats):
    """Build T-5 parachute harness webbing (4.5 cm wide, 3.8 mm thick) + metal hardware."""
    bm = bmesh.new()
    strap_w = 0.045
    strap_t = 0.0038
    torso_off = 0.038  # ~1 cm off M1942 jump suit (~2.8-3.5 cm over bare body)
    thigh_off = 0.034  # ~1 cm off jump trousers

    sh_z = metrics["shoulder_z"]
    sp3_z = metrics["spine3_z"]
    sp2_z = metrics["spine2_z"]
    sp1_z = metrics["spine1_z"]
    pel_z = metrics["pelvis_z"]
    th_x = metrics["thigh_x"]
    th_y = metrics["thigh_y"]

    # Chest strap sits cleanly ABOVE the reserve (reserve top is ~1.365).
    chest_strap_z = sp3_z + 0.090  # ~1.401
    d_ring_z = max(sp1_z + 0.175, 1.248) + 0.018  # ~1.266
    belly_band_z = sp1_z + 0.005  # ~1.077

    front_anchors = {}

    # 1. Left & Right Main Lift Webs:
    #    Rear under main pack -> smooth arch over shoulders -> straight down chest & belly
    #    -> gently curving to front-outer hip to meet the leg-strap loop.
    for sgn in (-1, 1):
        sx = sgn * 0.112
        raw_pts = [
            # Rear lower back under main pack (tight to bare back so projection hugs suit)
            (sx * 0.95, 0.100, pel_z + 0.04),
            (sx * 1.00, 0.110, sp1_z + 0.06),
            (sx * 1.05, 0.125, sp2_z + 0.08),
            (sx * 1.08, 0.140, sp3_z + 0.09),
            # Smooth shoulder arch
            (sx * 1.10, 0.115, sh_z + 0.005),
            (sx * 1.08, 0.065, sh_z + 0.025),
            (sx * 1.06, 0.010, sh_z + 0.028),
            (sx * 1.04, -0.045, sh_z + 0.010),
            (sx * 1.02, -0.095, sh_z - 0.040),
            # Down front chest & belly
            (sx * 1.00, -0.125, chest_strap_z),
            (sx * 1.00, -0.128, d_ring_z),
            (sx * 1.02, -0.112, belly_band_z),
            # Sweep smoothly down to front-outer thigh/hip junction (meeting leg strap buckle)
            (sx * 1.10, -0.095, pel_z + 0.01),
            (sx * 1.12, -0.080, pel_z - 0.115),
        ]
        raw_nrms = [
            (0, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0),
            (0, 0.7, 0.7), (0, 0.35, 0.94), (0, 0.0, 1.0), (0, -0.45, 0.89), (0, -0.82, 0.57),
            (0, -1, 0), (0, -1, 0), (0, -1, 0),
            (sgn * 0.25, -0.97, 0), (sgn * 0.40, -0.91, 0),
        ]
        pts, nrms = fit_polyline_to_body(bvh, raw_pts, raw_nrms, offset=torso_off, smooth_iters=2)
        add_strap_strip(bm, pts, nrms, width=strap_w, thickness=strap_t, closed=False, mat_idx=1)

        front_anchors[sgn] = {
            "shoulder": (pts[8], nrms[8]),
            "chest": (pts[9], nrms[9]),
            "dring": (pts[10], nrms[10]),
            "belly": (pts[11], nrms[11]),
            "hip_front": (pts[13], nrms[13]),
        }

        # Shoulder adjuster buckle (w7_metal)
        sh_p, sh_n = pts[8], nrms[8]
        add_buckle(bm, sh_p + sh_n * 0.005, sh_n, (0, 0, 1), width=0.056, height=0.032, thick=0.009, mat_idx=2)

        # Reserve attachment D-ring on front lift web (w7_metal)
        dr_p, dr_n = pts[10], nrms[10]
        add_d_ring(bm, dr_p + dr_n * 0.012, (0, 0, 1), dr_n, radius=0.024, tube=0.005, mat_idx=2)

    # 2. Chest Strap (horizontal across upper chest ABOVE the reserve, catching rim light!).
    c_r, _ = front_anchors[-1]["chest"]
    c_l, _ = front_anchors[1]["chest"]
    front_y_c = min(c_r.y, c_l.y)
    chest_raw = [
        c_r,
        mathutils.Vector((-0.055, front_y_c - 0.010, chest_strap_z)),
        mathutils.Vector((0.0, front_y_c - 0.014, chest_strap_z)),
        mathutils.Vector((0.055, front_y_c - 0.010, chest_strap_z)),
        c_l,
    ]
    chest_pts, chest_n = fit_polyline_to_body(
        bvh, chest_raw, [(0, -1, 0)] * 5, offset=torso_off + 0.005, smooth_iters=1, keep_fallback_normals=True
    )
    add_strap_strip(bm, chest_pts, chest_n, width=strap_w, thickness=strap_t, mat_idx=1)

    # Central chest quick-release snap buckle + D-ring (w7_metal)
    mid_c = chest_pts[2] + chest_n[2] * 0.006
    add_buckle(bm, mid_c + mathutils.Vector((-0.024, 0, 0)), chest_n[2], (0, 0, 1), width=0.036, height=0.054, thick=0.010, mat_idx=2)
    add_d_ring(bm, mid_c + mathutils.Vector((0.020, 0, 0)), chest_n[2], (1, 0, 0), radius=0.022, tube=0.005, mat_idx=2)

    # 3. Horizontal Belly Band (continuous waist strap hugging torso within 1-3 cm of suit).
    bb_pts_raw = []
    bb_nrms_raw = []
    n_bb = 18
    rx_bb = metrics["waist_w"] + 0.008
    ry_bb = 0.095
    for i in range(n_bb):
        ang = (i / n_bb) * 2.0 * math.pi
        px = math.cos(ang) * rx_bb
        py = 0.015 + math.sin(ang) * ry_bb
        bb_pts_raw.append((px, py, belly_band_z))
        bb_nrms_raw.append((math.cos(ang), math.sin(ang), 0.0))
    bb_pts, bb_n = fit_polyline_to_body(
        bvh, bb_pts_raw, bb_nrms_raw, offset=torso_off + 0.004, smooth_iters=2, closed=True, keep_fallback_normals=True
    )
    add_strap_strip(bm, bb_pts, bb_n, width=strap_w, thickness=strap_t, closed=True, mat_idx=1)

    # Side waist adjuster buckles (w7_metal)
    for idx in (0, n_bb // 2):
        add_buckle(bm, bb_pts[idx] + bb_n[idx] * 0.005, bb_n[idx], (0, 0, 1), width=0.034, height=0.054, thick=0.009, mat_idx=2)

    # 4. Left & Right Leg Straps looping smoothly around upper thighs with clean radial normals.
    for sgn in (-1, 1):
        cx = sgn * (th_x + 0.004)
        cy = th_y + 0.008
        n_leg = 16
        leg_raw = []
        leg_nrm = []
        for i in range(n_leg):
            ang = (i / n_leg) * 2.0 * math.pi
            outer = math.cos(ang) * sgn  # +1 outer thigh, -1 inner thigh
            px = cx + math.cos(ang) * 0.088
            if sgn > 0:
                px = max(px, 0.024)
            else:
                px = min(px, -0.024)
            py = cy + math.sin(ang) * 0.100
            # Higher on outer hip (Z ~ 0.88), gently lower under crotch/inner thigh (Z ~ 0.79).
            pz = 0.835 + outer * 0.042
            leg_raw.append((px, py, pz))
            # Smooth radial outward normal around thigh axis (prevents crotch normal flips!).
            leg_nrm.append((math.cos(ang), math.sin(ang), 0.0))

        leg_pts, leg_n = fit_polyline_to_body(
            bvh, leg_raw, leg_nrm, offset=thigh_off, smooth_iters=2, closed=True, keep_fallback_normals=True
        )
        # Enforce midline clearance so left and right inner-thigh straps never touch.
        for p in leg_pts:
            if sgn > 0 and p.x < 0.024:
                p.x = 0.024
            elif sgn < 0 and p.x > -0.024:
                p.x = -0.024
        add_strap_strip(bm, leg_pts, leg_n, width=strap_w, thickness=strap_t, closed=True, mat_idx=1)

        # Front-thigh snap fastener + buckle (w7_metal)
        front_idx = min(range(n_leg), key=lambda k: leg_pts[k].y)
        fp = leg_pts[front_idx] + leg_n[front_idx] * 0.006
        add_buckle(bm, fp, leg_n[front_idx], (0, 0, 1), width=0.042, height=0.056, thick=0.010, mat_idx=2)

        # Rear saddle / seat-sling diagonal strap connecting back of leg strap up to lower back main web.
        back_idx = max(range(n_leg), key=lambda k: leg_pts[k].y)
        saddle_raw = [
            leg_pts[back_idx],
            mathutils.Vector((sgn * 0.115, 0.115, pel_z - 0.01)),
            mathutils.Vector((sgn * 0.106, 0.112, pel_z + 0.06)),
        ]
        saddle_pts, saddle_n = fit_polyline_to_body(
            bvh, saddle_raw, [(sgn * 0.15, 0.98, 0)] * 3, offset=torso_off, smooth_iters=1, keep_fallback_normals=True
        )
        add_strap_strip(bm, saddle_pts, saddle_n, width=strap_w, thickness=strap_t, mat_idx=1)

    return finalize_mesh("harness", bm, mats, "SKIN")


def tri_count(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def export_glb(objs, out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_extras=True,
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
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"Exported {out_path} ({size_kb:.1f} KB)")


def style_preview_body(mesh_objs):
    """Give the base body flat suit/skin/boot materials for clear contrast in previews."""
    mat_suit = make_material("w7_suit")
    mat_skin = make_material("w7_skin")
    mat_boot = make_material("w7_leather")
    for obj in mesh_objs:
        mesh = obj.data
        mesh.materials.clear()
        mesh.materials.append(mat_suit)
        mesh.materials.append(mat_skin)
        mesh.materials.append(mat_boot)
        if obj.name.lower() in ("eyes", "eyebrows"):
            for poly in mesh.polygons:
                poly.material_index = 2
            continue
        vg_names = {vg.index: vg.name for vg in obj.vertex_groups}
        head_bones = {"Head", "head"}
        neck_bones = {"neck_01", "neck"}
        hand_keys = ("hand_", "thumb", "index", "middle", "ring", "pinky", "finger")
        foot_bones = {"foot_l", "foot_r", "ball_l", "ball_r", "ball_leaf_l", "ball_leaf_r"}
        calf_bones = {"calf_l", "calf_r"}
        v_bone = {}
        v_z = {}
        for v in mesh.vertices:
            v_z[v.index] = v.co.z
            best_n, best_w = "", -1.0
            for g in v.groups:
                if g.weight > best_w:
                    best_w = g.weight
                    best_n = vg_names.get(g.group, "")
            v_bone[v.index] = best_n
        for poly in mesh.polygons:
            c = {0: 0, 1: 0, 2: 0}
            for vi in poly.vertices:
                b = v_bone.get(vi, "")
                z = v_z.get(vi, 0.0)
                bl = b.lower()
                if b in head_bones or (b in neck_bones and z > 1.545) or any(k in bl for k in hand_keys):
                    c[1] += 1
                elif b in foot_bones or (b in calf_bones and z < 0.25):
                    c[2] += 1
                else:
                    c[0] += 1
            poly.material_index = max(c, key=c.get)


def setup_render_studio():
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

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.22, 0.23, 0.24, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 45
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    target = mathutils.Vector((0.0, 0.0, 1.05))

    def add_light(name, loc, energy, size, color=(1.0, 0.98, 0.95)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (target - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    add_light("Key", (1.6, -2.0, 2.2), 200.0, 1.4, (1.0, 0.97, 0.92))
    add_light("Fill", (-1.8, -1.4, 1.3), 85.0, 1.8, (0.88, 0.94, 1.0))
    add_light("Rim", (-0.8, 2.0, 2.0), 140.0, 1.2, (1.0, 0.96, 0.90))
    add_light("BackFill", (1.2, 1.9, 1.2), 95.0, 1.5, (0.92, 0.95, 1.0))
    return cam


def render_view(cam, loc, target, out_jpg):
    os.makedirs(os.path.dirname(out_jpg), exist_ok=True)
    cam.location = mathutils.Vector(loc)
    direction = mathutils.Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_jpg
    bpy.ops.render.render(write_still=True)
    kb = os.path.getsize(out_jpg) / 1024.0
    print(f"Rendered {out_jpg} ({kb:.1f} KB)")


def set_bone_euler(arm, name, rx, ry, rz, order="XYZ"):
    pb = arm.pose.bones.get(name)
    if pb is None:
        return
    pb.rotation_mode = order
    pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))


def pose_seated_and_move_rigid(arm, rigid_objs):
    """Apply proof_man.py seated angles and transform rigid parts with their w7_bone."""
    rest_mats = {}
    for obj in rigid_objs:
        bname = obj["w7_bone"]
        b = arm.data.bones.get(bname)
        if b is not None:
            rest_mats[obj] = (bname, (arm.matrix_world @ b.matrix_local).copy())

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    set_bone_euler(arm, "pelvis", -4, 0, 0)
    set_bone_euler(arm, "spine_01", 6, 0, 0)
    set_bone_euler(arm, "spine_02", 6, 0, 0)
    set_bone_euler(arm, "spine_03", 4, 0, 0)
    set_bone_euler(arm, "neck_01", 6, 0, 0)
    set_bone_euler(arm, "Head", 10, 0, 0)

    set_bone_euler(arm, "thigh_l", -86, 0, -9)
    set_bone_euler(arm, "calf_l", 91, 0, 2)
    set_bone_euler(arm, "foot_l", -5, 0, 0)
    set_bone_euler(arm, "thigh_r", -86, 0, 9)
    set_bone_euler(arm, "calf_r", 91, 0, -2)
    set_bone_euler(arm, "foot_r", -5, 0, 0)

    set_bone_euler(arm, "clavicle_l", 0, 0, -6)
    set_bone_euler(arm, "upperarm_l", 16, -8, -72, order="ZXY")
    set_bone_euler(arm, "lowerarm_l", 52, 22, 16, order="XYZ")
    set_bone_euler(arm, "hand_l", -14, -8, 10, order="XYZ")

    set_bone_euler(arm, "clavicle_r", 0, 0, 6)
    set_bone_euler(arm, "upperarm_r", 16, 8, 72, order="ZXY")
    set_bone_euler(arm, "lowerarm_r", 52, -22, -16, order="XYZ")
    set_bone_euler(arm, "hand_r", -14, 8, -10, order="XYZ")

    bpy.context.view_layer.update()
    bpy.ops.object.mode_set(mode="OBJECT")

    for obj, (bname, rest_m) in rest_mats.items():
        pb = arm.pose.bones[bname]
        pose_m = arm.matrix_world @ pb.matrix
        delta = pose_m @ rest_m.inverted()
        obj.matrix_world = delta @ obj.matrix_world


def main():
    t0 = time.time()
    src_path, out_dir, review_dir, no_render = parse_args()
    print(f"Base body source: {src_path}")

    arm, body, mesh_objs = import_base_body(src_path)
    bvh, verts = build_body_bvh(body)
    metrics = measure_body(arm, verts)

    mats = [
        make_material("w7_canvas"),
        make_material("w7_webbing"),
        make_material("w7_metal"),
    ]

    chute_main = build_chute_main(metrics, mats)
    chute_reserve = build_chute_reserve(metrics, mats)
    harness = build_harness(bvh, metrics, mats)

    t_main = tri_count(chute_main)
    t_res = tri_count(chute_reserve)
    t_har = tri_count(harness)
    t_tot = t_main + t_res + t_har
    print(f"Triangles: chute_main={t_main}, chute_reserve={t_res}, harness={t_har}, TOTAL={t_tot}")
    if t_tot > 3500:
        raise SystemExit(f"Triangle budget exceeded: {t_tot} > 3500")

    export_glb([chute_main, chute_reserve], os.path.join(out_dir, "chutes.glb"))
    export_glb([harness], os.path.join(out_dir, "harness.glb"))

    if no_render:
        print(f"Done in {time.time() - t0:.2f}s (total tris = {t_tot})")
        return

    style_preview_body(mesh_objs)
    cam = setup_render_studio()
    target_torso = (0.0, 0.0, 1.12)
    render_view(cam, (-1.15, -1.65, 1.32), target_torso, os.path.join(review_dir, "rest-front34.jpg"))
    render_view(cam, (-1.95, 0.02, 1.18), target_torso, os.path.join(review_dir, "rest-side.jpg"))
    render_view(cam, (0.55, 1.85, 1.26), target_torso, os.path.join(review_dir, "rest-back.jpg"))

    # Seated check: rigid packs move with spine_03 & spine_01; harness stays in rest pose per brief.
    pose_seated_and_move_rigid(arm, [chute_main, chute_reserve])
    seat_mat = bpy.data.materials.new("SeatRef")
    seat_mat.use_nodes = True
    seat_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.08, 0.09, 0.08, 1.0)
    seat_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.85
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.14, 0.77))
    pan = bpy.context.active_object
    pan.scale = (0.52, 0.46, 0.035)
    pan.data.materials.append(seat_mat)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.43, 1.16))
    back = bpy.context.active_object
    back.scale = (0.52, 0.03, 0.78)
    back.data.materials.append(seat_mat)

    render_view(cam, (-1.85, -0.55, 1.24), (0.0, -0.05, 1.10), os.path.join(review_dir, "seated-check.jpg"))
    print(f"Done in {time.time() - t0:.2f}s (total tris = {t_tot})")


if __name__ == "__main__":
    main()

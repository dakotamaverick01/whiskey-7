"""Build the WWII US M1C paratrooper helmet (shell, liner, A-yoke & chin cup, bare OD net, first-aid packet).

Follows tools/blender/README.md (tier 4 men pipeline contract).
Modelled around the Quaternius base body in its rest pose as imported, at the world origin.

Usage (one command, headless):
  blender --background --python tools/blender/helmet.py -- [--src <base_model>] [--out <parts_dir>] [--review <review_dir>]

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
# NEON-022b: w7_net is dark OD #7 twine (darker than the shell, per 82nd/505th dossier).
PALETTE = {
    "w7_helmet": ("#3c3f2e", 0.95, 0.0),
    "w7_leather": ("#4a2f1d", 0.70, 0.0),
    "w7_webbing": ("#6b6646", 0.90, 0.0),
    "w7_net": ("#262a1d", 0.95, 0.0),
    "w7_white": ("#b9b4a0", 0.90, 0.0),
    # Preview-only materials for the base body (not exported in helmet.glb).
    "w7_suit": ("#7d7457", 0.90, 0.0),
    "w7_skin": ("#b98a6e", 0.60, 0.0),
}

HELMET_MAT_NAMES = ("w7_helmet", "w7_leather", "w7_webbing", "w7_net", "w7_white")
TRI_BUDGET = 1800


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
    """Locate the Quaternius Male FullBody base model."""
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
    p = argparse.ArgumentParser(description="Build M1C paratrooper helmet GLB.")
    p.add_argument("--src", default=None, help="Path to Quaternius Male FullBody model.")
    p.add_argument(
        "--out",
        default=os.path.join(repo_root, "assets", "men", "parts"),
        help="Output folder for GLB parts.",
    )
    p.add_argument(
        "--review",
        default=os.path.join(repo_root, "review", "NEON-022b"),
        help="Output folder for preview JPG renders.",
    )
    ns = p.parse_args(args)
    src = os.path.abspath(ns.src) if ns.src else find_default_source(repo_root)
    return src, os.path.abspath(ns.out), os.path.abspath(ns.review)


def import_base_body(src_path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    low = src_path.lower()
    if low.endswith((".gltf", ".glb")):
        bpy.ops.import_scene.gltf(filepath=src_path)
    elif low.endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=src_path)
    else:
        raise SystemExit(f"Unsupported input format: {src_path}")

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise SystemExit("No armature found in imported model.")

    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    for o in list(bpy.data.objects):
        if o is not arm and o not in mesh_objs:
            bpy.data.objects.remove(o, do_unlink=True)

    # Purge imported broken image textures.
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)

    body = max(mesh_objs, key=lambda o: len(o.data.vertices))
    return arm, body, mesh_objs


def build_body_bvh(body):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = body.evaluated_get(depsgraph)
    mesh = eval_obj.to_mesh()
    mat = body.matrix_world
    verts = [mat @ v.co for v in mesh.vertices]
    polys = [p.vertices[:] for p in mesh.polygons]
    bvh = BVHTree.FromPolygons(verts, polys)
    eval_obj.to_mesh_clear()
    return bvh, verts


def measure_head(verts, mesh_objs):
    """Measure key head landmarks on the rest-pose base body."""
    head_verts = [v for v in verts if v.z > 1.56]
    crown_z = max(v.z for v in head_verts)

    # Eyebrows mesh if present, else estimate from head height.
    brow_obj = next((o for o in mesh_objs if "eyebrow" in o.name.lower()), None)
    if brow_obj is not None:
        bcoords = [brow_obj.matrix_world @ v.co for v in brow_obj.data.vertices]
        brow_z = 0.5 * (min(c.z for c in bcoords) + max(c.z for c in bcoords))
    else:
        brow_z = crown_z - 0.100

    # Forehead and occiput Y at brow height.
    brow_slice = [v for v in head_verts if abs(v.z - brow_z) < 0.015]
    forehead_y = min(v.y for v in brow_slice)
    back_y = max(v.y for v in brow_slice)
    center_y = 0.5 * (forehead_y + back_y)

    # Ears: widest points near brow/mid-head height.
    ear_slice = [v for v in head_verts if brow_z - 0.05 < v.z < brow_z + 0.02]
    ear_max_x = max(abs(v.x) for v in ear_slice)

    # Chin bottom & front.
    chin_verts = [v for v in head_verts if v.z < brow_z - 0.085 and abs(v.x) < 0.04 and v.y < -0.05]
    chin_bot = min(chin_verts, key=lambda v: v.z)
    chin_front = min([v for v in chin_verts if v.z > chin_bot.z + 0.015], key=lambda v: v.y)

    m = {
        "crown_z": crown_z,
        "brow_z": brow_z,
        "forehead_y": forehead_y,
        "back_y": back_y,
        "center_y": center_y,
        "ear_max_x": ear_max_x,
        "chin_bot": chin_bot,
        "chin_front": chin_front,
    }
    print(
        f"Head metrics: crown_z={crown_z:.4f} brow_z={brow_z:.4f} "
        f"Y=[{forehead_y:.4f},{back_y:.4f}] center_y={center_y:.4f} "
        f"ear_x={ear_max_x:.4f} chin_bot=({chin_bot.x:.4f},{chin_bot.y:.4f},{chin_bot.z:.4f})"
    )
    return m


# ---------------------------------------------------------------------------
# M1 Steel Helmet parametric surface
# ---------------------------------------------------------------------------
class M1Surface:
    """Parametric outer surface of the US M1 steel helmet (~28 cm L x 23 cm W x 18 cm H).

    Azimuth theta in [0, 2*pi):
      theta = 0      -> front (-Y)
      theta = pi/2   -> left  (+X)
      theta = pi     -> back  (+Y)
      theta = 3*pi/2 -> right (-X)
    Elevation u in [0, 1]:
      u = 0 -> crown apex
      u = 1 -> bottom rim edge
    """

    def __init__(self, metrics):
        self.z_crown = metrics["crown_z"] + 0.036       # ~1.846 m
        self.z_front_rim = metrics["brow_z"] + 0.008    # ~1.718 m (at eyebrow height)
        self.skirt_drop = 0.052                         # rear skirt drops 5.2 cm below front brim (~1.666)
        # Total height: z_crown - (z_front_rim - skirt_drop) ≈ 0.180 m (18 cm)

        self.cy_crown = metrics["center_y"] - 0.003     # crown slightly forward of rear skirt
        self.cy_rim = metrics["center_y"] + 0.002       # ~0.008 m

        # Real M1 dimensions: ~23 cm wide (rx=0.115), ~28 cm long (front 0.145 + back 0.135 = 0.280)
        self.rx_rim = max(0.114, metrics["ear_max_x"] + 0.023)
        self.ry_base = 0.134
        self.visor_ext = 0.011  # subtle forward visor sweep (front reaches 0.145 -> total L = 0.280 m)

    def rim_z(self, theta):
        s_back = 0.5 * (1.0 - math.cos(theta))
        return self.z_front_rim - self.skirt_drop * (s_back ** 1.35)

    def rim_radius(self, theta):
        st = math.sin(theta)
        ct = math.cos(theta)
        # Egg-oval base ellipse (narrower across temples/sides, longer front-to-back).
        rx, ry = self.rx_rim, self.ry_base
        r_ell = (rx * ry) / math.sqrt((ry * st) ** 2 + (rx * ct) ** 2)
        front_w = max(0.0, ct)
        # Subtle front visor extension; slight narrowing at front temples prevents mushroom look.
        visor = self.visor_ext * (front_w ** 2.4)
        temple_pinch = -0.004 * (math.sin(2.0 * theta) ** 2) * (0.6 + 0.4 * ct)
        return r_ell + visor + temple_pinch

    def point(self, u, theta, offset=0.0):
        """Return 3D point on (or normally offset from) the M1 outer shell."""
        u = max(0.0, min(1.0, u))
        ct = math.cos(theta)
        st = math.sin(theta)
        front_w = max(0.0, ct)
        back_w = max(0.0, -ct)

        z_rim = self.rim_z(theta)
        r_rim = self.rim_radius(theta)

        # Steep, deep M1 dome with subtle flare only in the lower ~38% (avoids mushroom cap).
        phi = u * (0.5 * math.pi)
        flare_amt = 0.075 + 0.085 * (front_w ** 2.0) + 0.040 * (back_w ** 1.6)
        flare_t = max(0.0, (u - 0.54) / 0.46) ** 2.0
        core_scale = 1.0 / (1.0 + flare_amt)

        h_core = math.sin(phi) ** 0.86
        r_frac = core_scale * h_core * (1.0 + flare_amt * flare_t)
        r = r_rim * r_frac

        z_drop_frac = 1.0 - (math.cos(phi) ** 0.90)
        z = self.z_crown - (self.z_crown - z_rim) * z_drop_frac

        cy = self.cy_crown + (self.cy_rim - self.cy_crown) * (u ** 1.2)
        x = r * st
        y = cy - r * ct

        p = mathutils.Vector((x, y, z))
        if abs(offset) > 1e-7:
            n = self.normal(u, theta)
            p = p + n * offset
        return p

    def normal(self, u, theta):
        """Outward unit normal at (u, theta) via finite differences."""
        if u < 1e-4:
            return mathutils.Vector((0.0, 0.0, 1.0))
        du = 0.004
        dt = 0.01
        u0 = max(0.001, u - du)
        u1 = min(1.0, u + du)
        pu = self.point(u1, theta) - self.point(u0, theta)
        pt = self.point(u, theta + dt) - self.point(u, theta - dt)
        # pu goes downward (increasing u), pt goes counter-clockwise from -Y toward +X.
        # pu x pt points strictly OUTWARD.
        n = pu.cross(pt)
        if n.length < 1e-8:
            return mathutils.Vector((0.0, 0.0, 1.0))
        n.normalize()
        # Sanity check: dot with outward radial vector must be positive.
        p = self.point(u, theta)
        ref = mathutils.Vector((p.x, p.y - self.cy_rim, p.z - (self.z_front_rim - 0.03)))
        if n.dot(ref) < 0.0:
            n = -n
        return n


def finalize_mesh(bm, name, mat_slots, bone_name="Head", smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(mesh)
    bm.free()

    for mat in mat_slots:
        mesh.materials.append(mat)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj["w7_bone"] = bone_name

    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    return obj


def tri_count(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def push_outside_body(pt, bvh, min_clear=0.004, bias_dir=None):
    """If pt is inside or within min_clear of the body mesh, push it outward."""
    loc, normal, _, dist = bvh.find_nearest(pt)
    if loc is None:
        return pt
    to_pt = pt - loc
    signed = to_pt.dot(normal)
    if signed < min_clear:
        push_n = normal.normalized()
        if bias_dir is not None and push_n.dot(bias_dir) < 0.0:
            push_n = bias_dir.normalized()
        return loc + push_n * min_clear
    return pt


# ---------------------------------------------------------------------------
# Part 1: helmet_shell (M1 steel shell + rolled rim + visible liner edge)
# ---------------------------------------------------------------------------
def build_helmet_shell(surf, mats):
    bm = bmesh.new()
    n_seg = 24
    # Elevation rings from near-apex down to the rim edge.
    u_rings = [0.09, 0.21, 0.35, 0.50, 0.65, 0.78, 0.89, 0.96, 1.00]
    thetas = [2.0 * math.pi * i / n_seg for i in range(n_seg)]

    # Crown apex vertex.
    v_apex = bm.verts.new(surf.point(0.0, 0.0))

    outer_rings = []
    for u in u_rings:
        ring = [bm.verts.new(surf.point(u, th)) for th in thetas]
        outer_rings.append(ring)

    # Crown fan (material 0 = w7_helmet).
    for i in range(n_seg):
        ni = (i + 1) % n_seg
        f = bm.faces.new((v_apex, outer_rings[0][ni], outer_rings[0][i]))
        f.material_index = 0

    # Outer shell bands.
    for r_idx in range(len(outer_rings) - 1):
        r0 = outer_rings[r_idx]
        r1 = outer_rings[r_idx + 1]
        for i in range(n_seg):
            ni = (i + 1) % n_seg
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.material_index = 0

    # Rolled steel rim bead (curls slightly outward, under, and inward) + inner return skirt.
    rim_out_ring = []
    rim_bot_ring = []
    rim_in_ring = []
    inner_up_ring = []
    for th in thetas:
        p_edge = surf.point(1.0, th)
        n_edge = surf.normal(1.0, th)
        # Slight outward bead lip (+1.8 mm out, -1.5 mm down)
        p_out = p_edge + n_edge * 0.0018 + mathutils.Vector((0.0, 0.0, -0.0015))
        # Bottom of rolled bead (-1.0 mm inward, -3.2 mm down)
        p_bot = p_edge - n_edge * 0.0010 + mathutils.Vector((0.0, 0.0, -0.0032))
        # Inner tucked edge of rolled bead (-4.5 mm inward, -1.0 mm down)
        p_in = p_edge - n_edge * 0.0045 + mathutils.Vector((0.0, 0.0, -0.0008))
        # Inner shell return wall rising 1.6 cm up inside so bottom view is solid.
        p_up = surf.point(0.88, th, offset=-0.0045)
        rim_out_ring.append(bm.verts.new(p_out))
        rim_bot_ring.append(bm.verts.new(p_bot))
        rim_in_ring.append(bm.verts.new(p_in))
        inner_up_ring.append(bm.verts.new(p_up))

    rim_chain = [outer_rings[-1], rim_out_ring, rim_bot_ring, rim_in_ring, inner_up_ring]
    for r_idx in range(len(rim_chain) - 1):
        r0 = rim_chain[r_idx]
        r1 = rim_chain[r_idx + 1]
        for i in range(n_seg):
            ni = (i + 1) % n_seg
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.material_index = 0

    # Liner edge peeking just visibly (~3.5 mm) below and inside the rolled steel rim.
    # Uses w7_net (slot 3, slightly lighter OD #4a4a33) so the liner lip reads distinctly under the rim.
    liner_top_out = []
    liner_lip = []
    liner_top_in = []
    for th in thetas:
        p_edge = surf.point(1.0, th)
        n_edge = surf.normal(1.0, th)
        # Starts tucked up inside the steel shell, peeks 3.5 mm below the rim bead, then turns inside.
        p_to = surf.point(0.92, th, offset=-0.0065)
        p_lp = p_edge - n_edge * 0.0060 + mathutils.Vector((0.0, 0.0, -0.0065))
        p_ti = surf.point(0.90, th, offset=-0.0110)
        liner_top_out.append(bm.verts.new(p_to))
        liner_lip.append(bm.verts.new(p_lp))
        liner_top_in.append(bm.verts.new(p_ti))

    liner_chain = [liner_top_out, liner_lip, liner_top_in]
    for r_idx in range(len(liner_chain) - 1):
        r0 = liner_chain[r_idx]
        r1 = liner_chain[r_idx + 1]
        for i in range(n_seg):
            ni = (i + 1) % n_seg
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.material_index = 3  # w7_net (OD liner lip)

    return finalize_mesh(bm, "helmet_shell", mats, bone_name="Head", smooth=True)


# ---------------------------------------------------------------------------
# Geometry helper: solid ribbon strap along a 3D polyline
# ---------------------------------------------------------------------------
def add_strap_ribbon(bm, points, normals, width, thickness, mat_idx, cap_ends=True):
    """Build a solid rectangular-cross-section strap along `points` with outward `normals`."""
    n_pts = len(points)
    if n_pts < 2:
        return
    rings = []
    hw = 0.5 * width
    ht = 0.5 * thickness
    for i in range(n_pts):
        p = points[i]
        if i == 0:
            tang = (points[1] - points[0]).normalized()
        elif i == n_pts - 1:
            tang = (points[-1] - points[-2]).normalized()
        else:
            tang = (points[i + 1] - points[i - 1]).normalized()
        n = normals[i].normalized()
        side = tang.cross(n)
        if side.length < 1e-6:
            side = mathutils.Vector((1.0, 0.0, 0.0))
        else:
            side.normalize()
        # Re-orthogonalize normal
        n = side.cross(tang).normalized()

        v0 = bm.verts.new(p - side * hw + n * ht)
        v1 = bm.verts.new(p + side * hw + n * ht)
        v2 = bm.verts.new(p + side * hw - n * ht)
        v3 = bm.verts.new(p - side * hw - n * ht)
        rings.append((v0, v1, v2, v3))

    for i in range(n_pts - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        for k in range(4):
            nk = (k + 1) % 4
            f = bm.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
            f.material_index = mat_idx

    if cap_ends:
        f0 = bm.faces.new((rings[0][3], rings[0][2], rings[0][1], rings[0][0]))
        f0.material_index = mat_idx
        f1 = bm.faces.new((rings[-1][0], rings[-1][1], rings[-1][2], rings[-1][3]))
        f1.material_index = mat_idx


def add_box(bm, center, size, rot_euler=(0.0, 0.0, 0.0), mat_idx=0):
    """Add an oriented box to bmesh."""
    m_rot = mathutils.Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    m_scale = mathutils.Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    m_trans = mathutils.Matrix.Translation(center)
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=m_trans @ m_rot @ m_scale)
    verts = set(res["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx


# ---------------------------------------------------------------------------
# Part 2: helmet_straps (M1C A-yoke + leather chin cup + shell rear chinstrap)
# ---------------------------------------------------------------------------
def build_helmet_straps(surf, bvh, metrics, mats):
    bm = bmesh.new()
    chin_bot = metrics["chin_bot"]
    chin_front = metrics["chin_front"]

    # 1. Leather chin cup (material 1 = w7_leather) shaped as a small curved cup
    #    hugging the point of the chin closely without hanging like a flap.
    n_u = 6
    n_v = 3
    cup_outer = []
    cup_inner = []
    cup_center = mathutils.Vector((0.0, chin_front.y + 0.025, chin_bot.z + 0.024))
    elev_mid = math.radians(31.0)
    elev_half_span = math.radians(39.0)  # -8 deg (front chin point) to +70 deg (under chin)

    cup_side_anchors = {}
    for iv in range(n_v + 1):
        vf = iv / n_v  # 0 = upper front lip on chin, 1 = underside behind chin tip
        row_o = []
        row_i = []
        for iu in range(n_u + 1):
            uf = -1.0 + 2.0 * (iu / n_u)  # -1 (right) to +1 (left)
            az = uf * math.radians(55.0)
            # Taper vertical height toward the left/right strap tabs -> rounded oval cup, not boxy flap.
            taper = 1.0 - 0.50 * (uf ** 2)
            elev = elev_mid + (2.0 * vf - 1.0) * elev_half_span * taper

            dir_v = mathutils.Vector((
                math.sin(az) * math.cos(elev * 0.45),
                -math.cos(az) * math.cos(elev),
                -math.sin(elev),
            )).normalized()

            # Probe close to the chin surface, then snap cleanly to the actual chin skin + 2.2 mm.
            p_probe = cup_center + mathutils.Vector((dir_v.x * 0.028, dir_v.y * 0.026, dir_v.z * 0.024))
            loc, normal, _, _ = bvh.find_nearest(p_probe)
            if loc is not None:
                out_n = normal.normalized()
                if out_n.dot(dir_v) < 0.25:
                    out_n = (out_n + dir_v * 1.5).normalized()
                p_in = loc + out_n * 0.0022
            else:
                out_n = dir_v
                p_in = push_outside_body(p_probe, bvh, min_clear=0.0022, bias_dir=dir_v)
            p_out = p_in + out_n * 0.0028
            vo = bm.verts.new(p_out)
            vi = bm.verts.new(p_in)
            row_o.append(vo)
            row_i.append(vi)
        cup_outer.append(row_o)
        cup_inner.append(row_i)

    # Record side anchor positions on the leather cup where the lower chinstraps attach.
    for sgn, iu_side in ((-1.0, 0), (1.0, n_u)):
        p_mid = 0.5 * (cup_outer[1][iu_side].co + cup_outer[2][iu_side].co)
        cup_side_anchors[sgn] = p_mid.copy()

    # Outer and inner faces of chin cup.
    for iv in range(n_v):
        for iu in range(n_u):
            f_o = bm.faces.new((
                cup_outer[iv][iu],
                cup_outer[iv][iu + 1],
                cup_outer[iv + 1][iu + 1],
                cup_outer[iv + 1][iu],
            ))
            f_o.material_index = 1
            f_i = bm.faces.new((
                cup_inner[iv][iu],
                cup_inner[iv + 1][iu],
                cup_inner[iv + 1][iu + 1],
                cup_inner[iv][iu + 1],
            ))
            f_i.material_index = 1

    # Stitch chin cup perimeter edges so it has solid 2.8 mm leather thickness.
    for iu in range(n_u):
        for iv_edge, flip in ((0, False), (n_v, True)):
            a, b = cup_outer[iv_edge][iu], cup_outer[iv_edge][iu + 1]
            c, d = cup_inner[iv_edge][iu + 1], cup_inner[iv_edge][iu]
            f = bm.faces.new((a, b, c, d) if not flip else (d, c, b, a))
            f.material_index = 1
    for iv in range(n_v):
        for iu_edge, flip in ((0, True), (n_u, False)):
            a, b = cup_outer[iv][iu_edge], cup_outer[iv + 1][iu_edge]
            c, d = cup_inner[iv + 1][iu_edge], cup_inner[iv][iu_edge]
            f = bm.faces.new((a, b, c, d) if not flip else (d, c, b, a))
            f.material_index = 1

    # 2. Left & Right M1C A-yoke straps (material 2 = w7_webbing) + junction buckles.
    for sgn in (1.0, -1.0):
        # A-yoke front leg: from inside liner ahead of ear down to junction below ear.
        junc = mathutils.Vector((sgn * 0.074, -0.002, 1.638))
        junc = push_outside_body(junc, bvh, min_clear=0.005, bias_dir=mathutils.Vector((sgn, -0.2, 0.0)))

        front_raw = [
            mathutils.Vector((sgn * 0.088, -0.026, 1.712)),
            mathutils.Vector((sgn * 0.082, -0.015, 1.676)),
            junc,
        ]
        front_pts = [
            push_outside_body(p, bvh, min_clear=0.004, bias_dir=mathutils.Vector((sgn, -0.25, 0.0)))
            for p in front_raw
        ]
        front_norms = [mathutils.Vector((sgn, -0.22, 0.0)).normalized() for _ in front_pts]
        add_strap_ribbon(bm, front_pts, front_norms, width=0.016, thickness=0.0024, mat_idx=2, cap_ends=False)

        # A-yoke rear leg: from inside liner behind ear, clearing earlobe cleanly, to junction.
        rear_raw = [
            mathutils.Vector((sgn * 0.092, 0.048, 1.696)),
            mathutils.Vector((sgn * 0.085, 0.024, 1.664)),
            junc,
        ]
        rear_pts = [
            push_outside_body(p, bvh, min_clear=0.005, bias_dir=mathutils.Vector((sgn, 0.25, 0.0)))
            for p in rear_raw
        ]
        rear_norms = [mathutils.Vector((sgn, 0.18, 0.0)).normalized() for _ in rear_pts]
        add_strap_ribbon(bm, rear_pts, rear_norms, width=0.016, thickness=0.0024, mat_idx=2, cap_ends=False)

        # Small buckle/snap block at A-yoke junction (adds distinct M1C detail).
        add_box(
            bm,
            junc + mathutils.Vector((sgn * 0.002, 0.0, -0.002)),
            (0.005, 0.019, 0.013),
            rot_euler=(0.0, 0.0, sgn * 0.15),
            mat_idx=0,  # dark metal/helmet tone
        )

        # Lower chinstrap leg from junction forward along jawline directly into leather chin cup edge.
        anchor = cup_side_anchors[sgn]
        mid1 = junc.lerp(anchor, 0.36) + mathutils.Vector((sgn * 0.006, -0.002, -0.004))
        mid2 = junc.lerp(anchor, 0.72) + mathutils.Vector((sgn * 0.005, -0.003, -0.003))
        low_pts = [
            junc,
            push_outside_body(mid1, bvh, min_clear=0.0035, bias_dir=mathutils.Vector((sgn * 0.85, -0.45, -0.2))),
            push_outside_body(mid2, bvh, min_clear=0.0035, bias_dir=mathutils.Vector((sgn * 0.72, -0.60, -0.28))),
            anchor - mathutils.Vector((sgn * 0.002, -0.001, 0.0)),
        ]
        low_norms = [
            mathutils.Vector((sgn * 0.90, -0.35, -0.15)).normalized(),
            mathutils.Vector((sgn * 0.82, -0.48, -0.22)).normalized(),
            mathutils.Vector((sgn * 0.68, -0.64, -0.28)).normalized(),
            mathutils.Vector((sgn * 0.52, -0.78, -0.32)).normalized(),
        ]
        add_strap_ribbon(bm, low_pts, low_norms, width=0.015, thickness=0.0024, mat_idx=2, cap_ends=False)

    # 3. Shell's own chinstrap buckled cleanly around the rear skirt of the steel pot
    #    (classic paratrooper stowage while wearing the M1C liner A-yoke & chin cup).
    rear_thetas = [math.radians(a) for a in range(96, 265, 18)]
    rear_strap_pts = [surf.point(0.93, th, offset=0.0040) for th in rear_thetas]
    rear_strap_norms = [surf.normal(0.93, th) for th in rear_thetas]
    add_strap_ribbon(bm, rear_strap_pts, rear_strap_norms, width=0.017, thickness=0.0026, mat_idx=2, cap_ends=True)

    # Small rear buckle centered on the stowed shell chinstrap.
    p_bk = surf.point(0.93, math.pi, offset=0.0062)
    add_box(bm, p_bk, (0.022, 0.006, 0.020), rot_euler=(0.0, 0.0, 0.0), mat_idx=0)

    return finalize_mesh(bm, "helmet_straps", mats, bone_name="Head", smooth=True)


# ---------------------------------------------------------------------------
# Geometry helper: thin peaked 2-sided cord ridge along a curved 3D polyline
# ---------------------------------------------------------------------------
def add_cord_ridge(bm, points, normals, half_width, height, mat_idx):
    """Build a smooth-shaded peaked cord ridge hugging the shell (4 tris per segment)."""
    n_pts = len(points)
    if n_pts < 2:
        return
    rings = []
    for i in range(n_pts):
        p = points[i]
        if i == 0:
            tang = (points[1] - points[0]).normalized()
        elif i == n_pts - 1:
            tang = (points[-1] - points[-2]).normalized()
        else:
            tang = (points[i + 1] - points[i - 1]).normalized()
        n = normals[i].normalized()
        side = tang.cross(n)
        if side.length < 1e-6:
            side = mathutils.Vector((1.0, 0.0, 0.0))
        else:
            side.normalize()
        n = side.cross(tang).normalized()
        v_l = bm.verts.new(p - side * half_width - n * (0.45 * height))
        v_t = bm.verts.new(p + n * (0.55 * height))
        v_r = bm.verts.new(p + side * half_width - n * (0.45 * height))
        rings.append((v_l, v_t, v_r))

    for i in range(n_pts - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        for k in (0, 1):
            f = bm.faces.new((r0[k], r0[k + 1], r1[k + 1], r1[k]))
            f.material_index = mat_idx
            f.smooth = True


# ---------------------------------------------------------------------------
# Part 3: helmet_net (bare dark OD draped cord net, no crown wheel, no scrim)
# ---------------------------------------------------------------------------
def net_offset(u, theta, layer=0, is_mid=False):
    """Hugging organic offset (2.5-5.5 mm off shell, <= 8 mm), sagging slightly at midpoints."""
    lump = (
        0.0034
        + 0.0009 * math.sin(5.0 * theta + 4.2 * u)
        + 0.0006 * math.cos(7.0 * theta - 3.3 * u)
        + (0.0005 if layer == 1 else 0.0)
        - (0.0007 if is_mid else 0.0)
    )
    if u > 0.84:
        t = min(1.0, (u - 0.84) / 0.16)
        lump = lump * (1.0 - 0.55 * t) + 0.0014 * t
    return max(0.0014, lump)


def _clip_polyline_to_unit_disk(pts_2d):
    """Clip a 2D polyline to r <= 1.0, returning list of (gx, gy, is_rim) points."""
    out = []
    for i in range(len(pts_2d) - 1):
        x0, y0 = pts_2d[i]
        x1, y1 = pts_2d[i + 1]
        r0 = math.hypot(x0, y0)
        r1 = math.hypot(x1, y1)
        in0 = r0 <= 1.0
        in1 = r1 <= 1.0
        if not in0 and not in1:
            dx, dy = x1 - x0, y1 - y0
            a = dx * dx + dy * dy
            if a < 1e-12:
                continue
            b = 2.0 * (x0 * dx + y0 * dy)
            c = x0 * x0 + y0 * y0 - 1.0
            disc = b * b - 4.0 * a * c
            if disc <= 0.0:
                continue
            sq = math.sqrt(disc)
            t0 = (-b - sq) / (2.0 * a)
            t1 = (-b + sq) / (2.0 * a)
            if 0.0 < t0 < 1.0 and 0.0 < t1 < 1.0:
                out.append((x0 + t0 * dx, y0 + t0 * dy, True))
                out.append((x0 + t1 * dx, y0 + t1 * dy, True))
            continue

        if in0:
            if not out or math.hypot(out[-1][0] - x0, out[-1][1] - y0) > 1e-5:
                out.append((x0, y0, r0 > 0.995))

        if in0 != in1:
            dx, dy = x1 - x0, y1 - y0
            a = dx * dx + dy * dy
            b = 2.0 * (x0 * dx + y0 * dy)
            c = x0 * x0 + y0 * y0 - 1.0
            disc = max(0.0, b * b - 4.0 * a * c)
            sq = math.sqrt(disc)
            ts = [t for t in ((-b - sq) / (2.0 * a), (-b + sq) / (2.0 * a)) if 0.0 <= t <= 1.0]
            if ts:
                tc = ts[0]
                out.append((x0 + tc * dx, y0 + tc * dy, True))

        if in1:
            if not out or math.hypot(out[-1][0] - x1, out[-1][1] - y1) > 1e-5:
                out.append((x1, y1, r1 > 0.995))
    return out


def build_helmet_net(surf, mats):
    """Build a loose, irregular dark OD cord net draped over the dome (no crown star, tucked under rim)."""
    bm = bmesh.new()

    # Draped square-mesh sheet projected onto the dome (azimuthal equidistant):
    # rotated 17 deg and slightly off-center so there is zero radial symmetry or crown wheel.
    step = 0.315
    rot = math.radians(17.0)
    cr, sr = math.cos(rot), math.sin(rot)
    ox, oy = 0.045, -0.055
    cord_hw = 0.00175   # ~3.5 mm wide (~1/3 of NEON-022's 11 mm flat bars)
    cord_h = 0.0024     # rounded ridge thickness

    def grid_pt(ix, iy):
        # Deterministic organic knot jitter (~14% of cell size) for irregular hand-stretched cells.
        h1 = math.sin(ix * 12.9898 + iy * 78.233) * 43758.5453
        h2 = math.sin(ix * 39.346 + iy * 11.135) * 24634.6345
        jx = ((h1 - math.floor(h1)) * 2.0 - 1.0) * (step * 0.14)
        jy = ((h2 - math.floor(h2)) * 2.0 - 1.0) * (step * 0.14)
        lx = ix * step + jx
        ly = iy * step + jy
        gx = lx * cr - ly * sr + ox
        gy = lx * sr + ly * cr + oy
        return gx, gy

    def map_to_helmet(gx, gy, layer, is_mid=False):
        r = math.hypot(gx, gy)
        u = min(1.0, r)
        th = math.atan2(gx, -gy)
        off = net_offset(u, th, layer=layer, is_mid=is_mid)
        return surf.point(u, th, offset=off), surf.normal(u, th), th

    def rim_tuck_point(th):
        p_edge = surf.point(1.0, th)
        n_edge = surf.normal(1.0, th)
        # Curl cleanly around and underneath the rolled steel rim.
        p_tuck = p_edge - n_edge * 0.0026 + mathutils.Vector((0.0, 0.0, -0.0036))
        return p_tuck, (-n_edge * 0.4 + mathutils.Vector((0.0, 0.0, -0.9))).normalized()

    idx_range = range(-4, 5)

    # Layer 0 cords (running along iy for fixed ix) and Layer 1 cords (running along ix for fixed iy).
    for layer in (0, 1):
        for fixed_i in range(-3, 4):
            raw_2d = [
                grid_pt(fixed_i, var_i) if layer == 0 else grid_pt(var_i, fixed_i)
                for var_i in idx_range
            ]
            clipped = _clip_polyline_to_unit_disk(raw_2d)
            if len(clipped) < 2:
                continue
            if min(math.hypot(x, y) for x, y, _ in clipped) > 0.90:
                continue

            # Insert a curved midpoint on every span longer than 0.16 in (gx, gy) so cords
            # follow the dome smoothly without polygonal tenting or clipping into the shell.
            dense = []
            for idx_p, pt in enumerate(clipped):
                dense.append((pt[0], pt[1], pt[2], False))
                if idx_p < len(clipped) - 1:
                    nxt = clipped[idx_p + 1]
                    if math.hypot(nxt[0] - pt[0], nxt[1] - pt[1]) > 0.22:
                        mx = 0.5 * (pt[0] + nxt[0])
                        my = 0.5 * (pt[1] + nxt[1])
                        dense.append((mx, my, False, True))

            pts_3d = []
            norms_3d = []
            for idx_p, (gx, gy, is_rim, is_mid) in enumerate(dense):
                p3, n3, th = map_to_helmet(gx, gy, layer, is_mid=is_mid)
                if idx_p == 0 and is_rim:
                    pt_tuck, nt_tuck = rim_tuck_point(th)
                    pts_3d.append(pt_tuck)
                    norms_3d.append(nt_tuck)
                pts_3d.append(p3)
                norms_3d.append(n3)
                if idx_p == len(dense) - 1 and is_rim:
                    pt_tuck, nt_tuck = rim_tuck_point(th)
                    pts_3d.append(pt_tuck)
                    norms_3d.append(nt_tuck)

            add_cord_ridge(bm, pts_3d, norms_3d, half_width=cord_hw, height=cord_h, mat_idx=3)

    return finalize_mesh(bm, "helmet_net", mats, bone_name="Head", smooth=True)


# ---------------------------------------------------------------------------
# Part 4: helmet_packet (Carlisle first-aid packet, own object for optional wear)
# ---------------------------------------------------------------------------
def build_helmet_packet(surf, mats):
    """Build the Carlisle canvas first-aid pouch tied flat on the front-left side under net cords."""
    bm = bmesh.new()

    # Mounted lower on the front-left / left side (well below the crown).
    pkt_u = 0.69
    pkt_th = math.radians(62.0)  # front-left side
    pkt_n = surf.normal(pkt_u, pkt_th)
    # Hug tightly against the shell/net so it sits flat rather than sticking out like a brick.
    pkt_p = surf.point(pkt_u, pkt_th, offset=net_offset(pkt_u, pkt_th) + 0.0055)

    world_up = mathutils.Vector((0.0, 0.0, 1.0))
    pkt_x = world_up.cross(pkt_n).normalized()
    pkt_y = pkt_n.cross(pkt_x).normalized()
    cant = math.radians(-6.0)
    bx = (pkt_x * math.cos(cant) + pkt_y * math.sin(cant)).normalized()
    by = (-pkt_x * math.sin(cant) + pkt_y * math.cos(cant)).normalized()
    bz = pkt_n

    rot_mat = mathutils.Matrix((
        (bx.x, by.x, bz.x, 0.0),
        (bx.y, by.y, bz.y, 0.0),
        (bx.z, by.z, bz.z, 0.0),
        (0.0, 0.0, 0.0, 1.0),
    ))
    pkt_xf = mathutils.Matrix.Translation(pkt_p) @ rot_mat

    # Compact, flat-tied khaki/tan canvas pouch (~9.4 cm W x 6.6 cm H x 1.7 cm D) curved to dome.
    pw, ph, pd = 0.094, 0.066, 0.017
    res = bmesh.ops.create_cube(
        bm,
        size=1.0,
        matrix=pkt_xf @ mathutils.Matrix.Diagonal((pw, ph, pd, 1.0)),
    )
    pkt_verts = res["verts"]
    pkt_edges = list({e for v in pkt_verts for e in v.link_edges})
    bev = bmesh.ops.bevel(
        bm,
        geom=pkt_edges,
        offset=0.0045,
        segments=1,
        affect="EDGES",
        clamp_overlap=True,
    )
    pkt_all_verts = {v for v in (list(pkt_verts) + list(bev["verts"])) if v.is_valid}
    for v in pkt_all_verts:
        local = pkt_xf.inverted() @ v.co
        # Curve both horizontally and vertically to wrap flat against the M1 dome.
        local.z -= 3.2 * (local.x ** 2) + 2.2 * (local.y ** 2)
        if local.z > 0.002:
            bulge = (
                0.0028
                * max(0.0, 1.0 - (local.x / (0.58 * pw)) ** 2)
                * max(0.0, 1.0 - (local.y / (0.58 * ph)) ** 2)
            )
            local.z += bulge
        v.co = pkt_xf @ local
    for f in bm.faces:
        if all(v in pkt_all_verts for v in f.verts):
            f.material_index = 2  # w7_webbing (khaki/tan canvas, NOT w7_white)
            f.smooth = True

    # Two vertical webbing tie-down bands wrapping snugly around the curved pouch.
    for x_off in (-0.025, 0.025):
        def z_surf(y_val):
            return -3.2 * (x_off ** 2) - 2.2 * (y_val ** 2)

        tie_local = [
            mathutils.Vector((x_off, -0.45 * ph, z_surf(-0.45 * ph) - 0.5 * pd)),
            mathutils.Vector((x_off, -0.46 * ph, z_surf(-0.46 * ph) + 0.5 * pd + 0.0008)),
            mathutils.Vector((x_off, 0.0, z_surf(0.0) + 0.5 * pd + 0.0032)),
            mathutils.Vector((x_off, 0.46 * ph, z_surf(0.46 * ph) + 0.5 * pd + 0.0008)),
            mathutils.Vector((x_off, 0.45 * ph, z_surf(0.45 * ph) - 0.5 * pd)),
        ]
        tie_pts = [pkt_xf @ p for p in tie_local]
        tie_norms = [
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, -0.9, -0.4))).normalized(),
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, -0.35, 0.94))).normalized(),
            bz,
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, 0.35, 0.94))).normalized(),
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, 0.9, -0.4))).normalized(),
        ]
        add_strap_ribbon(bm, tie_pts, tie_norms, width=0.012, thickness=0.0018, mat_idx=2, cap_ends=False)

    # Two dark OD net hold-down cords crossing continuously over the pouch and down onto the shell.
    cord_specs = [
        # (u_start, th_start_deg, y_a, y_b, u_end, th_end_deg)
        (0.73, 38.0, -0.16 * ph, 0.14 * ph, 0.65, 86.0),
        (0.56, 44.0, 0.20 * ph, -0.18 * ph, 0.80, 80.0),
    ]
    for u0, th0_d, ya, yb, u1, th1_d in cord_specs:
        th0, th1 = math.radians(th0_d), math.radians(th1_d)
        p_start = surf.point(u0, th0, offset=net_offset(u0, th0))
        n_start = surf.normal(u0, th0)
        p_end = surf.point(u1, th1, offset=net_offset(u1, th1))
        n_end = surf.normal(u1, th1)
        yc = 0.5 * (ya + yb)
        x1 = -0.38 * pw
        x2 = 0.38 * pw
        z1 = 0.5 * pd + 0.0038 - 3.2 * (x1 ** 2) - 2.2 * (ya ** 2)
        zc = 0.5 * pd + 0.0056 - 2.2 * (yc ** 2)
        z2 = 0.5 * pd + 0.0038 - 3.2 * (x2 ** 2) - 2.2 * (yb ** 2)
        p_mid1 = pkt_xf @ mathutils.Vector((x1, ya, z1))
        p_midc = pkt_xf @ mathutils.Vector((0.0, yc, zc))
        p_mid2 = pkt_xf @ mathutils.Vector((x2, yb, z2))
        add_cord_ridge(
            bm,
            [p_start, p_mid1, p_midc, p_mid2, p_end],
            [n_start, bz, bz, bz, n_end],
            half_width=0.0018,
            height=0.0024,
            mat_idx=3,
        )

    return finalize_mesh(bm, "helmet_packet", mats, bone_name="Head", smooth=True)


# ---------------------------------------------------------------------------
# Export GLB
# ---------------------------------------------------------------------------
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
    if size_kb > 300.0:
        raise SystemExit(f"GLB size exceeded 300 KB: {size_kb:.1f} KB")


# ---------------------------------------------------------------------------
# Preview rendering (helmet alone, rest-pose body, seated bowed-head check)
# ---------------------------------------------------------------------------
def style_preview_body(mesh_objs):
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
    scene.render.image_settings.quality = 86
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.24, 0.25, 0.26, 1.0)
        bg.inputs["Strength"].default_value = 0.9

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 55
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    target = mathutils.Vector((0.0, 0.0, 1.72))

    def add_light(name, loc, energy, size, color=(1.0, 0.98, 0.95)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (target - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    add_light("Key", (0.9, -1.2, 2.35), 110.0, 0.9, (1.0, 0.97, 0.92))
    add_light("Fill", (-1.1, -0.9, 1.75), 55.0, 1.2, (0.88, 0.94, 1.0))
    add_light("Rim", (-0.5, 1.2, 2.30), 95.0, 0.9, (1.0, 0.96, 0.90))
    add_light("UnderFill", (0.0, -0.8, 1.15), 25.0, 1.0, (0.95, 0.95, 0.98))
    return cam


def render_view(cam, loc, target, out_jpg, lens=55, up_axis="Y"):
    os.makedirs(os.path.dirname(out_jpg), exist_ok=True)
    cam.data.lens = lens
    cam.location = mathutils.Vector(loc)
    direction = mathutils.Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", up_axis).to_euler()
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
    """Apply proof_man.py seated angles (head bowed) and move rigid parts with their w7_bone."""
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
    src_path, out_dir, review_dir = parse_args()
    print(f"Base body source: {src_path}")

    arm, body, mesh_objs = import_base_body(src_path)
    bvh, verts = build_body_bvh(body)
    metrics = measure_head(verts, mesh_objs)

    mats = [make_material(name) for name in HELMET_MAT_NAMES]
    surf = M1Surface(metrics)

    helmet_shell = build_helmet_shell(surf, mats)
    helmet_straps = build_helmet_straps(surf, bvh, metrics, mats)
    helmet_net = build_helmet_net(surf, mats)
    helmet_packet = build_helmet_packet(surf, mats)
    helmet_objs = [helmet_shell, helmet_straps, helmet_net, helmet_packet]

    # Print shell outer dimensions for verification.
    s_coords = [helmet_shell.matrix_world @ v.co for v in helmet_shell.data.vertices]
    print(
        f"Shell dims: W={max(c.x for c in s_coords) - min(c.x for c in s_coords):.3f} m, "
        f"L={max(c.y for c in s_coords) - min(c.y for c in s_coords):.3f} m, "
        f"H={max(c.z for c in s_coords) - min(c.z for c in s_coords):.3f} m"
    )

    t_shell = tri_count(helmet_shell)
    t_straps = tri_count(helmet_straps)
    t_net = tri_count(helmet_net)
    t_packet = tri_count(helmet_packet)
    t_tot = t_shell + t_straps + t_net + t_packet
    print(
        f"Triangles: helmet_shell={t_shell}, helmet_straps={t_straps}, "
        f"helmet_net={t_net}, helmet_packet={t_packet}, TOTAL={t_tot} (budget <= {TRI_BUDGET})"
    )
    if t_tot > TRI_BUDGET:
        raise SystemExit(f"Triangle budget exceeded: {t_tot} > {TRI_BUDGET}")

    export_glb(helmet_objs, os.path.join(out_dir, "helmet.glb"))

    # Setup studio and render previews.
    style_preview_body(mesh_objs)
    cam = setup_render_studio()
    center_h = (0.0, surf.cy_rim, 1.71)

    # 1. Helmet alone: front, side, top, back (hide body meshes).
    for o in mesh_objs:
        o.hide_render = True
    render_view(cam, (0.0, -0.74, 1.72), center_h, os.path.join(review_dir, "helmet-front.jpg"), lens=60)
    render_view(cam, (-0.74, surf.cy_rim, 1.72), center_h, os.path.join(review_dir, "helmet-side.jpg"), lens=60)
    render_view(cam, (0.0, surf.cy_rim - 0.001, 2.42), (0.0, surf.cy_rim, 1.75), os.path.join(review_dir, "helmet-top.jpg"), lens=60, up_axis="Y")
    render_view(cam, (0.0, 0.74, 1.72), center_h, os.path.join(review_dir, "helmet-back.jpg"), lens=60)

    # 2. Helmet on the rest-pose body's head: front 3/4 and side.
    for o in mesh_objs:
        o.hide_render = False
    head_target = (0.0, 0.0, 1.71)
    render_view(cam, (0.50, -0.68, 1.77), head_target, os.path.join(review_dir, "rest-front34.jpg"), lens=60)
    render_view(cam, (-0.76, 0.00, 1.72), head_target, os.path.join(review_dir, "rest-side.jpg"), lens=60)

    # 3. Seated check with head bowed (proof_man.py seated angles).
    pose_seated_and_move_rigid(arm, helmet_objs)
    pb_head = arm.pose.bones["Head"]
    head_pose_pos = arm.matrix_world @ pb_head.head
    seated_target = (0.0, head_pose_pos.y - 0.04, head_pose_pos.z - 0.08)
    render_view(
        cam,
        (0.75, head_pose_pos.y - 0.95, head_pose_pos.z + 0.10),
        seated_target,
        os.path.join(review_dir, "seated-check.jpg"),
        lens=50,
    )

    print(f"Done in {time.time() - t0:.2f}s (total tris = {t_tot})")


if __name__ == "__main__":
    main()

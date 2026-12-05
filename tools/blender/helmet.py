"""Build the WWII US M1C paratrooper helmet (shell, liner, A-yoke & chin cup, net, scrim, first-aid packet).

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
PALETTE = {
    "w7_helmet": ("#3c3f2e", 0.95, 0.0),
    "w7_leather": ("#4a2f1d", 0.70, 0.0),
    "w7_webbing": ("#6b6646", 0.90, 0.0),
    "w7_net": ("#4a4a33", 0.95, 0.0),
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
        default=os.path.join(repo_root, "review", "NEON-022"),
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

    # Chin cup center landmark.
    cup_y_front = chin_front.y - 0.005      # clears chin front snugly by ~4-5 mm
    cup_z_bot = chin_bot.z - 0.005          # clears chin bottom by ~5 mm

    # 1. Left & Right M1C A-yoke straps (material 2 = w7_webbing) + junction buckles.
    for sgn in (1.0, -1.0):
        # A-yoke front leg: from inside liner ahead of ear down to junction below ear.
        junc = mathutils.Vector((sgn * 0.074, -0.002, 1.638))
        junc = push_outside_body(junc, bvh, min_clear=0.006, bias_dir=mathutils.Vector((sgn, -0.2, 0.0)))

        front_raw = [
            mathutils.Vector((sgn * 0.088, -0.026, 1.712)),
            mathutils.Vector((sgn * 0.082, -0.015, 1.676)),
            junc,
        ]
        front_pts = [
            push_outside_body(p, bvh, min_clear=0.005, bias_dir=mathutils.Vector((sgn, -0.25, 0.0)))
            for p in front_raw
        ]
        front_norms = [mathutils.Vector((sgn, -0.22, 0.0)).normalized() for _ in front_pts]
        add_strap_ribbon(bm, front_pts, front_norms, width=0.017, thickness=0.0026, mat_idx=2, cap_ends=False)

        # A-yoke rear leg: from inside liner behind ear, clearing earlobe cleanly, to junction.
        rear_raw = [
            mathutils.Vector((sgn * 0.092, 0.048, 1.696)),
            mathutils.Vector((sgn * 0.085, 0.024, 1.664)),
            junc,
        ]
        rear_pts = [
            push_outside_body(p, bvh, min_clear=0.006, bias_dir=mathutils.Vector((sgn, 0.25, 0.0)))
            for p in rear_raw
        ]
        rear_norms = [mathutils.Vector((sgn, 0.18, 0.0)).normalized() for _ in rear_pts]
        add_strap_ribbon(bm, rear_pts, rear_norms, width=0.017, thickness=0.0026, mat_idx=2, cap_ends=False)

        # Small buckle/snap block at A-yoke junction (adds distinct M1C detail).
        add_box(
            bm,
            junc + mathutils.Vector((sgn * 0.002, 0.0, -0.002)),
            (0.005, 0.020, 0.014),
            rot_euler=(0.0, 0.0, sgn * 0.15),
            mat_idx=0,  # dark metal/helmet tone
        )

        # Lower chinstrap leg from junction forward along jawline to leather chin cup.
        low_raw = [
            junc,
            mathutils.Vector((sgn * 0.066, -0.032, 1.610)),
            mathutils.Vector((sgn * 0.046, -0.060, 1.592)),
            mathutils.Vector((sgn * 0.030, cup_y_front + 0.014, cup_z_bot + 0.016)),
        ]
        low_pts = [
            push_outside_body(p, bvh, min_clear=0.005, bias_dir=mathutils.Vector((sgn * 0.8, -0.5, -0.2)))
            for p in low_raw
        ]
        low_norms = [
            mathutils.Vector((sgn * 0.9, -0.35, -0.15)).normalized(),
            mathutils.Vector((sgn * 0.85, -0.45, -0.22)).normalized(),
            mathutils.Vector((sgn * 0.72, -0.60, -0.30)).normalized(),
            mathutils.Vector((sgn * 0.55, -0.75, -0.35)).normalized(),
        ]
        add_strap_ribbon(bm, low_pts, low_norms, width=0.017, thickness=0.0026, mat_idx=2, cap_ends=False)

    # 2. Leather chin cup (material 1 = w7_leather) cupping under and around front of chin.
    # Parametric saddle/cup: u_ang across chin (-1..+1), v_ang from front lip under to bottom-back.
    n_u = 6
    n_v = 3
    cup_outer = []
    cup_inner = []
    cup_center = mathutils.Vector((0.0, cup_y_front + 0.034, cup_z_bot + 0.030))
    for iv in range(n_v + 1):
        vf = iv / n_v  # 0 = upper front lip on chin, 1 = underside behind chin tip
        # Angle from forward (-Y) down toward bottom (-Z) and slightly back (+Y).
        elev = math.radians(-18.0 + vf * 112.0)  # -18 deg (up-front) to +94 deg (underneath)
        row_o = []
        row_i = []
        for iu in range(n_u + 1):
            uf = -1.0 + 2.0 * (iu / n_u)  # -1 (right) to +1 (left)
            az = uf * math.radians(64.0)
            # Width tapers slightly underneath and flares gently to meet the chinstraps at sides.
            rx = 0.040
            ry = 0.036
            rz = 0.032
            dir_v = mathutils.Vector((
                math.sin(az) * math.cos(elev * 0.45),
                -math.cos(az) * math.cos(elev),
                -math.sin(elev),
            ))
            p_raw = cup_center + mathutils.Vector((dir_v.x * rx, dir_v.y * ry, dir_v.z * rz))
            p_in = push_outside_body(p_raw, bvh, min_clear=0.0045, bias_dir=dir_v)
            p_out = p_in + dir_v.normalized() * 0.0035
            row_o.append(bm.verts.new(p_out))
            row_i.append(bm.verts.new(p_in))
        cup_outer.append(row_o)
        cup_inner.append(row_i)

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

    # Stitch chin cup perimeter edges so it has solid 3.5 mm leather thickness.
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

    # 3. Shell's own chinstrap buckled cleanly around the rear skirt of the steel pot
    #    (classic paratrooper stowage while wearing the M1C liner A-yoke & chin cup).
    rear_thetas = [math.radians(a) for a in range(96, 265, 14)]
    rear_strap_pts = [surf.point(0.93, th, offset=0.0045) for th in rear_thetas]
    rear_strap_norms = [surf.normal(0.93, th) for th in rear_thetas]
    add_strap_ribbon(bm, rear_strap_pts, rear_strap_norms, width=0.018, thickness=0.0028, mat_idx=2, cap_ends=True)

    # Small rear buckle centered on the stowed shell chinstrap.
    p_bk = surf.point(0.93, math.pi, offset=0.0068)
    add_box(bm, p_bk, (0.022, 0.006, 0.021), rot_euler=(0.0, 0.0, 0.0), mat_idx=0)

    return finalize_mesh(bm, "helmet_straps", mats, bone_name="Head", smooth=True)


# ---------------------------------------------------------------------------
# Part 3: helmet_net (perforated lumpy net + elastic band + scrim + first-aid packet)
# ---------------------------------------------------------------------------
def net_offset(u, theta):
    """Organic lumpy offset so the 16-segment net chords stay 5-8 mm outside the steel shell."""
    lump = (
        0.0078
        + 0.0018 * math.sin(5.0 * theta + 4.5 * u)
        + 0.0011 * math.cos(7.0 * theta - 3.0 * u)
    )
    if u > 0.84:
        t = (u - 0.84) / 0.16
        lump = lump * (1.0 - 0.28 * t)
    return lump


def build_helmet_net(surf, mats):
    bm = bmesh.new()

    # 1. Perforated 3D net lattice (material 3 = w7_net)
    # 16 azimuth segments keeps chord sag ~2.3 mm so every net strand stays 5-8 mm outside the shell.
    n_az = 16
    u_net = [0.22, 0.44, 0.66, 0.89]
    net_rings = []
    for r_i, u in enumerate(u_net):
        # Half-step stagger on alternate rings creates an authentic diamond-like woven mesh.
        twist = (math.pi / n_az) * (r_i % 2) + 0.04 * math.sin(r_i * 1.7)
        ring = []
        for i in range(n_az):
            th = 2.0 * math.pi * i / n_az + twist
            off = net_offset(u, th)
            ring.append(bm.verts.new(surf.point(u, th, offset=off)))
        net_rings.append(ring)

    # Side bands: 3 bands x 16 = 48 quads (wound strictly outward!).
    net_quads = []
    for r_idx in range(len(net_rings) - 1):
        r0 = net_rings[r_idx]
        r1 = net_rings[r_idx + 1]
        for i in range(n_az):
            ni = (i + 1) % n_az
            f = bm.faces.new((r0[ni], r0[i], r1[i], r1[ni]))
            f.material_index = 3
            net_quads.append(f)

    # Crown net ring: 8 quads meeting at crown apex (wound strictly outward!).
    v_top = bm.verts.new(surf.point(0.0, 0.0, offset=0.0088))
    crown_faces = []
    for i in range(0, n_az, 2):
        i1 = (i + 1) % n_az
        i2 = (i + 2) % n_az
        f = bm.faces.new((v_top, net_rings[0][i], net_rings[0][i1], net_rings[0][i2]))
        f.material_index = 3
        crown_faces.append(f)

    # CRITICAL: update face normals before inset_individual so inset thickness and depth work!
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()

    # Perforate every quad: inset and delete the inner center face -> real open net windows
    # showing the darker w7_helmet steel pot underneath.
    all_net_faces = net_quads + crown_faces
    bmesh.ops.inset_individual(
        bm,
        faces=all_net_faces,
        thickness=0.0055,
        depth=-0.0015,
        use_even_offset=True,
    )
    bmesh.ops.delete(bm, geom=all_net_faces, context="FACES_ONLY")

    for f in bm.faces:
        f.material_index = 3
        f.smooth = False

    # 2. Narrow elastic band around the lower net (material 0 = w7_helmet dark rubber tone).
    band_n = 24
    band_thetas = [2.0 * math.pi * i / band_n for i in range(band_n)]
    u_band = 0.85
    band_top = []
    band_bot = []
    for th in band_thetas:
        off = net_offset(u_band, th) + 0.0010
        band_top.append(bm.verts.new(surf.point(u_band - 0.024, th, offset=off)))
        band_bot.append(bm.verts.new(surf.point(u_band + 0.024, th, offset=off)))
    for i in range(band_n):
        ni = (i + 1) % band_n
        f = bm.faces.new((band_top[ni], band_top[i], band_bot[i], band_bot[ni]))
        f.material_index = 0
        f.smooth = True

    # 3. Short folded burlap scrim strips tucked cleanly into the net (sampled on the curved
    #    shell surface so both ends tuck under the net and only the folded middle pops out).
    scrim_specs = [
        # (u, theta_deg, du, dth_deg, width, arch_height, mat_idx)
        (0.28, -52.0, 0.14, 24.0, 0.019, 0.009, 2),    # upper right-front
        (0.54, -95.0, 0.12, -26.0, 0.020, 0.010, 2),   # right side
        (0.32, 132.0, 0.14, 25.0, 0.019, 0.009, 2),    # upper left-rear
        (0.56, 174.0, 0.10, -28.0, 0.019, 0.009, 2),   # rear
        (0.46, -142.0, 0.13, 22.0, 0.019, 0.009, 2),   # right-rear
        (0.60, 95.0, 0.11, 24.0, 0.018, 0.008, 2),     # left side behind packet
    ]
    for u_c, th_c_deg, du_s, dth_deg, width, arch, m_idx in scrim_specs:
        th_c = math.radians(th_c_deg)
        dth = math.radians(dth_deg)
        # 4 stations along the curved shell: ends tucked under net, middle bowing outward.
        stations = (-0.5, -0.17, 0.17, 0.5)
        lifts = (-0.003, arch, arch * 0.85, -0.003)
        twists = (0.0, 0.22, -0.18, 0.05)

        pts = []
        norms = []
        for st, lf in zip(stations, lifts):
            ui = max(0.05, min(0.92, u_c + st * du_s))
            thi = th_c + st * dth
            off = net_offset(ui, thi) + lf
            pts.append(surf.point(ui, thi, offset=off))
            norms.append(surf.normal(ui, thi))

        rows = []
        for idx, (c, n0, tw) in enumerate(zip(pts, norms, twists)):
            if idx == 0:
                tang = (pts[1] - pts[0]).normalized()
            elif idx == len(pts) - 1:
                tang = (pts[-1] - pts[-2]).normalized()
            else:
                tang = (pts[idx + 1] - pts[idx - 1]).normalized()
            s_vec = n0.cross(tang).normalized()
            w_dir = (s_vec * math.cos(tw) + n0 * math.sin(tw)).normalized()
            v_l = bm.verts.new(c - w_dir * (0.5 * width))
            v_r = bm.verts.new(c + w_dir * (0.5 * width))
            rows.append((v_l, v_r))
        for k in range(len(rows) - 1):
            f = bm.faces.new((rows[k][0], rows[k][1], rows[k + 1][1], rows[k + 1][0]))
            f.material_index = m_idx
            f.smooth = False

    # 4. Parachute First-Aid Packet tied to the net at front-left (classic D-Day position).
    #    Body in w7_white (slot 4), two vertical tie-down webbing straps in w7_webbing (slot 2).
    pkt_u = 0.49
    pkt_th = math.radians(32.0)  # front-left, tucked neatly on the upper brow/side
    pkt_n = surf.normal(pkt_u, pkt_th)
    pkt_p = surf.point(pkt_u, pkt_th, offset=net_offset(pkt_u, pkt_th) + 0.009)

    world_up = mathutils.Vector((0.0, 0.0, 1.0))
    pkt_x = world_up.cross(pkt_n).normalized()
    pkt_y = pkt_n.cross(pkt_x).normalized()
    cant = math.radians(-7.0)
    bx = (pkt_x * math.cos(cant) + pkt_y * math.sin(cant)).normalized()
    by = (-pkt_x * math.sin(cant) + pkt_y * math.cos(cant)).normalized()
    bz = pkt_n

    rot_mat = mathutils.Matrix((
        (bx.x, by.x, bz.x, 0.0),
        (bx.y, by.y, bz.y, 0.0),
        (bx.z, by.z, bz.z, 0.0),
        (0.0, 0.0, 0.0, 1.0),
    ))
    trans_mat = mathutils.Matrix.Translation(pkt_p)
    pkt_xf = trans_mat @ rot_mat

    # Pillowed rectangular canvas pouch (~9.0 cm W x 6.5 cm H x 2.2 cm D) with beveled edges.
    pw, ph, pd = 0.090, 0.065, 0.022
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
        offset=0.006,
        segments=1,
        affect="EDGES",
        clamp_overlap=True,
    )
    pkt_all_verts = {v for v in (list(pkt_verts) + list(bev["verts"])) if v.is_valid}
    for v in pkt_all_verts:
        local = pkt_xf.inverted() @ v.co
        local.z -= 1.4 * (local.x ** 2)
        if local.z > 0.004:
            bulge = 0.0035 * max(0.0, 1.0 - (local.x / (0.55 * pw)) ** 2) * max(0.0, 1.0 - (local.y / (0.55 * ph)) ** 2)
            local.z += bulge
        v.co = pkt_xf @ local
    for f in bm.faces:
        if all(v in pkt_all_verts for v in f.verts):
            f.material_index = 4  # w7_white
            f.smooth = True

    # Two webbing tie-down bands wrapping vertically around the packet and tucking into the net.
    for x_off in (-0.025, 0.025):
        tie_local = [
            mathutils.Vector((x_off, -0.48 * ph, -0.5 * pd - 0.004)),
            mathutils.Vector((x_off, -0.50 * ph - 0.001, 0.0)),
            mathutils.Vector((x_off, -0.42 * ph, 0.5 * pd + 0.003)),
            mathutils.Vector((x_off, 0.0, 0.5 * pd + 0.005)),
            mathutils.Vector((x_off, 0.42 * ph, 0.5 * pd + 0.003)),
            mathutils.Vector((x_off, 0.50 * ph + 0.001, 0.0)),
            mathutils.Vector((x_off, 0.48 * ph, -0.5 * pd - 0.004)),
        ]
        tie_pts = [pkt_xf @ p for p in tie_local]
        tie_norms = [
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, -0.5, -0.85))).normalized(),
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, -1.0, 0.0))).normalized(),
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, -0.4, 0.9))).normalized(),
            bz,
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, 0.4, 0.9))).normalized(),
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, 1.0, 0.0))).normalized(),
            (rot_mat.to_3x3() @ mathutils.Vector((0.0, 0.5, -0.85))).normalized(),
        ]
        add_strap_ribbon(bm, tie_pts, tie_norms, width=0.014, thickness=0.0022, mat_idx=2, cap_ends=False)

    return finalize_mesh(bm, "helmet_net", mats, bone_name="Head", smooth=False)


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
    helmet_objs = [helmet_shell, helmet_straps, helmet_net]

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
    t_tot = t_shell + t_straps + t_net
    print(
        f"Triangles: helmet_shell={t_shell}, helmet_straps={t_straps}, "
        f"helmet_net={t_net}, TOTAL={t_tot} (budget <= {TRI_BUDGET})"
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

"""Build carried paratrooper gear parts (NEON-024) fitted to the rest-pose base body.

Usage (one command, headless):
  blender --background --python tools/blender/gear.py -- [--src <base_model>] [--out <dir>] [--review <dir>]

Outputs:
  <out>/gear.glb                  Draco-compressed GLB containing 8 separate mesh objects
                                  with `w7_bone` custom properties (glTF extras) and
                                  exact palette materials from tools/blender/README.md.
  <review>/items-sheet.jpg        All 8 items rendered individually on grey, labelled.
  <review>/rest-front34.jpg       All items on rest-pose body, front 3/4 (1024x768).
  <review>/rest-side-left.jpg     All items on rest-pose body, left side (1024x768).
  <review>/rest-side-right.jpg    All items on rest-pose body, right side (1024x768).
  <review>/rest-back.jpg          All items on rest-pose body, back (1024x768).
  <review>/seated-check.jpg       Seated check using proof_man.py angles (1024x768).
"""

import argparse
import glob
import math
import os
import sys
import tempfile
import time

import bmesh
import bpy
import mathutils
from mathutils import Euler, Matrix, Vector


# ---------------------------------------------------------------------------
# Material palette (exact names & values from tools/blender/README.md)
# ---------------------------------------------------------------------------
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


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), 1.0)


def get_material(name):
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


# ---------------------------------------------------------------------------
# CLI & source discovery
# ---------------------------------------------------------------------------
def find_default_base_model():
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    search_dirs = [
        os.path.join(repo_root, "tools", "blender", "sources", "quaternius"),
        os.path.join(repo_root, "tools", "blender", "sources"),
        os.path.expanduser("~/w7-sources"),
    ]
    candidates = []
    for root in search_dirs:
        if not os.path.isdir(root):
            continue
        for ext in ("*.gltf", "*.glb", "*.fbx"):
            for path in glob.glob(os.path.join(root, "**", ext), recursive=True):
                base = os.path.basename(path).lower()
                if "male_fullbody" in base and "female" not in base:
                    candidates.append(path)
    if not candidates:
        raise SystemExit(
            "No *Male_FullBody* base model found in tools/blender/sources/ or ~/w7-sources/. "
            "Pass --src <path>."
        )
    # Prefer regular male over Superhero if present, and glTF/GLB over FBX.
    def score(p):
        b = os.path.basename(p).lower()
        return (
            0 if "superhero" not in b else 1,
            0 if b.endswith((".gltf", ".glb")) else 1,
            len(p),
        )

    candidates.sort(key=score)
    return candidates[0]


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1 :] if "--" in argv else []
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    ap = argparse.ArgumentParser(description="Build NEON-024 carried gear GLB.")
    ap.add_argument("--src", default=None, help="Path to Quaternius Male_FullBody base model")
    ap.add_argument("--out", default=os.path.join(repo_root, "assets", "men", "parts"))
    ap.add_argument("--review", default=os.path.join(repo_root, "review", "NEON-024"))
    ap.add_argument("--no-render", action="store_true", help="Skip preview renders")
    ns = ap.parse_args(args)
    if not ns.src:
        ns.src = find_default_base_model()
    return os.path.abspath(ns.src), os.path.abspath(ns.out), os.path.abspath(ns.review), ns.no_render


# ---------------------------------------------------------------------------
# Base body import & parametric measurement
# ---------------------------------------------------------------------------
def import_base_body(src_path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    lo = src_path.lower()
    if lo.endswith((".gltf", ".glb")):
        bpy.ops.import_scene.gltf(filepath=src_path)
    elif lo.endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=src_path)
    else:
        raise SystemExit(f"Unsupported base model format: {src_path}")

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise SystemExit("No armature found in base model.")

    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    for o in list(bpy.data.objects):
        if o is not arm and o not in mesh_objs:
            bpy.data.objects.remove(o, do_unlink=True)

    # Clear imported textures/materials; assign neutral palette preview mats to base body.
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)

    mat_suit = get_material("w7_suit")
    mat_skin = get_material("w7_skin")
    mat_boot = get_material("w7_leather")
    for obj in mesh_objs:
        assign_preview_body_mats(obj, mat_suit, mat_skin, mat_boot)

    body = max(mesh_objs, key=lambda o: len(o.data.vertices))
    return arm, mesh_objs, body


def assign_preview_body_mats(mesh_obj, mat_suit, mat_skin, mat_boot):
    mesh = mesh_obj.data
    mesh.materials.clear()
    mesh.materials.append(mat_suit)
    mesh.materials.append(mat_skin)
    mesh.materials.append(mat_boot)
    if mesh_obj.name.lower() in ("eyes", "eyebrows"):
        for p in mesh.polygons:
            p.material_index = 2
        return
    vg_names = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
    head_bones = {"Head", "head"}
    neck_bones = {"neck_01", "neck"}
    hand_keys = ("hand_", "thumb", "index", "middle", "ring", "pinky", "finger")
    foot_bones = {"foot_l", "foot_r", "ball_l", "ball_r", "ball_leaf_l", "ball_leaf_r"}
    calf_bones = {"calf_l", "calf_r"}
    vb, vz = {}, {}
    for v in mesh.vertices:
        vz[v.index] = v.co.z
        bn, bw = "", -1.0
        for g in v.groups:
            if g.weight > bw:
                bw = g.weight
                bn = vg_names.get(g.group, "")
        vb[v.index] = bn
    for p in mesh.polygons:
        c = {0: 0, 1: 0, 2: 0}
        for vi in p.vertices:
            b = vb.get(vi, "")
            z = vz.get(vi, 0.0)
            bl = b.lower()
            if b in head_bones or (b in neck_bones and z > 1.545) or any(k in bl for k in hand_keys):
                c[1] += 1
            elif b in foot_bones or (b in calf_bones and z < 0.25):
                c[2] += 1
            else:
                c[0] += 1
        p.material_index = max(c, key=c.get)


def measure_body(arm, body):
    """Measure key cross-sections on the imported rest-pose body so gear adapts to any base mesh."""
    verts = [body.matrix_world @ v.co for v in body.data.vertices]

    def bounds(z0, z1, x0=-1.0, x1=1.0):
        pts = [v for v in verts if z0 <= v.z <= z1 and x0 <= v.x <= x1]
        return {
            "xmin": min(v.x for v in pts),
            "xmax": max(v.x for v in pts),
            "ymin": min(v.y for v in pts),
            "ymax": max(v.y for v in pts),
            "zmin": min(v.z for v in pts),
            "zmax": max(v.z for v in pts),
        }

    def bone_pts(name):
        b = arm.data.bones[name]
        return (arm.matrix_world @ b.head_local, arm.matrix_world @ b.tail_local)

    # Sample waist radial contour (24 angles) around Z = waist_z so belt hugs the body cleanly.
    waist_b = bounds(1.01, 1.09, -0.25, 0.25)
    waist_z = 0.5 * (waist_b["zmin"] + waist_b["zmax"])
    waist_cy = 0.5 * (waist_b["ymin"] + waist_b["ymax"])

    def radial_profile(z0, z1, cx, cy, x0=-1.0, x1=1.0, n_bins=24):
        pts = [v for v in verts if z0 <= v.z <= z1 and x0 <= v.x <= x1]
        radii = []
        for i in range(n_bins):
            ang = 2.0 * math.pi * i / n_bins
            half = math.pi / n_bins * 1.4
            best = 0.0
            for v in pts:
                a = math.atan2(v.y - cy, v.x - cx)
                d = (a - ang + math.pi) % (2.0 * math.pi) - math.pi
                if abs(d) <= half:
                    r = math.hypot(v.x - cx, v.y - cy)
                    if r > best:
                        best = r
            radii.append(best)
        # Smooth slightly to avoid local mesh bumps.
        sm = []
        for i in range(n_bins):
            sm.append(0.25 * radii[(i - 1) % n_bins] + 0.5 * radii[i] + 0.25 * radii[(i + 1) % n_bins])
        return sm

    thigh_l_head, thigh_l_tail = bone_pts("thigh_l")
    calf_r_head, calf_r_tail = bone_pts("calf_r")

    return {
        "chest": bounds(1.25, 1.38, -0.24, 0.24),
        "belly": bounds(1.10, 1.25, -0.24, 0.24),
        "waist": waist_b,
        "waist_z": waist_z,
        "waist_cy": waist_cy,
        "waist_profile": radial_profile(1.00, 1.10, 0.0, waist_cy, -0.25, 0.25, 24),
        "hips": bounds(0.92, 1.02, -0.25, 0.25),
        "thigh_l": bounds(0.68, 0.84, 0.0, 0.30),
        "thigh_l_bone": (thigh_l_head, thigh_l_tail),
        "calf_r": bounds(0.22, 0.44, -0.30, 0.0),
        "calf_r_bone": (calf_r_head, calf_r_tail),
        "radial_profile": radial_profile,
        "verts": verts,
    }


# ---------------------------------------------------------------------------
# BMesh geometry primitives (clean, solid, low-poly, smooth-friendly)
# ---------------------------------------------------------------------------
class PartBuilder:
    """Builds a single multi-material mesh object with clean geometry and tracked materials."""

    def __init__(self, name, w7_bone):
        self.name = name
        self.w7_bone = w7_bone
        self.bm = bmesh.new()
        self.mat_list = []

    def mat_idx(self, mat_name):
        if mat_name not in self.mat_list:
            self.mat_list.append(mat_name)
        return self.mat_list.index(mat_name)

    def _tag_faces(self, faces, mat_name, smooth=True):
        idx = self.mat_idx(mat_name)
        for f in faces:
            f.material_index = idx
            f.smooth = smooth

    def add_box(self, size, xform=Matrix.Identity(4), mat="w7_canvas", bevel=0.0, segments=1, smooth=True):
        sx, sy, sz = size
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = ret["verts"]
        for v in verts:
            v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
        edges = list({e for v in verts for e in v.link_edges})
        if bevel > 0.0:
            bev = bmesh.ops.bevel(
                self.bm,
                geom=edges,
                offset=bevel,
                offset_type="OFFSET",
                segments=segments,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
            verts = [v for v in verts if v.is_valid] + [v for v in bev["verts"] if v.is_valid]
            verts = list(set(verts))
        for v in verts:
            v.co = xform @ v.co
        faces = list({f for v in verts for f in v.link_faces if f.is_valid})
        self._tag_faces(faces, mat, smooth=smooth)
        return verts

    def add_cylinder(self, r1, r2, depth, segs=12, xform=Matrix.Identity(4), mat="w7_metal", smooth=True):
        ret = bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=r1,
            radius2=r2,
            depth=depth,
        )
        verts = ret["verts"]
        for v in verts:
            v.co = xform @ v.co
        faces = list({f for v in verts for f in v.link_faces})
        self._tag_faces(faces, mat, smooth=smooth)
        return verts

    def add_loft(self, rings, xform=Matrix.Identity(4), mat="w7_canvas", cap_start=True, cap_end=True, smooth=True):
        """Loft a list of closed 3D point rings (each same length) into a watertight solid."""
        n = len(rings[0])
        bm_rings = [[self.bm.verts.new(xform @ Vector(p)) for p in ring] for ring in rings]
        faces = []
        for r0, r1 in zip(bm_rings[:-1], bm_rings[1:]):
            for i in range(n):
                j = (i + 1) % n
                faces.append(self.bm.faces.new((r0[i], r0[j], r1[j], r1[i])))
        if cap_start:
            faces.append(self.bm.faces.new(list(reversed(bm_rings[0]))))
        if cap_end:
            faces.append(self.bm.faces.new(bm_rings[-1]))
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        self._tag_faces(faces, mat, smooth=smooth)
        return [v for r in bm_rings for v in r]

    def add_band(self, center_pts, half_h, thick, xform=Matrix.Identity(4), mat="w7_webbing", smooth=True):
        """Build a closed 3D strap/band with real thickness following a closed loop of 2D/3D points."""
        n = len(center_pts)
        # Compute outward normal in XY for each point.
        inner_bot, inner_top, outer_bot, outer_top = [], [], [], []
        for i in range(n):
            p_prev = Vector(center_pts[(i - 1) % n])
            p_curr = Vector(center_pts[i])
            p_next = Vector(center_pts[(i + 1) % n])
            tang = (p_next - p_prev)
            tang.z = 0.0
            if tang.length < 1e-6:
                tang = Vector((1, 0, 0))
            tang.normalize()
            out = Vector((tang.y, -tang.x, 0.0)).normalized()
            # Ensure outward points away from ring centroid.
            centroid = sum((Vector(p) for p in center_pts), Vector()) / n
            if out.dot(p_curr - centroid) < 0:
                out = -out
            inner_bot.append(self.bm.verts.new(xform @ (p_curr + Vector((0, 0, -half_h)))))
            inner_top.append(self.bm.verts.new(xform @ (p_curr + Vector((0, 0, +half_h)))))
            outer_bot.append(self.bm.verts.new(xform @ (p_curr + out * thick + Vector((0, 0, -half_h)))))
            outer_top.append(self.bm.verts.new(xform @ (p_curr + out * thick + Vector((0, 0, +half_h)))))

        faces = []
        for i in range(n):
            j = (i + 1) % n
            faces.append(self.bm.faces.new((outer_bot[i], outer_bot[j], outer_top[j], outer_top[i])))
            faces.append(self.bm.faces.new((inner_top[i], inner_top[j], inner_bot[j], inner_bot[i])))
            faces.append(self.bm.faces.new((inner_top[i], outer_top[i], outer_top[j], inner_top[j])))
            faces.append(self.bm.faces.new((outer_bot[i], inner_bot[i], inner_bot[j], outer_bot[j])))
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        self._tag_faces(faces, mat, smooth=smooth)

    def add_tube(self, path_pts, radius, segs=6, xform=Matrix.Identity(4), mat="w7_metal", closed=False, smooth=True):
        """Sweep a circular cross-section along a 3D polyline."""
        rings = []
        pts = [Vector(p) for p in path_pts]
        m = len(pts)
        for i, p in enumerate(pts):
            if i == 0:
                t = (pts[1] - pts[0]).normalized()
            elif i == m - 1:
                t = (pts[-1] - pts[-2]).normalized()
            else:
                t = (pts[i + 1] - pts[i - 1]).normalized()
            up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            b1 = t.cross(up).normalized()
            b2 = t.cross(b1).normalized()
            ring = []
            for k in range(segs):
                a = 2.0 * math.pi * k / segs
                ring.append(p + (b1 * math.cos(a) + b2 * math.sin(a)) * radius)
            rings.append(ring)
        if closed:
            rings.append(rings[0])
            return self.add_loft(rings, xform=xform, mat=mat, cap_start=False, cap_end=False, smooth=smooth)
        return self.add_loft(rings, xform=xform, mat=mat, cap_start=True, cap_end=True, smooth=smooth)

    def finalize(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name + "_Mesh")
        self.bm.to_mesh(mesh)
        self.bm.free()
        for mat_name in self.mat_list:
            mesh.materials.append(get_material(mat_name))
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj["w7_bone"] = self.w7_bone
        return obj


def rounded_rect_ring(w, d, z, r_corner=0.015, bulge=0.0):
    """8-point rounded rectangle ring in XY at height z (low-poly, smooth silhouette)."""
    hw, hd = w * 0.5, d * 0.5
    rc = min(r_corner, hw * 0.45, hd * 0.45)
    pts = [
        (hw, hd - rc),
        (hw - rc, hd),
        (-hw + rc, hd),
        (-hw, hd - rc),
        (-hw, -hd + rc),
        (-hw + rc, -hd),
        (hw - rc, -hd),
        (hw, -hd + rc),
    ]
    out = []
    for x, y in pts:
        if bulge != 0.0:
            y += bulge * (1.0 - (x / max(hw, 1e-4)) ** 2) * (1.0 if y >= 0 else -1.0)
        out.append((x, y, z))
    return out


# ---------------------------------------------------------------------------
# 1. gear_griswold (spine_01) — Padded M1 Garand Griswold container
# ---------------------------------------------------------------------------
def build_griswold(info):
    pb = PartBuilder("gear_griswold", "spine_01")

    # Local space: Z along length (-0.23..+0.23 = 46 cm), X across width (~15 cm), Y thickness (~6 cm).
    # Lumpy padded canvas valise: wider buttstock/receiver section at bottom, narrower barrel section at top.
    sections = [
        (-0.23, 0.105, 0.032, 0.000),
        (-0.19, 0.148, 0.054, 0.004),
        (-0.09, 0.156, 0.058, 0.005),  # buttstock & receiver bulge
        (+0.02, 0.144, 0.056, 0.004),
        (+0.13, 0.124, 0.048, 0.004),  # barrel / handguard pocket
        (+0.23, 0.088, 0.026, 0.000),
    ]
    rings = [rounded_rect_ring(w, d, z, r_corner=0.015, bulge=b) for z, w, d, b in sections]
    pb.add_loft(rings, mat="w7_canvas", smooth=True)

    # Top folded closure flap.
    pb.add_box(
        (0.092, 0.040, 0.044),
        xform=Matrix.Translation((0.0, -0.004, 0.214)) @ Matrix.Rotation(math.radians(8), 4, "X"),
        mat="w7_canvas",
    )

    # Two horizontal webbing cinch straps around the valise + metal buckles on outer face (-Y).
    for sz, sw, sd in ((-0.09, 0.162, 0.064), (+0.09, 0.136, 0.056)):
        strap_ring = rounded_rect_ring(sw, sd, sz, r_corner=0.014)
        pb.add_band(strap_ring, half_h=0.013, thick=0.0045, mat="w7_webbing")
        pb.add_box(
            (0.024, 0.009, 0.028),
            xform=Matrix.Translation((0.0, -sd * 0.5 - 0.005, sz)),
            mat="w7_metal",
        )

    # Carry webbing handle + sling strap stubs at top & bottom.
    pb.add_box((0.018, 0.009, 0.10), xform=Matrix.Translation((0.0, -0.032, -0.01)), mat="w7_webbing")
    pb.add_box((0.024, 0.007, 0.06), xform=Matrix.Translation((0.0, +0.014, +0.22)), mat="w7_webbing")
    pb.add_box((0.024, 0.007, 0.05), xform=Matrix.Translation((0.0, +0.014, -0.22)), mat="w7_webbing")

    # Left side (+X), flat against the left flank, top tucked under the reserve's left edge,
    # running down along the left side to the left hip (above seat pan, clearing left arm & gasmask).
    side_x = max(info["belly"]["xmax"], info["hips"]["xmax"]) + 0.048
    pos = Vector((side_x, -0.105, 1.095))
    rot = Euler((math.radians(-6), math.radians(0), math.radians(82)), "XYZ").to_matrix().to_4x4()
    xform = Matrix.Translation(pos) @ rot
    for v in pb.bm.verts:
        v.co = xform @ v.co

    return pb.finalize()


# ---------------------------------------------------------------------------
# 2. gear_carbine (spine_01) — Folding-stock M1A1 carbine in canvas scabbard
# ---------------------------------------------------------------------------
def build_carbine(info):
    pb = PartBuilder("gear_carbine", "spine_01")

    # Local space: Z along barrel/scabbard axis (bottom muzzle at -0.32, top folded stock at +0.26).
    # Tapered canvas jump scabbard enclosing barrel & forend (-0.32 .. +0.10 = 42 cm).
    scab_sections = [
        (-0.32, 0.050, 0.066),
        (-0.24, 0.056, 0.086),
        (-0.06, 0.064, 0.114),
        (+0.10, 0.072, 0.136),
    ]
    rings = [rounded_rect_ring(w, d, z, r_corner=0.014) for z, w, d in scab_sections]
    pb.add_loft(rings, mat="w7_canvas", smooth=True)

    # Reinforced leather muzzle cup at bottom of scabbard.
    pb.add_box((0.056, 0.072, 0.052), xform=Matrix.Translation((0.0, 0.0, -0.305)), mat="w7_leather")

    # Two webbing hanger straps & metal snap loop on scabbard.
    for sz, sw, sd in ((-0.14, 0.066, 0.112), (+0.03, 0.074, 0.136)):
        pb.add_band(rounded_rect_ring(sw, sd, sz, r_corner=0.012), half_h=0.013, thick=0.004, mat="w7_webbing")
    pb.add_box((0.014, 0.030, 0.038), xform=Matrix.Translation((-0.040, 0.01, 0.04)), mat="w7_metal")

    # Protruding M1A1 carbine upper receiver (wood + metal), pistol grip, and folded wire stock.
    pb.add_box((0.040, 0.056, 0.115), xform=Matrix.Translation((0.0, 0.015, 0.145)), mat="w7_wood")
    pb.add_box((0.032, 0.034, 0.105), xform=Matrix.Translation((0.0, 0.040, 0.155)), mat="w7_metal")
    pb.add_box((0.020, 0.064, 0.040), xform=Matrix.Translation((0.0, -0.044, 0.120)), mat="w7_metal")
    grip_xf = Matrix.Translation((0.0, -0.040, 0.210)) @ Matrix.Rotation(math.radians(-22), 4, "X")
    pb.add_box((0.030, 0.042, 0.100), xform=grip_xf, mat="w7_wood")

    # Folded double-wire metal stock alongside outer face (+X) of scabbard (4-sided tubes for low poly).
    wire_top = [
        (0.015, 0.034, 0.228),
        (0.048, 0.034, 0.222),
        (0.052, 0.034, 0.040),
        (0.050, 0.010, -0.012),
    ]
    wire_bot = [
        (0.015, -0.024, 0.222),
        (0.048, -0.024, 0.212),
        (0.052, -0.024, 0.040),
        (0.050, -0.005, -0.012),
    ]
    pb.add_tube(wire_top, radius=0.0055, segs=4, mat="w7_metal", smooth=False)
    pb.add_tube(wire_bot, radius=0.0055, segs=4, mat="w7_metal", smooth=False)
    pb.add_box((0.016, 0.082, 0.026), xform=Matrix.Translation((0.050, 0.005, -0.015)), mat="w7_metal")
    pb.add_box((0.016, 0.038, 0.110), xform=Matrix.Translation((0.053, 0.024, 0.112)), mat="w7_leather")

    # Place on LEFT side of torso (+X), angled forward-downward (-14 deg X) and tucked close to ribs
    # so the top stock clears the seated left arm and the muzzle clears the seat pan.
    side_x = max(info["belly"]["xmax"], info["waist"]["xmax"]) + 0.055
    pos = Vector((side_x, +0.025, 1.19))
    rot = Euler((math.radians(-14), math.radians(-4), math.radians(-10)), "XYZ").to_matrix().to_4x4()
    xform = Matrix.Translation(pos) @ rot
    for v in pb.bm.verts:
        v.co = xform @ v.co

    return pb.finalize()


# ---------------------------------------------------------------------------
# 3. gear_musette (spine_02) — M1936 musette bag
# ---------------------------------------------------------------------------
def build_musette(info):
    pb = PartBuilder("gear_musette", "spine_02")

    # Local space: 25 cm wide (X), 8.2 cm deep (Y), 14.5 cm tall (Z), centred at origin.
    sections = [
        (-0.072, 0.230, 0.072, 0.004),
        (-0.050, 0.248, 0.082, 0.005),
        (+0.014, 0.244, 0.080, 0.005),
        (+0.070, 0.224, 0.066, 0.003),
    ]
    rings = [rounded_rect_ring(w, d, z, r_corner=0.016, bulge=b) for z, w, d, b in sections]
    pb.add_loft(rings, mat="w7_canvas", smooth=True)

    # Overhanging folded top flap wrapping over the top (+Z) and down the front (-Y).
    pb.add_box((0.246, 0.084, 0.015), xform=Matrix.Translation((0.0, -0.004, 0.072)), mat="w7_canvas", bevel=0.004)
    flap_front = Matrix.Translation((0.0, -0.045, 0.026)) @ Matrix.Rotation(math.radians(-4), 4, "X")
    pb.add_box((0.242, 0.013, 0.088), xform=flap_front, mat="w7_canvas")

    # Two vertical webbing closure straps & metal roller buckles on the front face.
    for sx in (-0.070, +0.070):
        pb.add_box((0.024, 0.007, 0.112), xform=Matrix.Translation((sx, -0.053, 0.004)), mat="w7_webbing")
        pb.add_box((0.028, 0.010, 0.021), xform=Matrix.Translation((sx, -0.055, -0.034)), mat="w7_metal")
        pb.add_box((0.024, 0.074, 0.007), xform=Matrix.Translation((sx, -0.004, 0.080)), mat="w7_webbing")

    # Top webbing carry handle + side brass D-ring tabs.
    pb.add_box((0.094, 0.012, 0.013), xform=Matrix.Translation((0.0, 0.010, 0.082)), mat="w7_webbing")
    for sx in (-0.126, +0.126):
        pb.add_box((0.010, 0.022, 0.024), xform=Matrix.Translation((sx, 0.0, 0.038)), mat="w7_metal")

    # Hangs snugly BELOW the reserve (top just under reserve bottom ~1.168), moving with spine_02.
    front_y = info["hips"]["ymin"] - 0.140
    pos = Vector((0.0, front_y, 1.078))
    rot = Euler((math.radians(-4), 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    xform = Matrix.Translation(pos) @ rot
    for v in pb.bm.verts:
        v.co = xform @ v.co

    return pb.finalize()


# ---------------------------------------------------------------------------
# 4. gear_gasmask (thigh_l) — M7 assault gas mask bag strapped to left thigh
# ---------------------------------------------------------------------------
def build_gasmask(info):
    pb = PartBuilder("gear_gasmask", "thigh_l")

    tl = info["thigh_l"]
    th_cx = 0.5 * (tl["xmin"] + tl["xmax"])
    th_cy = 0.5 * (tl["ymin"] + tl["ymax"])
    bag_z = 0.655

    # Two thigh-wrapping webbing straps (12 segments each) sized for M1942 jump trousers.
    for strap_z in (bag_z - 0.068, bag_z + 0.068):
        prof = info["radial_profile"](strap_z - 0.035, strap_z + 0.035, th_cx, th_cy, 0.0, 0.30, 12)
        pts = []
        for i, r in enumerate(prof):
            a = 2.0 * math.pi * i / len(prof)
            rr = max(r, 0.065) + 0.028
            px = max(th_cx + math.cos(a) * rr, 0.016)
            pts.append((px, th_cy + math.sin(a) * rr, strap_z))
        pb.add_band(pts, half_h=0.014, thick=0.005, mat="w7_webbing")

    # Outer (+X) side of thigh_l, clearing the stuffed M1942 thigh cargo pocket.
    bag_x = tl["xmax"] + 0.115
    bag_y = min(th_cy - 0.020, 0.005)
    bag_xf = Matrix.Translation((bag_x, bag_y, bag_z)) @ Matrix.Rotation(math.radians(-5), 4, "Z")

    # Pillowed waterproof rubberised canvas bag body (~26 x 19 x 9.5 cm).
    sections = [
        (-0.130, 0.072, 0.165, 0.004),
        (-0.095, 0.095, 0.188, 0.008),
        (+0.025, 0.096, 0.188, 0.008),
        (+0.126, 0.074, 0.164, 0.002),
    ]
    rings = [rounded_rect_ring(w, d, z, r_corner=0.018, bulge=b) for z, w, d, b in sections]
    pb.add_loft(rings, xform=bag_xf, mat="w7_canvas", smooth=True)

    # Overhanging angled top flap on the outer (+X) face.
    pb.add_box(
        (0.096, 0.190, 0.020),
        xform=bag_xf @ Matrix.Translation((0.004, 0.0, 0.126)),
        mat="w7_canvas",
    )
    pb.add_box(
        (0.016, 0.186, 0.108),
        xform=bag_xf @ Matrix.Translation((0.050, 0.0, 0.072)) @ Matrix.Rotation(math.radians(4), 4, "Y"),
        mat="w7_canvas",
    )
    # Two Lift-the-Dot metal snap studs + strap buckle on the outer face.
    for sy in (-0.055, +0.055):
        pb.add_cylinder(
            0.008, 0.008, 0.010, segs=6,
            xform=bag_xf @ Matrix.Translation((0.058, sy, 0.032)) @ Matrix.Rotation(math.radians(90), 4, "Y"),
            mat="w7_metal",
        )
    pb.add_box(
        (0.010, 0.030, 0.030),
        xform=bag_xf @ Matrix.Translation((0.052, -0.075, -0.075)),
        mat="w7_metal",
    )

    return pb.finalize()


# ---------------------------------------------------------------------------
# 5. gear_belt (SKIN) — M1936 pistol belt + 2 rigger ammo pouches + Carlisle first-aid pouch
# ---------------------------------------------------------------------------
def build_belt(info):
    pb = PartBuilder("gear_belt", "SKIN")

    wz = info["waist_z"]
    wcy = info["waist_cy"]
    # 18-segment belt contour (clean silhouette, low poly) 2.0 cm outside bare waist mesh.
    prof = info["radial_profile"](1.00, 1.10, 0.0, wcy, -0.25, 0.25, 18)
    n = len(prof)

    belt_pts = []
    for i, r in enumerate(prof):
        a = 2.0 * math.pi * i / n
        rr = max(r, 0.11) + 0.020
        belt_pts.append((math.cos(a) * rr, wcy + math.sin(a) * rr, wz))
    pb.add_band(belt_pts, half_h=0.028, thick=0.010, mat="w7_webbing")

    def belt_frame(ang_deg, z_off=0.0, radial_extra=0.0):
        a = math.radians(ang_deg)
        idx = int(round((a % (2.0 * math.pi)) / (2.0 * math.pi) * n)) % n
        r = max(prof[idx], 0.11) + 0.020 + 0.010 + radial_extra
        px = math.cos(a) * r
        py = wcy + math.sin(a) * r
        rot_z = a - math.pi * 0.5
        return Matrix.Translation((px, py, wz + z_off)) @ Matrix.Rotation(rot_z, 4, "Z")

    # Front interlocking M1936 metal buckle at -90 deg (front -Y).
    pb.add_box((0.066, 0.013, 0.052), xform=belt_frame(-90, 0.0, 0.004), mat="w7_metal")
    pb.add_box((0.018, 0.017, 0.034), xform=belt_frame(-90, 0.0, 0.006), mat="w7_metal")

    # Two rigger-made ammunition pouches (front-left ~ -50 deg, front-right ~ -130 deg).
    for ang in (-50, -130):
        xf = belt_frame(ang, z_off=-0.018, radial_extra=0.026)
        pb.add_box((0.104, 0.050, 0.124), xform=xf, mat="w7_canvas", bevel=0.008)
        pb.add_box((0.106, 0.054, 0.018), xform=xf @ Matrix.Translation((0.0, 0.002, 0.060)), mat="w7_canvas")
        pb.add_box((0.104, 0.012, 0.064), xform=xf @ Matrix.Translation((0.0, 0.026, 0.028)), mat="w7_canvas")
        pb.add_box((0.012, 0.013, 0.064), xform=xf @ Matrix.Translation((0.0, 0.028, 0.028)), mat="w7_webbing")
        for sx in (-0.028, +0.028):
            pb.add_box((0.011, 0.008, 0.011), xform=xf @ Matrix.Translation((sx, 0.034, 0.012)), mat="w7_metal")

    # Carlisle first-aid pouch on right-front hip (~ -162 deg) with white dressing detail peeking at flap edge.
    fa_xf = belt_frame(-162, z_off=-0.012, radial_extra=0.020)
    pb.add_box((0.086, 0.040, 0.096), xform=fa_xf, mat="w7_canvas", bevel=0.008)
    pb.add_box((0.088, 0.044, 0.016), xform=fa_xf @ Matrix.Translation((0.0, 0.002, 0.046)), mat="w7_canvas")
    pb.add_box((0.084, 0.012, 0.046), xform=fa_xf @ Matrix.Translation((0.0, 0.021, 0.022)), mat="w7_canvas")
    pb.add_box((0.046, 0.008, 0.018), xform=fa_xf @ Matrix.Translation((0.0, 0.023, -0.004)), mat="w7_white")
    pb.add_box((0.011, 0.008, 0.011), xform=fa_xf @ Matrix.Translation((0.0, 0.028, 0.010)), mat="w7_metal")

    return pb.finalize()


# ---------------------------------------------------------------------------
# 6. gear_canteen (spine_01) — M1910 canteen in canvas cover at right rear hip
# ---------------------------------------------------------------------------
def build_canteen(info):
    pb = PartBuilder("gear_canteen", "spine_01")

    # Flattened oval/kidney canteen silhouette inside canvas cover (~18.5 x 12 x 8 cm).
    sections = [
        (-0.092, 0.086, 0.054, 0.006),
        (-0.062, 0.120, 0.078, 0.012),
        (+0.020, 0.118, 0.076, 0.010),
        (+0.082, 0.076, 0.052, 0.004),
    ]
    rings = [rounded_rect_ring(w, d, z, r_corner=0.026, bulge=b) for z, w, d, b in sections]
    pb.add_loft(rings, mat="w7_canvas", smooth=True)

    # Overlapping V-front canvas cover flaps & two metal Lift-the-Dot snaps.
    pb.add_box(
        (0.060, 0.013, 0.072),
        xform=Matrix.Translation((-0.022, 0.041, 0.036)) @ Matrix.Rotation(math.radians(12), 4, "Y"),
        mat="w7_canvas",
    )
    pb.add_box(
        (0.060, 0.013, 0.072),
        xform=Matrix.Translation((+0.022, 0.042, 0.036)) @ Matrix.Rotation(math.radians(-12), 4, "Y"),
        mat="w7_canvas",
    )
    for sx in (-0.024, +0.024):
        pb.add_box((0.011, 0.008, 0.011), xform=Matrix.Translation((sx, 0.047, 0.045)), mat="w7_metal")

    # Protruding metal canteen neck + screw cap at top (+Z) + webbing belt hanger loop.
    pb.add_cylinder(0.018, 0.018, 0.022, segs=8, xform=Matrix.Translation((0.0, 0.0, 0.092)), mat="w7_metal")
    pb.add_cylinder(0.022, 0.021, 0.020, segs=8, xform=Matrix.Translation((0.0, 0.0, 0.108)), mat="w7_metal")
    pb.add_box((0.050, 0.013, 0.068), xform=Matrix.Translation((0.0, -0.040, 0.055)), mat="w7_webbing")

    # Right rear hip (snugged against M1942 jacket skirt / pistol belt).
    hips = info["hips"]
    wz = info["waist_z"]
    pos = Vector((hips["xmin"] - 0.072, hips["ymax"] * 0.44, wz - 0.022))
    rot = Euler((math.radians(4), math.radians(-6), math.radians(112)), "XYZ").to_matrix().to_4x4()
    xform = Matrix.Translation(pos) @ rot
    for v in pb.bm.verts:
        v.co = xform @ v.co

    return pb.finalize()


# ---------------------------------------------------------------------------
# 7. gear_shovel (spine_01) — M1910 / M1943 folded entrenching tool at back left
# ---------------------------------------------------------------------------
def build_shovel(info):
    pb = PartBuilder("gear_shovel", "spine_01")

    # Tapered spade-shaped canvas carrier (-0.11 .. +0.105 = 21.5 cm tall).
    sections = [
        (-0.110, 0.060, 0.034, 0.002),
        (-0.065, 0.128, 0.048, 0.004),
        (+0.025, 0.156, 0.052, 0.005),
        (+0.105, 0.140, 0.042, 0.002),
    ]
    rings = [rounded_rect_ring(w, d, z, r_corner=0.014, bulge=b) for z, w, d, b in sections]
    pb.add_loft(rings, mat="w7_canvas", smooth=True)

    # Top cover flap & webbing cinch strap + buckle.
    pb.add_box((0.152, 0.052, 0.018), xform=Matrix.Translation((0.0, 0.002, 0.106)), mat="w7_canvas")
    pb.add_box((0.026, 0.009, 0.162), xform=Matrix.Translation((0.0, 0.029, 0.015)), mat="w7_webbing")
    pb.add_box((0.032, 0.013, 0.024), xform=Matrix.Translation((0.0, 0.031, -0.055)), mat="w7_metal")

    # Metal folding hinge & locking nut + turned wooden shaft folded up along outer face (+Y).
    pb.add_cylinder(0.019, 0.017, 0.046, segs=8, xform=Matrix.Translation((0.0, 0.025, -0.095)), mat="w7_metal")
    pb.add_cylinder(
        0.017, 0.019, 0.285, segs=8,
        xform=Matrix.Translation((0.0, 0.037, 0.055)) @ Matrix.Rotation(math.radians(-4), 4, "X"),
        mat="w7_wood",
    )
    pb.add_cylinder(
        0.019, 0.013, 0.020, segs=8,
        xform=Matrix.Translation((0.0, 0.027, 0.205)) @ Matrix.Rotation(math.radians(-4), 4, "X"),
        mat="w7_wood",
    )

    # Back left hip (+X, +Y), snugged against M1942 jacket skirt & clearing chute_main.
    hips = info["hips"]
    wz = info["waist_z"]
    pos = Vector((hips["xmax"] * 1.12, hips["ymax"] * 0.62, wz - 0.035))
    rot = Euler((math.radians(-4), math.radians(8), math.radians(-68)), "XYZ").to_matrix().to_4x4()
    xform = Matrix.Translation(pos) @ rot
    for v in pb.bm.verts:
        v.co = xform @ v.co

    return pb.finalize()


# ---------------------------------------------------------------------------
# 8. gear_knife (calf_r) — M3 trench knife in M6 scabbard on outer right lower leg
# ---------------------------------------------------------------------------
def build_knife(info):
    pb = PartBuilder("gear_knife", "calf_r")

    cr = info["calf_r"]
    c_head, c_tail = info["calf_r_bone"]
    calf_axis = (c_head - c_tail).normalized()
    t_mid = (0.34 - c_tail.z) / max(c_head.z - c_tail.z, 1e-4)
    calf_mid = c_tail.lerp(c_head, t_mid)

    # Two leather leg-tie straps (10 segments each) sized for bloused boot/trouser cuff.
    for sz in (0.24, 0.38):
        tm = (sz - c_tail.z) / max(c_head.z - c_tail.z, 1e-4)
        c_pt = c_tail.lerp(c_head, tm)
        prof = info["radial_profile"](sz - 0.025, sz + 0.025, c_pt.x, c_pt.y, -0.30, 0.0, 10)
        pts = []
        for i, r in enumerate(prof):
            a = 2.0 * math.pi * i / len(prof)
            rr = max(r, 0.044) + 0.026
            pts.append((c_pt.x + math.cos(a) * rr, c_pt.y + math.sin(a) * rr, sz))
        pb.add_band(pts, half_h=0.008, thick=0.004, mat="w7_leather")

    rot_q = Vector((0, 0, 1)).rotation_difference(calf_axis)
    knife_x = cr["xmin"] - 0.048
    knife_y = calf_mid.y + 0.004
    knife_xf = Matrix.Translation((knife_x, knife_y, 0.34)) @ rot_q.to_matrix().to_4x4()

    # M6 leather scabbard (-0.155 .. +0.015 = 17 cm).
    scab_sections = [
        (-0.155, 0.014, 0.022),
        (-0.125, 0.020, 0.036),
        (-0.035, 0.024, 0.044),
        (+0.015, 0.025, 0.046),
    ]
    rings = [rounded_rect_ring(w, d, z, r_corner=0.006) for z, w, d in scab_sections]
    pb.add_loft(rings, xform=knife_xf, mat="w7_leather", smooth=True)

    # Metal scabbard tip cap, throat plate, webbing hanger, and M3 steel crossguard.
    pb.add_box((0.020, 0.034, 0.030), xform=knife_xf @ Matrix.Translation((0.0, 0.0, -0.142)), mat="w7_metal")
    pb.add_box((0.028, 0.050, 0.018), xform=knife_xf @ Matrix.Translation((0.0, 0.0, +0.010)), mat="w7_metal")
    pb.add_box((0.007, 0.038, 0.082), xform=knife_xf @ Matrix.Translation((0.015, 0.0, 0.058)), mat="w7_webbing")
    pb.add_box((0.018, 0.072, 0.008), xform=knife_xf @ Matrix.Translation((0.0, 0.0, 0.026)), mat="w7_metal")

    # Stacked ribbed leather handle (+0.030 .. +0.136) — 4 ribs, 6-sided cross-section.
    handle_rings = []
    n_ribs = 4
    z0, z1 = 0.030, 0.136
    for i in range(n_ribs * 2 + 1):
        t = i / (n_ribs * 2)
        z = z0 + (z1 - z0) * t
        swell = 1.0 + 0.14 * math.sin(math.pi * t)
        rib = 1.07 if (i % 2 == 1) else 0.93
        rx = 0.013 * swell * rib
        ry = 0.017 * swell * rib
        ring = []
        for k in range(6):
            a = 2.0 * math.pi * k / 6
            ring.append((math.cos(a) * rx, math.sin(a) * ry, z))
        handle_rings.append(ring)
    pb.add_loft(handle_rings, xform=knife_xf, mat="w7_leather", smooth=True)

    # Steel pommel cap at top (+0.142).
    pb.add_cylinder(0.016, 0.015, 0.014, segs=6, xform=knife_xf @ Matrix.Translation((0.0, 0.0, 0.142)), mat="w7_metal")

    return pb.finalize()


# ---------------------------------------------------------------------------
# Export GLB (meshes only, Draco-compressed, export_extras=True)
# ---------------------------------------------------------------------------
def export_gear_glb(gear_objs, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    out_glb = os.path.join(out_dir, "gear.glb")
    bpy.ops.object.select_all(action="DESELECT")
    for obj in gear_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = gear_objs[0]

    bpy.ops.export_scene.gltf(
        filepath=out_glb,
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
    size_kb = os.path.getsize(out_glb) / 1024.0
    print(f"Exported {out_glb} ({size_kb:.1f} KB)")
    return out_glb


# ---------------------------------------------------------------------------
# Seated pose (exact angles copied from tools/blender/proof_man.py)
# ---------------------------------------------------------------------------
def set_bone_euler(arm, name, rx, ry, rz, order="XYZ"):
    pb = arm.pose.bones.get(name)
    if pb is None:
        return
    pb.rotation_mode = order
    pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))


def pose_seated(arm):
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

    for side, sgn in (("l", 1), ("r", -1)):
        for finger in ("index", "middle", "ring", "pinky"):
            for seg, deg in (("01", 22), ("02", 28), ("03", 18)):
                set_bone_euler(arm, f"{finger}_{seg}_{side}", 0, 0, sgn * deg)
        set_bone_euler(arm, f"thumb_01_{side}", sgn * 15, 0, sgn * 15)
        set_bone_euler(arm, f"thumb_02_{side}", 0, 0, sgn * 18)

    bpy.context.view_layer.update()
    bpy.ops.object.mode_set(mode="OBJECT")


def bind_gear_to_armature(arm, body, gear_objs):
    """Parent rigid gear objects to their w7_bone and transfer skin weights for SKIN objects."""
    for obj in gear_objs:
        bone_name = obj["w7_bone"]
        if bone_name == "SKIN":
            # Transfer vertex groups from body via DataTransfer modifier (nearest surface), then Armature.
            dt = obj.modifiers.new("CopyWeights", "DATA_TRANSFER")
            dt.object = body
            dt.use_vert_data = True
            dt.data_types_verts = {"VGROUP_WEIGHTS"}
            dt.vert_mapping = "POLYINTERP_NEAREST"
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            bpy.ops.object.datalayout_transfer(modifier=dt.name)
            bpy.ops.object.modifier_apply(modifier=dt.name)
            am = obj.modifiers.new("Armature", "ARMATURE")
            am.object = arm
        else:
            # Rigid bone attachment preserving exact rest-pose world transform.
            saved_world = obj.matrix_world.copy()
            obj.parent = arm
            obj.parent_type = "BONE"
            obj.parent_bone = bone_name
            bpy.context.view_layer.update()
            # Compute parent_inverse so world matrix stays identical in rest pose.
            pbone = arm.pose.bones[bone_name]
            # Blender BONE parenting uses bone tail as origin.
            bone_mat = arm.matrix_world @ pbone.matrix @ Matrix.Translation((0, pbone.length, 0))
            obj.matrix_parent_inverse = bone_mat.inverted()
            obj.matrix_world = saved_world


# ---------------------------------------------------------------------------
# Rendering studio & review sheets
# ---------------------------------------------------------------------------
def setup_studio(res_x=1024, res_y=768):
    scene = bpy.context.scene
    engines = {e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 86
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 8

    world = bpy.data.worlds.new("ReviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.20, 0.21, 0.22, 1.0)
        bg.inputs["Strength"].default_value = 0.9

    cam_data = bpy.data.cameras.new("ReviewCam")
    cam_data.lens = 45
    cam = bpy.data.objects.new("ReviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    lights = []

    def add_light(name, loc, target, energy, size, color=(1.0, 0.98, 0.95)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        lights.append(lo)

    add_light("Key", (1.6, -2.2, 2.2), (0, 0, 1.0), 220.0, 1.4, (1.0, 0.97, 0.92))
    add_light("Fill", (-2.0, -1.6, 1.3), (0, 0, 0.9), 95.0, 2.0, (0.88, 0.93, 1.0))
    add_light("Rim", (-0.6, 2.0, 2.0), (0, 0, 1.0), 140.0, 1.2, (1.0, 0.96, 0.90))
    return cam, lights


def aim_cam(cam, loc, target, lens=45):
    cam.data.lens = lens
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def render_items_sheet(gear_objs, tri_counts, cam, out_path):
    """Render each of the 8 items alone on a grey background and stitch into one labelled JPG."""
    scene = bpy.context.scene
    scene.render.resolution_x = 400
    scene.render.resolution_y = 380

    # Hide everything except the single item being rendered.
    all_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for o in all_meshes:
        o.hide_render = True

    tmp_dir = tempfile.mkdtemp(prefix="w7_gear_")
    tile_paths = []

    # Per-item camera direction offsets (azimuth, elevation) so each item shows its best silhouette.
    view_dirs = {
        "gear_griswold": Vector((0.35, -1.0, 0.25)),
        "gear_carbine": Vector((0.95, -0.55, 0.25)),
        "gear_musette": Vector((0.45, -1.0, 0.30)),
        "gear_gasmask": Vector((0.90, -0.60, 0.30)),
        "gear_belt": Vector((0.45, -1.0, 0.45)),
        "gear_canteen": Vector((-0.85, 0.65, 0.35)),
        "gear_shovel": Vector((0.65, 0.90, 0.30)),
        "gear_knife": Vector((-0.95, -0.45, 0.25)),
    }

    for obj in gear_objs:
        obj.hide_render = False
        coords = [obj.matrix_world @ v.co for v in obj.data.vertices]
        cmin = Vector((min(c.x for c in coords), min(c.y for c in coords), min(c.z for c in coords)))
        cmax = Vector((max(c.x for c in coords), max(c.y for c in coords), max(c.z for c in coords)))
        center = 0.5 * (cmin + cmax)
        radius = max((cmax - cmin).length * 0.5, 0.08)
        vdir = view_dirs.get(obj.name, Vector((0.5, -1.0, 0.3))).normalized()
        dist = radius * 3.45
        aim_cam(cam, center + vdir * dist, center - Vector((0.0, 0.0, radius * 0.12)), lens=48)
        tile_path = os.path.join(tmp_dir, f"{obj.name}.jpg")
        scene.render.filepath = tile_path
        bpy.ops.render.render(write_still=True)
        tile_paths.append((obj.name, obj["w7_bone"], tri_counts[obj.name], tile_path))
        obj.hide_render = True

    for o in all_meshes:
        o.hide_render = False

    # Stitch 4x2 grid with crisp labels using Pillow (if available) or Blender Image API fallback.
    cols, rows = 4, 2
    tw, th = 400, 380
    try:
        from PIL import Image, ImageDraw, ImageFont

        sheet = Image.new("RGB", (cols * tw, rows * th), (42, 44, 46))
        draw = ImageDraw.Draw(sheet)
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
            sub_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)
        except Exception:
            font = ImageFont.load_default()
            sub_font = font

        for idx, (name, bone, tris, tp) in enumerate(tile_paths):
            cx, cy = (idx % cols) * tw, (idx // cols) * th
            tile = Image.open(tp)
            sheet.paste(tile, (cx, cy))
            draw.rectangle([cx, cy + th - 46, cx + tw, cy + th], fill=(24, 25, 27))
            draw.text((cx + 10, cy + th - 42), name, fill=(235, 232, 220), font=font)
            draw.text((cx + 10, cy + th - 22), f"bone: {bone}   |   {tris} tris", fill=(175, 178, 170), font=sub_font)
            draw.rectangle([cx, cy, cx + tw - 1, cy + th - 1], outline=(70, 72, 74), width=1)

        sheet.save(out_path, "JPEG", quality=86)
    except ImportError:
        # Fallback if Pillow is not in Blender's embedded Python: composite via subprocess python3.
        import subprocess, json

        meta = json.dumps(tile_paths)
        py = (
            "import json, sys\n"
            "from PIL import Image, ImageDraw, ImageFont\n"
            "tiles = json.loads(sys.argv[1])\n"
            "out = sys.argv[2]\n"
            "tw, th = 400, 380\n"
            "sheet = Image.new('RGB', (4*tw, 2*th), (42,44,46))\n"
            "draw = ImageDraw.Draw(sheet)\n"
            "try:\n"
            "  font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 16)\n"
            "  sfont = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)\n"
            "except Exception:\n"
            "  font = sfont = ImageFont.load_default()\n"
            "for i, (n, b, t, p) in enumerate(tiles):\n"
            "  cx, cy = (i % 4)*tw, (i // 4)*th\n"
            "  sheet.paste(Image.open(p), (cx, cy))\n"
            "  draw.rectangle([cx, cy+th-46, cx+tw, cy+th], fill=(24,25,27))\n"
            "  draw.text((cx+10, cy+th-42), n, fill=(235,232,220), font=font)\n"
            "  draw.text((cx+10, cy+th-22), f'bone: {b}  |  {t} tris', fill=(175,178,170), font=sfont)\n"
            "  draw.rectangle([cx, cy, cx+tw-1, cy+th-1], outline=(70,72,74), width=1)\n"
            "sheet.save(out, 'JPEG', quality=86)\n"
        )
        subprocess.run(["python3", "-c", py, meta, out_path], check=True)

    print(f"Rendered {out_path} ({os.path.getsize(out_path) / 1024.0:.1f} KB)")


def render_reviews(arm, mesh_objs, body, gear_objs, tri_counts, review_dir):
    os.makedirs(review_dir, exist_ok=True)
    cam, _ = setup_studio(1024, 768)

    # 1. Individual items sheet (labelled).
    render_items_sheet(gear_objs, tri_counts, cam, os.path.join(review_dir, "items-sheet.jpg"))

    # 2. Rest-pose body views (1024x768).
    scene = bpy.context.scene
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 768

    views = [
        ("rest-front34.jpg", (1.55, -2.70, 1.15), (0.0, 0.0, 0.90), 40),
        ("rest-side-left.jpg", (2.95, -0.15, 1.05), (0.0, 0.0, 0.90), 40),
        ("rest-side-right.jpg", (-2.95, -0.15, 1.05), (0.0, 0.0, 0.90), 40),
        ("rest-back.jpg", (0.45, 2.95, 1.10), (0.0, 0.0, 0.90), 40),
    ]
    for fname, loc, tgt, lens in views:
        aim_cam(cam, loc, tgt, lens=lens)
        out_jpg = os.path.join(review_dir, fname)
        scene.render.filepath = out_jpg
        bpy.ops.render.render(write_still=True)
        print(f"Rendered {out_jpg} ({os.path.getsize(out_jpg) / 1024.0:.1f} KB)")

    # 3. Seated check (proof_man.py seated angles, rigid parts move with w7_bone, belt skinned).
    bind_gear_to_armature(arm, body, gear_objs)
    pose_seated(arm)

    # Compute seated body bounds to place reference seat slab & floor plane accurately.
    deps = bpy.context.evaluated_depsgraph_get()
    ebody = body.evaluated_get(deps)
    emesh = ebody.to_mesh()
    ecoords = [ebody.matrix_world @ v.co for v in emesh.vertices]
    ebody.to_mesh_clear()

    min_z = min(c.z for c in ecoords)
    # Seat top touches underside of seated thighs (around pelvis.z - 0.105).
    pelvis_world = arm.matrix_world @ arm.pose.bones["pelvis"].head
    seat_z = pelvis_world.z - 0.115

    # Reference floor + C-47 pressed-metal bench seat slab (dark grey).
    mat_ref = bpy.data.materials.new("RefSeat")
    mat_ref.use_nodes = True
    mat_ref.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.09, 0.095, 0.10, 1.0)
    mat_ref.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.85

    bpy.ops.mesh.primitive_plane_add(size=2.4, location=(0.0, -0.25, min_z))
    bpy.context.active_object.data.materials.append(mat_ref)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -0.05, seat_z - 0.025))
    seat = bpy.context.active_object
    seat.scale = (0.65, 0.44, 0.05)
    seat.data.materials.append(mat_ref)

    # Render seated front 3/4 (shows thigh gas mask bag, calf knife, musette, Griswold, carbine & seat clearance).
    aim_cam(cam, (1.40, -1.95, seat_z + 0.42), (0.0, -0.18, seat_z + 0.14), lens=42)
    out_seated = os.path.join(review_dir, "seated-check.jpg")
    scene.render.filepath = out_seated
    bpy.ops.render.render(write_still=True)
    print(f"Rendered {out_seated} ({os.path.getsize(out_seated) / 1024.0:.1f} KB)")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def count_tris(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def main():
    t0 = time.time()
    src_path, out_dir, review_dir, no_render = parse_args()
    print(f"Base model: {src_path}")

    arm, mesh_objs, body = import_base_body(src_path)
    info = measure_body(arm, body)

    gear_objs = [
        build_griswold(info),
        build_carbine(info),
        build_musette(info),
        build_gasmask(info),
        build_belt(info),
        build_canteen(info),
        build_shovel(info),
        build_knife(info),
    ]

    # Triangle report per object.
    tri_counts = {}
    total_tris = 0
    print("\n--- Triangle counts ---")
    for obj in gear_objs:
        tris = count_tris(obj)
        tri_counts[obj.name] = tris
        total_tris += tris
        print(f"  {obj.name:15s} (w7_bone={obj['w7_bone']:8s}): {tris:4d} tris")
    print(f"  {'TOTAL':28s}: {total_tris:4d} tris (budget <= 2500)")

    export_gear_glb(gear_objs, out_dir)

    if not no_render:
        render_reviews(arm, mesh_objs, body, gear_objs, tri_counts, review_dir)

    print(f"Done in {time.time() - t0:.2f}s")


if __name__ == "__main__":
    main()

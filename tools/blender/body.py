"""Build the Whiskey 7 paratrooper body, M1942 jump suit, Corcoran boots, and previews.

Usage (one command, headless):
  blender --background --python tools/blender/body.py -- [--src <base.gltf>] [--out <dir>] [--review <dir>]

Outputs:
  - assets/men/parts/body_clean.glb
  - assets/men/parts/body_streak.glb
  - assets/men/parts/body_full.glb
  - review/NEON-021/rest_{clean,streak,full}_{3q,side}.jpg
  - review/NEON-021/faces.jpg
  - review/NEON-021/poses.jpg (contact sheet of all poses & fidgets from w7_poses.py)

Tested with Blender 4.2.3 LTS (and compatible with 4.0/4.1).
On headless Linux without a display, prefix with `xvfb-run -a`.
"""

import argparse
import math
import os
import sys
import tempfile
import time

import bmesh
import bpy
import mathutils
import numpy as np

# Allow `import w7_poses` from the same folder without writing __pycache__.
sys.dont_write_bytecode = True
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)
import w7_poses  # noqa: E402

REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
DEFAULT_SRC = os.path.join(SCRIPT_DIR, "sources", "quaternius", "Superhero_Male_FullBody.gltf")
DEFAULT_OUT = os.path.join(REPO_ROOT, "assets", "men", "parts")
DEFAULT_REVIEW = os.path.join(REPO_ROOT, "review", "NEON-021")

TRI_BUDGET = 10000


# ---------------------------------------------------------------------------
# CLI & colour helpers
# ---------------------------------------------------------------------------
def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1 :] if "--" in argv else []
    ap = argparse.ArgumentParser(description="Build Whiskey 7 paratrooper body parts.")
    ap.add_argument("--src", default=DEFAULT_SRC, help="Path to Quaternius base glTF/FBX.")
    ap.add_argument("--out", default=DEFAULT_OUT, help="Output folder for body_*.glb.")
    ap.add_argument("--review", default=DEFAULT_REVIEW, help="Output folder for preview JPGs.")
    ap.add_argument("--no-preview", action="store_true", help="Skip rendering preview JPGs.")
    return ap.parse_args(args)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), 1.0)


def make_material(name, hex_color, roughness, metallic=0.0, use_vcol=False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    rgba = hex_to_rgba(hex_color)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if use_vcol:
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["A"].default_value = rgba
        nt.links.new(vcol.outputs["Color"], mix.inputs["B"])
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    return mat


def build_palette():
    """Exact material names and colours from tools/blender/README.md."""
    return {
        "suit": make_material("w7_suit", "#7d7457", roughness=0.90),
        "webbing": make_material("w7_webbing", "#6b6646", roughness=0.90),
        "canvas": make_material("w7_canvas", "#4f5236", roughness=0.92),
        "leather": make_material("w7_leather", "#4a2f1d", roughness=0.70),
        "skin": make_material("w7_skin", "#b98a6e", roughness=0.60, use_vcol=True),
        "metal": make_material("w7_metal", "#2e302c", roughness=0.45, metallic=0.80),
    }


def tri_count(obj):
    return sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def apply_all_modifiers(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


# ---------------------------------------------------------------------------
# Base body cleanup: keep only Head, Neck (visible), Hands, Eyes, Eyebrows
# ---------------------------------------------------------------------------
def dominant_bone_map(mesh_obj):
    vg_names = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
    out = {}
    for v in mesh_obj.data.vertices:
        best_n, best_w = "", -1.0
        for g in v.groups:
            if g.weight > best_w:
                best_w = g.weight
                best_n = vg_names.get(g.group, "")
        out[v.index] = best_n
    return out


def strip_hidden_body_faces(body_obj):
    """Delete torso, upper/lower arms, legs and feet hidden under clothing."""
    v_bone = dominant_bone_map(body_obj)
    hand_keys = ("hand_", "thumb", "index", "middle", "ring", "pinky")

    bm = bmesh.new()
    bm.from_mesh(body_obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    keep_verts = set()
    for v in bm.verts:
        b = v_bone.get(v.index, "")
        bl = b.lower()
        x, y, z = v.co.x, v.co.y, v.co.z
        if b in ("Head", "head"):
            keep_verts.add(v.index)
        elif b in ("neck_01", "neck") and z > 1.490:
            keep_verts.add(v.index)
        elif any(k in bl for k in hand_keys):
            keep_verts.add(v.index)
        elif b in ("lowerarm_l", "lowerarm_r") and abs(x) > 0.660:
            keep_verts.add(v.index)

    del_faces = [f for f in bm.faces if not any(v.index in keep_verts for v in f.verts)]
    bmesh.ops.delete(bm, geom=del_faces, context="FACES")

    # Clean up loose verts/edges.
    loose_verts = [v for v in bm.verts if not v.link_faces]
    if loose_verts:
        bmesh.ops.delete(bm, geom=loose_verts, context="VERTS")

    bm.to_mesh(body_obj.data)
    bm.free()
    body_obj.data.update()


# ---------------------------------------------------------------------------
# Face vertex-colour treatments (clean / streaked / full)
# ---------------------------------------------------------------------------
def paint_face_treatment(body_obj, mode):
    """Apply vertex colours on BodySkin ('Col' layer): clean, streak, or full."""
    mesh = body_obj.data
    if "Col" in mesh.color_attributes:
        col_attr = mesh.color_attributes["Col"]
    else:
        col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    mesh.color_attributes.active_color = col_attr

    # Dark charcoal-cork multiplier (linear RGB).
    dark = (0.032, 0.030, 0.028, 1.0)
    light_eye_lip = (0.72, 0.64, 0.60, 1.0)
    clean = (1.0, 1.0, 1.0, 1.0)

    def mix_c(a, b, t):
        t = max(0.0, min(1.0, t))
        return tuple(a[i] * (1.0 - t) + b[i] * t for i in range(4))

    def smoothstep(e0, e1, x):
        t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
        return t * t * (3.0 - 2.0 * t)

    verts = mesh.vertices
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            p = verts[vi].co
            x, y, z = p.x, p.y, p.z

            if mode == "clean" or z < 1.48:
                c = clean
            elif mode == "streak":
                # Front of face/neck only (y < 0.02), diagonal burnt-cork bands
                # across forehead, nose bridge, and both cheeks.
                front_mask = 1.0 - smoothstep(-0.015, 0.035, y)
                head_mask = smoothstep(1.56, 1.60, z) * (1.0 - smoothstep(1.77, 1.80, z))
                # Diagonal bands: u = z - 0.55*x (left-to-right slant)
                u1 = (z - 1.730) - 0.42 * x  # forehead streak
                u2 = (z - 1.668) + 0.52 * x  # nose + right-to-left cheek streak
                u3 = (z - 1.635) - 0.48 * x  # lower cheek / jaw streak
                b1 = math.exp(-((u1 / 0.017) ** 2))
                b2 = math.exp(-((u2 / 0.019) ** 2))
                b3 = math.exp(-((u3 / 0.016) ** 2))
                # Keep eyes and lips mostly clear of streaks.
                eye_l = math.hypot((x - 0.031) / 0.022, (z - 1.698) / 0.016)
                eye_r = math.hypot((x + 0.031) / 0.022, (z - 1.698) / 0.016)
                eye_clear = min(smoothstep(0.6, 1.2, eye_l), smoothstep(0.6, 1.2, eye_r))
                lip_d = math.hypot(x / 0.028, (z - 1.633) / 0.013)
                lip_clear = smoothstep(0.5, 1.15, lip_d)
                amt = min(1.0, max(b1, b2, b3) * 1.15) * front_mask * head_mask * eye_clear * lip_clear
                c = mix_c(clean, dark, amt * 0.92)
            elif mode == "full":
                # Full blackened face, ears, jaw & neck; eyes & lips left lighter.
                neck_fade = smoothstep(1.495, 1.545, z)
                # Back of skull under helmet stays slightly less dark.
                front_bias = 1.0 - 0.35 * smoothstep(0.03, 0.09, y)
                base_dark = mix_c(clean, dark, 0.92 * neck_fade * front_bias)
                # Lighter rings around eyes and lips.
                eye_l = math.hypot((x - 0.031) / 0.022, (z - 1.697) / 0.015)
                eye_r = math.hypot((x + 0.031) / 0.022, (z - 1.697) / 0.015)
                eye_m = max(1.0 - smoothstep(0.55, 1.25, eye_l), 1.0 - smoothstep(0.55, 1.25, eye_r))
                lip_d = math.hypot(x / 0.028, (z - 1.632) / 0.013)
                lip_m = 1.0 - smoothstep(0.45, 1.15, lip_d)
                front_only = 1.0 - smoothstep(-0.04, 0.01, y)
                light_m = min(1.0, max(eye_m * 0.90, lip_m * 0.85)) * front_only
                c = mix_c(base_dark, light_eye_lip, light_m)
            else:
                c = clean

            col_attr.data[li].color = c


# ---------------------------------------------------------------------------
# M1942 Jump Suit: trousers (bloused over boots), loose coat over trousers,
# collar, slanted chest pockets, big thigh cargo pockets, knife pocket,
# reinforced knees & elbows.
# ---------------------------------------------------------------------------
def duplicate_region(ref_obj, name, keep_fn):
    """Duplicate ref_obj and keep only faces where keep_fn(vert) is True for any vert."""
    dup = ref_obj.copy()
    dup.data = ref_obj.data.copy()
    dup.name = name
    dup.hide_viewport = False
    dup.hide_render = False
    bpy.context.scene.collection.objects.link(dup)
    dup.parent = None
    for mod in list(dup.modifiers):
        dup.modifiers.remove(mod)
    dup.vertex_groups.clear()

    bm = bmesh.new()
    bm.from_mesh(dup.data)
    # Weld UV/material seam splits from the base glTF so cloth smooths & inflates watertight.
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0025)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    keep_v = {v.index for v in bm.verts if keep_fn(v)}
    del_f = [f for f in bm.faces if not any(v.index in keep_v for v in f.verts)]
    bmesh.ops.delete(bm, geom=del_f, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(dup.data)
    bm.free()
    dup.data.update()
    return dup


def build_trousers(ref_obj, mat_suit):
    """Loose M1942 jump trousers: full thighs, bloused/puffed over Corcoran boot tops."""
    obj = duplicate_region(
        ref_obj,
        "M1942_Trousers",
        lambda v: 0.215 <= v.co.z <= 1.125 and abs(v.co.x) < 0.26,
    )
    obj.data.materials.clear()
    obj.data.materials.append(mat_suit)

    # First smooth out superhero quad/calf muscle definition into soft cloth.
    sm = obj.modifiers.new("PreSmooth", "SMOOTH")
    sm.factor = 0.5
    sm.iterations = 6
    apply_all_modifiers(obj)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()

    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        n = v.normal.normalized()
        # Base cloth ease: 2.4–3.8 cm off skin.
        if z > 0.90:
            # Pelvis / seat: loose 3.0–3.6 cm, fuller at seat.
            off = 0.026 + (0.010 if y > 0.02 else 0.0)
        elif z > 0.56:
            # Thighs: fuller loose cotton twill (+3.4–4.0 cm).
            t = (z - 0.56) / 0.34
            off = 0.030 + 0.008 * math.sin(t * math.pi)
            if abs(x) > 0.14:
                off += 0.004
        elif z > 0.36:
            # Knee & upper calf: 2.5–3.1 cm.
            off = 0.025 + 0.005 * math.sin((z - 0.36) / 0.20 * math.pi)
        elif z > 0.240:
            # Bloused puff overhanging boot top (Z = 0.24..0.36).
            t = (z - 0.240) / 0.120  # 0 at boot top, 1 at mid-calf
            puff = math.sin(t * math.pi) ** 0.75
            # Slight drape folds around circumference.
            leg_cx = 0.114 if x >= 0 else -0.114
            ang = math.atan2(y - 0.05, x - leg_cx)
            fold = 0.004 * math.sin(ang * 5.0 + z * 18.0)
            off = 0.018 + 0.034 * puff + fold
            # Droop the puff slightly downward so it overhangs the boot top.
            v.co.z -= 0.014 * puff
        else:
            # Tuck cleanly inside boot top (Z < 0.24).
            off = 0.008

        # Subtle organic cloth creases along leg.
        crease = 0.0025 * math.sin(z * 28.0 + x * 12.0) * math.cos(y * 14.0)
        v.co += n * (off + crease)

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()

    # Soft post-smooth + decimate to keep budget tight.
    sm2 = obj.modifiers.new("ClothSmooth", "SMOOTH")
    sm2.factor = 0.45
    sm2.iterations = 3
    dec = obj.modifiers.new("Decimate", "DECIMATE")
    dec.ratio = 0.27
    apply_all_modifiers(obj)
    set_smooth(obj)
    return obj


def build_jacket(ref_obj, mat_suit):
    """Loose M1942 jump jacket worn OVER trousers, fuller at back, open V-neck."""
    def keep_jacket(v):
        x, y, z = v.co.x, v.co.y, v.co.z
        # Exclude head/neck above collar base.
        if z > 1.540:
            return False
        # Exclude open V-neck front throat cutout.
        if z > 1.465 and y < -0.025 and abs(x) < 0.052 * (1.0 - (1.540 - z) / 0.09):
            return False
        # Exclude hands beyond wrist cuff.
        if abs(x) > 0.690:
            return False
        # Exclude legs below jacket skirt hem (Z = 0.855).
        if z < 0.855:
            return False
        return True

    obj = duplicate_region(ref_obj, "M1942_Jacket", keep_jacket)
    obj.data.materials.clear()
    obj.data.materials.append(mat_suit)

    # Smooth out superhero pecs/abs/biceps so torso reads as boxy cotton jacket.
    sm = obj.modifiers.new("PreSmooth", "SMOOTH")
    sm.factor = 0.55
    sm.iterations = 10
    apply_all_modifiers(obj)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()

    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        n = v.normal.normalized()

        if abs(x) > 0.235:
            # Sleeves: loose baggy cotton twill (2.4–3.4 cm), gathered near wrist cuff.
            t_arm = (abs(x) - 0.235) / (0.690 - 0.235)  # 0 shoulder, 1 wrist
            if t_arm > 0.88:
                # Wrist cuff: tighter + slightly squared off.
                off = 0.015
            else:
                # Baggy upper/lower sleeve, slight sag under arm.
                off = 0.026 + 0.008 * math.sin(t_arm * math.pi)
                if z < 1.44:
                    v.co.z -= 0.010 * math.sin(t_arm * math.pi)
            crease = 0.003 * math.sin(abs(x) * 32.0 + y * 15.0)
            v.co += n * (off + crease)
        else:
            # Torso & jacket skirt.
            if z < 1.095:
                # Jacket skirt worn OVER trousers: flare outward 4.4–5.2 cm!
                t_hem = (1.095 - z) / (1.095 - 0.855)  # 0 waist, 1 hem
                off = 0.032 + 0.018 * (t_hem ** 0.8)
                # Flatten crotch indentation so skirt hangs straight like a coat.
                if abs(x) < 0.09 and y < 0.02:
                    v.co.y = min(v.co.y, -0.105 - 0.015 * t_hem)
                if abs(x) < 0.09 and y > 0.02:
                    v.co.y = max(v.co.y, 0.145 + 0.012 * t_hem)
            elif z < 1.155:
                # Gathered gently at waist belt.
                off = 0.028
            else:
                # Upper chest & back: fuller at back (+4.0 cm) and shoulders.
                off = 0.028 + (0.012 if y > 0.04 else 0.004)
                # Slightly box out the tapered superhero waist/ribs.
                if z < 1.32:
                    off += 0.006

            crease = 0.0025 * math.sin(z * 26.0 + x * 16.0)
            v.co += n * (off + crease)

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()

    sm2 = obj.modifiers.new("ClothSmooth", "SMOOTH")
    sm2.factor = 0.45
    sm2.iterations = 3
    # Real cloth thickness at hem, collar opening, and cuffs (no paper-thin shells).
    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.005
    sol.offset = -1.0
    sol.use_rim_only = True  # adds rim wall thickness without doubling interior hidden faces
    dec = obj.modifiers.new("Decimate", "DECIMATE")
    dec.ratio = 0.27
    apply_all_modifiers(obj)
    set_smooth(obj)
    return obj


def _make_bellows_pocket(name, size_xyz, loc, rot_deg, mat, bevel_w=0.008, pleat=True, flap_drop=0.32):
    """Build a chunky stuffed M1942 bellows pocket with overhanging buttoned flap."""
    sx, sy, sz = size_xyz  # width (X), depth/projection (Y), height (Z)
    bm = bmesh.new()

    # Main pocket pouch (beveled box, slightly puffed in center).
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    for v in bm.verts:
        # Soft stuffed bulge on outward face (local -Y).
        if v.co.y < 0.0:
            nx = v.co.x / (0.5 * sx + 1e-6)
            nz = v.co.z / (0.5 * sz + 1e-6)
            bulge = max(0.0, 1.0 - 0.55 * nx * nx - 0.45 * nz * nz)
            v.co.y -= 0.28 * sy * bulge
            if pleat and abs(nx) < 0.22:
                # Subtle central box-pleat channel.
                v.co.y += 0.08 * sy * (1.0 - abs(nx) / 0.22)
        # Taper top slightly thinner than stuffed bottom.
        if v.co.z > 0.0:
            v.co.y *= 0.86

    # Overhanging beveled flap on top front.
    flap_h = sz * flap_drop
    flap_d = sy * 0.45
    ret = bmesh.ops.create_cube(bm, size=1.0)
    flap_verts = ret["verts"]
    bmesh.ops.scale(bm, vec=(sx * 1.04, flap_d, flap_h), verts=flap_verts)
    bmesh.ops.translate(
        bm,
        vec=(0.0, -sy * 0.46, sz * 0.5 - flap_h * 0.42),
        verts=flap_verts,
    )
    # Slight angled bevel on bottom of flap.
    for v in flap_verts:
        if v.co.z < sz * 0.5 - flap_h * 0.6 and abs(v.co.x) > sx * 0.4:
            v.co.z += flap_h * 0.12

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    obj.data.materials.append(mat)

    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = bevel_w
    bev.segments = 1
    apply_all_modifiers(obj)
    set_smooth(obj)
    return obj


def _make_collar(mat_suit):
    """Build folded M1942 shirt/jacket collar around the neck with open front V."""
    bm = bmesh.new()
    segs = 20
    # Angles from front-right (-135 deg) around back to front-left (+135 deg); -Y is front (angle -90).
    # Parametric angle phi in [-145 deg, +145 deg] where phi=0 is +Y (back).
    rings = []
    # 3 profile rings: inner base (at neck), top fold, outer folded-down lapel edge.
    profile = [
        (0.068, 0.070, 1.505),  # base tucked at neck
        (0.075, 0.078, 1.568),  # top fold
        (0.098, 0.104, 1.515),  # outer turned-down collar point
    ]
    for rx, ry, z0 in profile:
        ring = []
        for i in range(segs + 1):
            t = i / segs
            phi = math.radians(-148.0 + 296.0 * t)  # 0 = back (+Y), ±148 = front lapels (-Y)
            x = rx * math.sin(phi)
            y = 0.042 + ry * math.cos(phi)
            # Collar dips lower at front lapels.
            front_t = max(0.0, (abs(math.degrees(phi)) - 85.0) / 63.0)
            z = z0 - 0.032 * front_t
            if rx > 0.09:
                # Lapel tips flare slightly outward and lower.
                z -= 0.022 * (front_t ** 1.4)
                y -= 0.015 * front_t
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for r in range(len(rings) - 1):
        for i in range(segs):
            bm.faces.new((rings[r][i], rings[r][i + 1], rings[r + 1][i + 1], rings[r + 1][i]))

    mesh = bpy.data.meshes.new("M1942_Collar")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("M1942_Collar", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat_suit)
    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.008
    sol.offset = 0.0
    apply_all_modifiers(obj)
    set_smooth(obj)
    return obj


def _make_belt_and_placket(mat_suit, mat_webbing, mat_metal):
    """Build M1942 jacket waist belt, metal buckle, and front button placket."""
    objs = []

    # Cloth waist belt wrapping torso at Z = 1.115.
    bm = bmesh.new()
    segs = 28
    rx, ry = 0.186, 0.148
    cy, z0, bh = 0.016, 1.115, 0.048
    top_r, bot_r = [], []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        x = rx * math.cos(a)
        y = cy + ry * math.sin(a)
        top_r.append(bm.verts.new((x, y, z0 + bh * 0.5)))
        bot_r.append(bm.verts.new((x, y, z0 - bh * 0.5)))
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((bot_r[i], bot_r[ni], top_r[ni], top_r[i]))
    m = bpy.data.meshes.new("M1942_WaistBelt")
    bm.to_mesh(m)
    bm.free()
    belt = bpy.data.objects.new("M1942_WaistBelt", m)
    bpy.context.scene.collection.objects.link(belt)
    belt.data.materials.append(mat_webbing)
    sol = belt.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.009
    sol.offset = 1.0
    apply_all_modifiers(belt)
    set_smooth(belt)
    objs.append(belt)

    # Belt buckle at front center.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, cy - ry - 0.012, z0))
    buckle = bpy.context.active_object
    buckle.name = "M1942_BeltBuckle"
    buckle.scale = (0.056, 0.014, 0.052)
    bpy.ops.object.transform_apply(scale=True)
    buckle.data.materials.append(mat_metal)
    bev = buckle.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.003
    bev.segments = 1
    apply_all_modifiers(buckle)
    objs.append(buckle)

    # Front button-fly placket strip down jacket center front.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -0.148, 1.155))
    placket = bpy.context.active_object
    placket.name = "M1942_Placket"
    placket.scale = (0.036, 0.016, 0.56)
    bpy.ops.object.transform_apply(scale=True)
    placket.data.materials.append(mat_suit)
    objs.append(placket)

    return objs


def _make_leg_ties(mat_webbing):
    """Build M1942 thigh-pocket leg tie straps below both thigh cargo pockets."""
    objs = []
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        bm = bmesh.new()
        segs = 18
        cx, cy = sgn * 0.114, 0.035
        rx, ry = 0.112, 0.118
        z0, h = 0.605, 0.024
        top_r, bot_r = [], []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            x = cx + rx * math.cos(a)
            y = cy + ry * math.sin(a)
            top_r.append(bm.verts.new((x, y, z0 + h * 0.5)))
            bot_r.append(bm.verts.new((x, y, z0 - h * 0.5)))
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((bot_r[i], bot_r[ni], top_r[ni], top_r[i]))
        m = bpy.data.meshes.new(f"M1942_LegTie_{side}")
        bm.to_mesh(m)
        bm.free()
        tie = bpy.data.objects.new(f"M1942_LegTie_{side}", m)
        bpy.context.scene.collection.objects.link(tie)
        tie.data.materials.append(mat_webbing)
        sol = tie.modifiers.new("Solidify", "SOLIDIFY")
        sol.thickness = 0.006
        sol.offset = 1.0
        apply_all_modifiers(tie)
        set_smooth(tie)
        objs.append(tie)
    return objs


def _make_reinforcement_patch(name, size_xyz, loc, rot_deg, mat_canvas, curve_x=0.025):
    """Build curved rigger-reinforced canvas patch for knees or elbows."""
    sx, sy, sz = size_xyz
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=4, y_segments=4, size=0.5)
    for v in bm.verts:
        nx = v.co.x * 2.0  # -1..1
        nz = v.co.y * 2.0  # -1..1
        x = nx * sx * 0.5
        z = nz * sz * 0.5
        # Wrap gently around limb curvature.
        y = curve_x * (nx * nx) + 0.006 * (nz * nz)
        v.co = mathutils.Vector((x, y, z))
    m = bpy.data.meshes.new(name)
    bm.to_mesh(m)
    bm.free()
    obj = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    obj.data.materials.append(mat_canvas)
    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = sy
    sol.offset = -1.0
    apply_all_modifiers(obj)
    set_smooth(obj)
    return obj


def build_jump_suit(ref_obj, pal):
    """Build complete M1942 jump suit + pockets + collar + patches and join into one mesh."""
    parts = []
    parts.append(build_trousers(ref_obj, pal["suit"]))
    parts.append(build_jacket(ref_obj, pal["suit"]))
    parts.append(_make_collar(pal["suit"]))
    parts.extend(_make_belt_and_placket(pal["suit"], pal["webbing"], pal["metal"]))
    parts.extend(_make_leg_ties(pal["webbing"]))

    # Knife pocket on the collar (M2 switchblade pocket, right front collar edge).
    parts.append(
        _make_bellows_pocket(
            "M1942_KnifePocket",
            size_xyz=(0.072, 0.020, 0.044),
            loc=(-0.056, -0.140, 1.448),
            rot_deg=(-12.0, -14.0, -14.0),
            mat=pal["suit"],
            bevel_w=0.004,
            pleat=False,
            flap_drop=0.38,
        )
    )

    # 2 slanted chest bellows pockets (signature M1942 paratrooper feature).
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        parts.append(
            _make_bellows_pocket(
                f"M1942_ChestPocket_{side}",
                size_xyz=(0.128, 0.036, 0.148),
                loc=(sgn * 0.108, -0.158, 1.305),
                rot_deg=(-6.0, sgn * 18.0, sgn * 16.0),
                mat=pal["suit"],
                bevel_w=0.007,
                pleat=True,
                flap_drop=0.30,
            )
        )

    # 2 lower skirt bellows pockets.
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        parts.append(
            _make_bellows_pocket(
                f"M1942_SkirtPocket_{side}",
                size_xyz=(0.142, 0.038, 0.156),
                loc=(sgn * 0.118, -0.146, 0.968),
                rot_deg=(2.0, 0.0, sgn * 18.0),
                mat=pal["suit"],
                bevel_w=0.007,
                pleat=True,
                flap_drop=0.28,
            )
        )

    # 2 big bellows cargo pockets on both thighs (stuffed 5–6 cm bulge).
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        parts.append(
            _make_bellows_pocket(
                f"M1942_ThighPocket_{side}",
                size_xyz=(0.175, 0.062, 0.210),
                loc=(sgn * 0.214, 0.022, 0.728),
                rot_deg=(0.0, 0.0, sgn * 82.0),
                mat=pal["suit"],
                bevel_w=0.009,
                pleat=True,
                flap_drop=0.28,
            )
        )

    # Reinforced knee patches (rigger OD canvas).
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        parts.append(
            _make_reinforcement_patch(
                f"M1942_KneePatch_{side}",
                size_xyz=(0.125, 0.009, 0.135),
                loc=(sgn * 0.114, -0.064, 0.548),
                rot_deg=(0.0, 0.0, 0.0),
                mat_canvas=pal["canvas"],
                curve_x=0.032,
            )
        )

    # Reinforced elbow patches (rigger OD canvas, back/under elbow).
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        parts.append(
            _make_reinforcement_patch(
                f"M1942_ElbowPatch_{side}",
                size_xyz=(0.110, 0.008, 0.095),
                loc=(sgn * 0.462, 0.165, 1.448),
                rot_deg=(0.0, 0.0, 180.0),
                mat_canvas=pal["canvas"],
                curve_x=0.024,
            )
        )

    # Join all suit pieces into one object.
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    suit = bpy.context.view_layer.objects.active
    suit.name = "M1942_JumpSuit"
    suit.data.name = "M1942_JumpSuitMesh"
    set_smooth(suit)
    return suit


# ---------------------------------------------------------------------------
# Corcoran Jump Boots: high laced shin, reinforced toe cap, stepped heel
# ---------------------------------------------------------------------------
def _build_single_boot(side, sgn, mat_leather):
    """Build one Corcoran 10-inch jump boot (L or R) in rest pose."""
    objs = []
    cx = sgn * 0.128  # foot center X (base foot X is 0.08..0.186 -> center ~0.132)
    calf_cx = sgn * 0.124

    # 1. High laced leather shaft (Z = 0.075 to 0.252) wrapping ankle & lower shin.
    bm = bmesh.new()
    segs = 18
    # (z, rx, ry, cy)
    shaft_rings = [
        (0.070, 0.056, 0.068, 0.076),  # ankle base
        (0.110, 0.052, 0.060, 0.074),  # narrow ankle flex
        (0.165, 0.058, 0.064, 0.068),  # lower shin
        (0.220, 0.064, 0.070, 0.062),  # mid shin
        (0.252, 0.066, 0.072, 0.058),  # top cuff (under bloused trousers)
    ]
    rings = []
    for z, rx, ry, cy in shaft_rings:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            x = calf_cx + rx * math.cos(a)
            y = cy + ry * math.sin(a)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for r in range(len(rings) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[r][i], rings[r][ni], rings[r + 1][ni], rings[r + 1][i]))
    # Cap top cuff rim slightly inward.
    top_in = [
        bm.verts.new((calf_cx + 0.056 * math.cos(2 * math.pi * i / segs),
                      0.058 + 0.062 * math.sin(2 * math.pi * i / segs), 0.252))
        for i in range(segs)
    ]
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((rings[-1][i], rings[-1][ni], top_in[ni], top_in[i]))
    m = bpy.data.meshes.new(f"Boot_Shaft_{side}")
    bm.to_mesh(m)
    bm.free()
    shaft = bpy.data.objects.new(f"Boot_Shaft_{side}", m)
    bpy.context.scene.collection.objects.link(shaft)
    shaft.data.materials.append(mat_leather)
    set_smooth(shaft)
    objs.append(shaft)

    # 2. Boot foot upper (vamp + heel counter, Z = 0.008..0.095, Y = -0.142..+0.152).
    bm = bmesh.new()
    # Loft from heel (+Y) to toe (-Y) with realistic boot profile.
    # Each station: (y, half_width, z_bottom, z_top)
    stations = [
        (0.154, 0.036, 0.022, 0.088),   # back of heel counter
        (0.125, 0.054, 0.016, 0.095),   # heel side
        (0.065, 0.055, 0.015, 0.095),   # ankle/instep
        (0.005, 0.054, 0.016, 0.080),   # mid-foot vamp
        (-0.055, 0.058, 0.010, 0.062),  # ball of foot
        (-0.105, 0.056, 0.010, 0.054),  # toe cap start
        (-0.140, 0.044, 0.012, 0.042),  # rounded toe box
        (-0.154, 0.024, 0.018, 0.030),  # toe tip
    ]
    n_arc = 10
    s_rings = []
    for y, hw, zb, zt in stations:
        ring = []
        zc = 0.5 * (zb + zt)
        hz = 0.5 * (zt - zb)
        for i in range(n_arc):
            a = 2.0 * math.pi * i / n_arc
            # Flat bottom, rounded top.
            ca, sa = math.cos(a), math.sin(a)
            x = cx + hw * ca
            if sa < 0:
                z = zb + 0.15 * hz * (1.0 + sa)
            else:
                z = zc + hz * sa
            ring.append(bm.verts.new((x, y, z)))
        s_rings.append(ring)
    for r in range(len(s_rings) - 1):
        for i in range(n_arc):
            ni = (i + 1) % n_arc
            bm.faces.new((s_rings[r][i], s_rings[r + 1][i], s_rings[r + 1][ni], s_rings[r][ni]))
    # Cap heel and toe tip.
    bm.faces.new(list(reversed(s_rings[0])))
    bm.faces.new(s_rings[-1])
    m = bpy.data.meshes.new(f"Boot_Upper_{side}")
    bm.to_mesh(m)
    bm.free()
    upper = bpy.data.objects.new(f"Boot_Upper_{side}", m)
    bpy.context.scene.collection.objects.link(upper)
    upper.data.materials.append(mat_leather)
    set_smooth(upper)
    objs.append(upper)

    # 3. Reinforced Corcoran Toe Cap (proud stitched leather cap over forefoot).
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=12, ring_count=8, radius=1.0, location=(cx, -0.106, 0.033)
    )
    toecap = bpy.context.active_object
    toecap.name = f"Boot_ToeCap_{side}"
    toecap.scale = (0.060, 0.052, 0.028)
    bpy.ops.object.transform_apply(scale=True)
    # Trim bottom below sole welt.
    bm = bmesh.new()
    bm.from_mesh(toecap.data)
    for v in bm.verts:
        if v.co.z < 0.011:
            v.co.z = 0.011
        if v.co.y > -0.072:
            v.co.y = -0.072
    bm.to_mesh(toecap.data)
    bm.free()
    toecap.data.materials.append(mat_leather)
    set_smooth(toecap)
    objs.append(toecap)

    # 4. Sole welt (full length) + Stepped Corcoran Heel (clear arch under instep).
    # Forefoot sole (Y = -0.156..-0.005, Z = -0.010..+0.012).
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, -0.080, 0.001))
    sole = bpy.context.active_object
    sole.name = f"Boot_Sole_{side}"
    sole.scale = (0.112, 0.148, 0.020)
    bpy.ops.object.transform_apply(scale=True)
    bev = sole.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.005
    bev.segments = 1
    apply_all_modifiers(sole)
    sole.data.materials.append(mat_leather)
    objs.append(sole)

    # Instep arch bridge (raised off ground: Z = 0.006..0.020, Y = -0.010..+0.062).
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, 0.026, 0.013))
    arch = bpy.context.active_object
    arch.name = f"Boot_Arch_{side}"
    arch.scale = (0.092, 0.074, 0.014)
    bpy.ops.object.transform_apply(scale=True)
    arch.data.materials.append(mat_leather)
    objs.append(arch)

    # Stepped Corcoran heel block (Y = +0.058..+0.156, Z = -0.010..+0.024).
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, 0.106, 0.007))
    heel = bpy.context.active_object
    heel.name = f"Boot_Heel_{side}"
    heel.scale = (0.102, 0.092, 0.032)
    bpy.ops.object.transform_apply(scale=True)
    bev = heel.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.004
    bev.segments = 1
    apply_all_modifiers(heel)
    heel.data.materials.append(mat_leather)
    objs.append(heel)

    # 5. High-laced shin panel: two eyelet ridges + 6 lace crossbars up the front.
    for lx_off in (-0.018, 0.018):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(calf_cx + lx_off, 0.001, 0.165))
        stay = bpy.context.active_object
        stay.name = f"Boot_LaceStay_{side}"
        stay.scale = (0.012, 0.014, 0.155)
        stay.rotation_euler = (math.radians(-6.0), 0.0, 0.0)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        stay.data.materials.append(mat_leather)
        objs.append(stay)

    for k in range(6):
        z_lace = 0.096 + k * 0.027
        y_lace = 0.003 - (z_lace - 0.165) * 0.10
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(calf_cx, y_lace - 0.004, z_lace))
        lace = bpy.context.active_object
        lace.name = f"Boot_Lace_{side}_{k}"
        lace.scale = (0.036, 0.007, 0.006)
        bpy.ops.object.transform_apply(scale=True)
        lace.data.materials.append(mat_leather)
        objs.append(lace)

    return objs


def build_boots(pal):
    parts = []
    parts.extend(_build_single_boot("L", 1.0, pal["leather"]))
    parts.extend(_build_single_boot("R", -1.0, pal["leather"]))
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    boots = bpy.context.view_layer.objects.active
    boots.name = "Corcoran_Boots"
    boots.data.name = "Corcoran_BootsMesh"
    set_smooth(boots)
    return boots


# ---------------------------------------------------------------------------
# Export GLB (rest pose, meshes only, Draco, w7_bone = SKIN)
# ---------------------------------------------------------------------------
def export_body_glb(mesh_objs, out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in mesh_objs:
        obj["w7_bone"] = "SKIN"
        obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]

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


# ---------------------------------------------------------------------------
# Skinning helper for pose preview rendering (Data Transfer from BaseBodyRef)
# ---------------------------------------------------------------------------
def skin_to_armature(obj, ref_obj, arm):
    """Transfer vertex weights from BaseBodyRef so suit & boots deform with poses."""
    prev_hide = ref_obj.hide_viewport
    ref_obj.hide_viewport = False
    obj.vertex_groups.clear()
    for vg in ref_obj.vertex_groups:
        obj.vertex_groups.new(name=vg.name)

    dt = obj.modifiers.new("WeightTransfer", "DATA_TRANSFER")
    dt.object = ref_obj
    dt.use_vert_data = True
    dt.data_types_verts = {"VGROUP_WEIGHTS"}
    dt.vert_mapping = "POLYINTERP_NEAREST"
    apply_all_modifiers(obj)
    ref_obj.hide_viewport = prev_hide

    obj.parent = arm
    am = obj.modifiers.new("Armature", "ARMATURE")
    am.object = arm


# ---------------------------------------------------------------------------
# Minimal 5x7 bitmap font for contact-sheet labels (zero external deps)
# ---------------------------------------------------------------------------
FONT_5X7 = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
    ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
    "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def draw_label(img_arr, x0, y0, text, scale=2, fg=(0.95, 0.95, 0.95), bg=(0.06, 0.06, 0.07)):
    """Draw a crisp text banner into an (H, W, 4) float32 image (row 0 = bottom)."""
    h, w, _ = img_arr.shape
    text = text.upper()
    bar_h = 7 * scale + 10
    img_arr[y0 : min(h, y0 + bar_h), x0 : w, :3] = bg
    cx = x0 + 6
    cy = y0 + 5
    for ch in text:
        glyph = FONT_5X7.get(ch, FONT_5X7[" "])
        for row_i, row_str in enumerate(glyph):
            # row_i 0 is top of glyph -> higher y in Blender bottom-up image.
            py = cy + (6 - row_i) * scale
            for col_i, bit in enumerate(row_str):
                if bit == "1":
                    px = cx + col_i * scale
                    if 0 <= py < h - scale and 0 <= px < w - scale:
                        img_arr[py : py + scale, px : px + scale, :3] = fg
        cx += 6 * scale


def save_array_as_jpg(arr, out_path, quality=85):
    """Save bottom-up float32 (H, W, 4) array as JPEG via Blender's image saver."""
    h, w, _ = arr.shape
    img = bpy.data.images.new("_ContactSheet", width=w, height=h, alpha=False)
    img.pixels.foreach_set(arr.ravel())
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = quality
    img.save_render(filepath=out_path, scene=scene)
    bpy.data.images.remove(img)


# ---------------------------------------------------------------------------
# Studio setup & preview rendering
# ---------------------------------------------------------------------------
def setup_studio():
    scene = bpy.context.scene
    engines = {e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 6
    if hasattr(scene.eevee, "use_raytracing"):
        scene.eevee.use_raytracing = False
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 86

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.22, 0.23, 0.24, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 45
    cam = bpy.data.objects.new("StudioCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def add_light(name, loc, target, energy, size, color):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (mathutils.Vector(target) - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    t = (0.0, 0.0, 0.95)
    add_light("Key", (1.8, -2.2, 2.2), t, 240.0, 1.4, (1.0, 0.97, 0.92))
    add_light("Fill", (-2.0, -1.4, 1.2), t, 85.0, 2.0, (0.86, 0.92, 1.0))
    add_light("Rim", (-0.6, 2.0, 1.9), t, 130.0, 1.2, (1.0, 0.96, 0.90))

    # Subtle floor plane at Z = -0.01.
    bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0.0, 0.0, -0.011))
    floor = bpy.context.active_object
    floor.name = "StudioFloor"
    floor.data.materials.append(make_material("StudioFloorMat", "#2a2b2e", roughness=0.95))

    return cam


def aim_cam(cam, loc, target, lens=45):
    cam.data.lens = lens
    cam.location = mathutils.Vector(loc)
    cam.rotation_euler = (mathutils.Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()


def render_image(out_path, res_x, res_y):
    scene = bpy.context.scene
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def render_tile_array(res_x, res_y, tmp_path):
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    render_image(tmp_path, res_x, res_y)
    img = bpy.data.images.load(tmp_path)
    arr = np.empty(res_x * res_y * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return arr.reshape((res_y, res_x, 4))


def render_previews(arm, body_obj, mesh_objs, review_dir):
    os.makedirs(review_dir, exist_ok=True)
    cam = setup_studio()
    tmp_png = os.path.join(tempfile.gettempdir(), "w7_tile.png")

    # 1. Rest-pose previews: front 3/4 and side for each face treatment (1024x768).
    bpy.context.scene.render.image_settings.file_format = "JPEG"
    bpy.context.scene.render.image_settings.quality = 86
    face_tiles = []
    for mode in ("clean", "streak", "full"):
        paint_face_treatment(body_obj, mode)
        # Front 3/4
        aim_cam(cam, (1.75, -2.88, 1.02), (0.0, 0.0, 0.90), lens=44)
        p3q = os.path.join(review_dir, f"rest_{mode}_3q.jpg")
        render_image(p3q, 1024, 768)
        # Side (right profile showing thigh pocket, boot heel/toe cap, jacket overhang)
        aim_cam(cam, (-3.15, -0.05, 0.95), (0.0, 0.02, 0.90), lens=46)
        pside = os.path.join(review_dir, f"rest_{mode}_side.jpg")
        render_image(pside, 1024, 768)
        # Close-up face tile for faces.jpg triptych
        aim_cam(cam, (0.14, -0.52, 1.69), (0.0, -0.03, 1.68), lens=65)
        tile = render_tile_array(340, 340, tmp_png)
        draw_label(tile, 0, 0, f"FACE: {mode}", scale=2)
        face_tiles.append(tile)
        bpy.context.scene.render.image_settings.file_format = "JPEG"

    # Save faces triptych (1020x340).
    faces_sheet = np.concatenate(face_tiles, axis=1)
    save_array_as_jpg(faces_sheet, os.path.join(review_dir, "faces.jpg"), quality=88)

    # 2. Contact sheet of all poses & fidgets (use streaked face for character).
    paint_face_treatment(body_obj, "streak")

    # Add subtle C-47 seat reference bench (seat top at Z = 0.46 m) for seated poses.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.14, 0.23))
    bench = bpy.context.active_object
    bench.name = "CabinSeatRef"
    bench.scale = (0.62, 0.36, 0.46)
    bpy.ops.object.transform_apply(scale=True)
    bench.data.materials.append(make_material("SeatRefMat", "#383b36", roughness=0.92))

    # Build 5x4 contact sheet (20 tiles, 320x280 each -> 1600x1120).
    # Each entry: (label, base_pose, fidget_or_None, view_mode, is_seated)
    shots = [
        # Row 1: core poses (3/4 view)
        ("seated_a", "seated_a", None, "3q", True),
        ("seated_b", "seated_b", None, "3q", True),
        ("seated_c", "seated_c", None, "3q", True),
        ("standing_hooked", "standing_hooked", None, "3q", False),
        ("shuffle_l", "shuffle_l", None, "3q", False),
        # Row 2: side views + shuffle_r
        ("seated_a (side)", "seated_a", None, "side", True),
        ("seated_b (side)", "seated_b", None, "side", True),
        ("seated_c (side)", "seated_c", None, "side", True),
        ("standing (side)", "standing_hooked", None, "side", False),
        ("shuffle_r", "shuffle_r", None, "3q", False),
        # Row 3: fidgets 1-5 on seated_b
        ("knee_bounce_l", "seated_b", "knee_bounce_l", "3q", True),
        ("knee_bounce_r", "seated_b", "knee_bounce_r", "3q", True),
        ("head_left", "seated_b", "head_left", "3q", True),
        ("head_right", "seated_b", "head_right", "3q", True),
        ("head_up", "seated_b", "head_up", "3q", True),
        # Row 4: fidgets 6-9 on seated_b + neutral seated_b ref
        ("hand_to_strap", "seated_b", "hand_to_strap", "3q", True),
        ("hands_rub", "seated_b", "hands_rub", "3q", True),
        ("shoulders_roll", "seated_b", "shoulders_roll", "3q", True),
        ("breathe", "seated_b", "breathe", "side", True),
        ("seated_b (ref)", "seated_b", None, "3q", True),
    ]

    cols, rows = 5, 4
    tw, th = 320, 280
    sheet = np.zeros((rows * th, cols * tw, 4), dtype=np.float32)
    sheet[:, :, 3] = 1.0

    if hasattr(bpy.context.scene.eevee, "taa_render_samples"):
        bpy.context.scene.eevee.taa_render_samples = 3

    for idx, (label, base_pose, fidget, view, is_seated) in enumerate(shots):
        w7_poses.apply_pose(arm, base_pose, weight=1.0)
        if fidget:
            w7_poses.apply_fidget(arm, fidget, weight=1.0)

        # Shift armature Z so thighs sit cleanly on 0.46 m bench & boots on floor.
        if is_seated:
            arm.location = (0.0, 0.0, -0.39)
            bench.hide_render = False
            tgt = (0.0, -0.18, 0.72)
            if view == "side":
                aim_cam(cam, (-2.15, -0.18, 0.76), tgt, lens=45)
            else:
                aim_cam(cam, (1.35, -2.00, 0.94), tgt, lens=45)
        else:
            arm.location = (0.0, 0.0, 0.0)
            bench.hide_render = True
            tgt = (0.0, -0.05, 0.95)
            if view == "side":
                aim_cam(cam, (-2.65, -0.05, 0.98), tgt, lens=44)
            else:
                aim_cam(cam, (1.50, -2.35, 1.08), tgt, lens=44)

        bpy.context.view_layer.update()
        tile = render_tile_array(tw, th, tmp_png)
        draw_label(tile, 0, 0, label, scale=2)

        r = idx // cols
        c = idx % cols
        # Top row (r=0) goes at top of Blender bottom-up image.
        y_start = (rows - 1 - r) * th
        x_start = c * tw
        sheet[y_start : y_start + th, x_start : x_start + tw] = tile

    poses_jpg = os.path.join(review_dir, "poses.jpg")
    save_array_as_jpg(sheet, poses_jpg, quality=84)
    if os.path.exists(tmp_png):
        os.remove(tmp_png)

    for fn in sorted(os.listdir(review_dir)):
        fp = os.path.join(review_dir, fn)
        print(f"Preview: {fp} ({os.path.getsize(fp) / 1024.0:.1f} KB)")


# ---------------------------------------------------------------------------
# Main pipeline
# ---------------------------------------------------------------------------
def main():
    t0 = time.time()
    args = parse_args()
    src_path = os.path.abspath(args.src)
    out_dir = os.path.abspath(args.out)
    review_dir = os.path.abspath(args.review)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    if src_path.lower().endswith((".gltf", ".glb")):
        bpy.ops.import_scene.gltf(filepath=src_path)
    elif src_path.lower().endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=src_path)
    else:
        raise SystemExit(f"Unsupported input format: {src_path}")

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise SystemExit("No armature found in imported base model.")

    # Drop stray helper objects (like Icosphere) not parented to the armature.
    for o in list(bpy.data.objects):
        if o is not arm and o.parent is not arm:
            bpy.data.objects.remove(o, do_unlink=True)

    # Identify body, eyes, eyebrows.
    body_obj = next(
        (o for o in bpy.data.objects if o.type == "MESH" and o.name.lower() not in ("eyes", "eyebrows")),
        None,
    )
    eyes_obj = bpy.data.objects.get("Eyes")
    brows_obj = bpy.data.objects.get("Eyebrows")
    if body_obj is None:
        raise SystemExit("Could not find main body mesh in base model.")

    # Keep a hidden untouched copy of the full body for suit construction & weight transfer.
    ref_obj = body_obj.copy()
    ref_obj.data = body_obj.data.copy()
    ref_obj.name = "BaseBodyRef"
    bpy.context.scene.collection.objects.link(ref_obj)
    ref_obj.hide_render = True
    ref_obj.hide_viewport = True

    # Build palette materials.
    pal = build_palette()

    # Clean up body_obj: strip hidden torso/arm/leg faces, keep head/neck/hands.
    body_obj.name = "BodySkin"
    strip_hidden_body_faces(body_obj)
    body_obj.data.materials.clear()
    body_obj.data.materials.append(pal["skin"])
    dec_body = body_obj.modifiers.new("Decimate", "DECIMATE")
    dec_body.ratio = 0.48
    bpy.ops.object.select_all(action="DESELECT")
    body_obj.select_set(True)
    bpy.context.view_layer.objects.active = body_obj
    bpy.ops.object.modifier_apply(modifier=dec_body.name)
    set_smooth(body_obj)

    # Eyes & Eyebrows: assign palette leather (dark brown) & lightly decimate to save tris.
    for extra in (eyes_obj, brows_obj):
        if extra is not None:
            extra.data.materials.clear()
            extra.data.materials.append(pal["leather"])
            dec = extra.modifiers.new("Decimate", "DECIMATE")
            dec.ratio = 0.40
            # Apply only Decimate (keep Armature modifier intact for later posing).
            bpy.ops.object.select_all(action="DESELECT")
            extra.select_set(True)
            bpy.context.view_layer.objects.active = extra
            bpy.ops.object.modifier_apply(modifier=dec.name)
            set_smooth(extra)

    # Build M1942 jump suit & Corcoran jump boots around rest-pose body.
    suit_obj = build_jump_suit(ref_obj, pal)
    boots_obj = build_boots(pal)

    # Purge imported textures & unused materials.
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)
    for mat in list(bpy.data.materials):
        if mat.users == 0:
            bpy.data.materials.remove(mat)

    export_objs = [o for o in (body_obj, eyes_obj, brows_obj, suit_obj, boots_obj) if o is not None]

    # Print triangle counts per object and enforce budget.
    total_tris = 0
    print("--- Triangle counts ---")
    for o in export_objs:
        tc = tri_count(o)
        total_tris += tc
        print(f"  {o.name:20s}: {tc:5d} tris")
    print(f"  {'TOTAL':20s}: {total_tris:5d} tris (budget <= {TRI_BUDGET})")
    if total_tris > TRI_BUDGET:
        raise SystemExit(f"Triangle budget exceeded: {total_tris} > {TRI_BUDGET}")

    # Export 3 rest-pose GLBs (clean, streak, full) — meshes only, no armature.
    # Temporarily unparent body/eyes/brows from armature for clean mesh-only export.
    saved_parents = {}
    for o in export_objs:
        if o.parent is arm:
            saved_parents[o] = True
            for mod in list(o.modifiers):
                if mod.type == "ARMATURE":
                    o.modifiers.remove(mod)
            o.parent = None

    for mode in ("clean", "streak", "full"):
        paint_face_treatment(body_obj, mode)
        out_glb = os.path.join(out_dir, f"body_{mode}.glb")
        export_body_glb(export_objs, out_glb)

    # Re-attach to armature & skin suit/boots for preview renders.
    if not args.no_preview:
        for o in saved_parents:
            o.parent = arm
            am = o.modifiers.new("Armature", "ARMATURE")
            am.object = arm
        skin_to_armature(suit_obj, ref_obj, arm)
        skin_to_armature(boots_obj, ref_obj, arm)
        render_previews(arm, body_obj, export_objs, review_dir)

    print(f"Done in {time.time() - t0:.2f}s")


if __name__ == "__main__":
    main()

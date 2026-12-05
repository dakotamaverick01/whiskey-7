"""Pose and fidget library for Whiskey 7 paratroopers (Quaternius humanoid rig).

Importable from any Blender script:
    import w7_poses
    w7_poses.apply_pose(armature, "seated_a", weight=1.0)
    w7_poses.apply_pose(armature, "knee_bounce_l", weight=1.0)

Conventions (Quaternius Universal Base Characters, Unreal bone names):
- POSES[name] = { bone_name: (rx_deg, ry_deg, rz_deg, order) }
- FIDGETS[name] = { bone_name: (dx_deg, dy_deg, dz_deg, order) }  (additive deltas)
- Cabin geometry: seat height 0.46 m, seats 0.62 m apart, heavy T-5 main pack on
  back and reserve chute on chest -> men perch forward on the seat edge, leaning
  slightly forward, knees splayed, never leaned back against the fuselage wall.
"""

import math
import bpy
import mathutils


def _relaxed_fingers(curl=1.0, side="both"):
    """Return finger bone rotations for natural relaxed curl (or tighter grip)."""
    out = {}
    sides = (("l", 1), ("r", -1)) if side == "both" else ((side, 1 if side == "l" else -1),)
    for s, sgn in sides:
        for finger in ("index", "middle", "ring", "pinky"):
            out[f"{finger}_01_{s}"] = (0.0, 0.0, sgn * 22.0 * curl, "XYZ")
            out[f"{finger}_02_{s}"] = (0.0, 0.0, sgn * 28.0 * curl, "XYZ")
            out[f"{finger}_03_{s}"] = (0.0, 0.0, sgn * 18.0 * curl, "XYZ")
        out[f"thumb_01_{s}"] = (sgn * 16.0 * curl, 0.0, sgn * 16.0 * curl, "XYZ")
        out[f"thumb_02_{s}"] = (0.0, 0.0, sgn * 20.0 * curl, "XYZ")
    return out


# ---------------------------------------------------------------------------
# Base poses: full-body Euler rotations (degrees) from T-pose rest.
# ---------------------------------------------------------------------------
POSES = {
    # Seated A: elbows on knees / hunched forward over reserve, head down.
    "seated_a": {
        "pelvis": (-6.0, 0.0, 0.0, "XYZ"),
        "spine_01": (12.0, 0.0, 0.0, "XYZ"),
        "spine_02": (12.0, 0.0, 0.0, "XYZ"),
        "spine_03": (10.0, 0.0, 0.0, "XYZ"),
        "neck_01": (12.0, 0.0, 0.0, "XYZ"),
        "Head": (18.0, 0.0, 0.0, "XYZ"),
        # Legs: thighs level & splayed for reserve/thigh pockets, shins vertical.
        "thigh_l": (-84.0, 0.0, -12.0, "XYZ"),
        "calf_l": (88.0, 0.0, 3.0, "XYZ"),
        "foot_l": (-4.0, 0.0, 0.0, "XYZ"),
        "thigh_r": (-84.0, 0.0, 12.0, "XYZ"),
        "calf_r": (88.0, 0.0, -3.0, "XYZ"),
        "foot_r": (-4.0, 0.0, 0.0, "XYZ"),
        # Arms: dropped forward, elbows resting near knees, hands loosely together.
        "clavicle_l": (6.0, 0.0, -8.0, "XYZ"),
        "upperarm_l": (36.0, -10.0, -68.0, "ZXY"),
        "lowerarm_l": (62.0, 26.0, 18.0, "XYZ"),
        "hand_l": (-10.0, -6.0, 8.0, "XYZ"),
        "clavicle_r": (6.0, 0.0, 8.0, "XYZ"),
        "upperarm_r": (36.0, 10.0, 68.0, "ZXY"),
        "lowerarm_r": (62.0, -26.0, -18.0, "XYZ"),
        "hand_r": (-10.0, 6.0, -8.0, "XYZ"),
        **_relaxed_fingers(1.1),
    },

    # Seated B: upright on seat edge, hands resting on chest reserve, head up.
    "seated_b": {
        "pelvis": (-3.0, 0.0, 0.0, "XYZ"),
        "spine_01": (5.0, 0.0, 0.0, "XYZ"),
        "spine_02": (5.0, 0.0, 0.0, "XYZ"),
        "spine_03": (3.0, 0.0, 0.0, "XYZ"),
        "neck_01": (-2.0, 0.0, 0.0, "XYZ"),
        "Head": (-4.0, 0.0, 0.0, "XYZ"),
        # Legs: seated forward, feet planted squarely.
        "thigh_l": (-86.0, 0.0, -10.0, "XYZ"),
        "calf_l": (90.0, 0.0, 2.0, "XYZ"),
        "foot_l": (-4.0, 0.0, 0.0, "XYZ"),
        "thigh_r": (-86.0, 0.0, 10.0, "XYZ"),
        "calf_r": (90.0, 0.0, -2.0, "XYZ"),
        "foot_r": (-4.0, 0.0, 0.0, "XYZ"),
        # Arms: elbows bent higher, forearms & hands resting on top of reserve pack.
        "clavicle_l": (2.0, 0.0, -6.0, "XYZ"),
        "upperarm_l": (22.0, -12.0, -68.0, "ZXY"),
        "lowerarm_l": (88.0, 32.0, 24.0, "XYZ"),
        "hand_l": (-8.0, -10.0, 10.0, "XYZ"),
        "clavicle_r": (2.0, 0.0, 6.0, "XYZ"),
        "upperarm_r": (22.0, 12.0, 68.0, "ZXY"),
        "lowerarm_r": (88.0, -32.0, -24.0, "XYZ"),
        "hand_r": (-8.0, 10.0, -10.0, "XYZ"),
        **_relaxed_fingers(1.0),
    },

    # Seated C: slumped/leaning sideways toward next man, head tilted back (drowsy/tense).
    "seated_c": {
        "pelvis": (-5.0, 0.0, 4.0, "XYZ"),
        "spine_01": (6.0, 2.0, 6.0, "XYZ"),
        "spine_02": (6.0, 3.0, 7.0, "XYZ"),
        "spine_03": (4.0, 2.0, 6.0, "XYZ"),
        "neck_01": (-8.0, 4.0, 5.0, "XYZ"),
        "Head": (-14.0, 6.0, 8.0, "XYZ"),
        # Legs: slightly asymmetrical slouch.
        "thigh_l": (-84.0, 0.0, -11.0, "XYZ"),
        "calf_l": (86.0, 0.0, 3.0, "XYZ"),
        "foot_l": (-2.0, 0.0, 0.0, "XYZ"),
        "thigh_r": (-87.0, 0.0, 9.0, "XYZ"),
        "calf_r": (92.0, 0.0, -2.0, "XYZ"),
        "foot_r": (-5.0, 0.0, 0.0, "XYZ"),
        # Arms: tucked in close, hands low on lap/reserve.
        "clavicle_l": (2.0, 0.0, -8.0, "XYZ"),
        "upperarm_l": (16.0, -8.0, -74.0, "ZXY"),
        "lowerarm_l": (70.0, 26.0, 20.0, "XYZ"),
        "hand_l": (-12.0, -8.0, 8.0, "XYZ"),
        "clavicle_r": (4.0, 0.0, 4.0, "XYZ"),
        "upperarm_r": (20.0, 10.0, 70.0, "ZXY"),
        "lowerarm_r": (74.0, -28.0, -20.0, "XYZ"),
        "hand_r": (-10.0, 8.0, -8.0, "XYZ"),
        **_relaxed_fingers(0.9),
    },

    # Standing hooked up: left arm raised holding static line on overhead anchor cable,
    # right hand steadying the chest reserve, knees slightly braced against turbulence.
    "standing_hooked": {
        "pelvis": (2.0, 0.0, 0.0, "XYZ"),
        "spine_01": (4.0, 0.0, 0.0, "XYZ"),
        "spine_02": (4.0, 0.0, 0.0, "XYZ"),
        "spine_03": (3.0, 0.0, 0.0, "XYZ"),
        "neck_01": (-2.0, 0.0, 0.0, "XYZ"),
        "Head": (-3.0, 0.0, 0.0, "XYZ"),
        # Legs: braced wide-ish stance, slight knee flex.
        "thigh_l": (-7.0, 0.0, -4.0, "XYZ"),
        "calf_l": (12.0, 0.0, 1.0, "XYZ"),
        "foot_l": (-5.0, 0.0, 0.0, "XYZ"),
        "thigh_r": (-7.0, 0.0, 4.0, "XYZ"),
        "calf_r": (12.0, 0.0, -1.0, "XYZ"),
        "foot_r": (-5.0, 0.0, 0.0, "XYZ"),
        # Left arm: raised overhead/head-height gripping static line.
        "clavicle_l": (4.0, 0.0, 16.0, "XYZ"),
        "upperarm_l": (52.0, -10.0, 44.0, "ZXY"),
        "lowerarm_l": (44.0, 10.0, 10.0, "XYZ"),
        "hand_l": (-8.0, 6.0, -6.0, "XYZ"),
        # Right arm: bent across chest, hand on reserve pack.
        "clavicle_r": (2.0, 0.0, 6.0, "XYZ"),
        "upperarm_r": (20.0, 12.0, 70.0, "ZXY"),
        "lowerarm_r": (92.0, -34.0, -24.0, "XYZ"),
        "hand_r": (-8.0, 10.0, -10.0, "XYZ"),
        **_relaxed_fingers(1.5, side="l"),
        **_relaxed_fingers(1.0, side="r"),
    },

    # Shuffle L: left foot stepping forward toward jump door while hooked up.
    "shuffle_l": {
        "pelvis": (4.0, -6.0, 0.0, "XYZ"),
        "spine_01": (5.0, 2.0, 0.0, "XYZ"),
        "spine_02": (5.0, 3.0, 0.0, "XYZ"),
        "spine_03": (4.0, 2.0, 0.0, "XYZ"),
        "neck_01": (-3.0, 0.0, 0.0, "XYZ"),
        "Head": (-4.0, 0.0, 0.0, "XYZ"),
        # Left leg forward, right leg trailing.
        "thigh_l": (-22.0, 0.0, -4.0, "XYZ"),
        "calf_l": (20.0, 0.0, 1.0, "XYZ"),
        "foot_l": (2.0, 0.0, 0.0, "XYZ"),
        "thigh_r": (12.0, 0.0, 4.0, "XYZ"),
        "calf_r": (18.0, 0.0, -1.0, "XYZ"),
        "foot_r": (-16.0, 0.0, 0.0, "XYZ"),
        # Left arm still hooked up on static line; right hand bracing reserve.
        "clavicle_l": (4.0, 0.0, 16.0, "XYZ"),
        "upperarm_l": (48.0, -10.0, 42.0, "ZXY"),
        "lowerarm_l": (42.0, 10.0, 10.0, "XYZ"),
        "hand_l": (-6.0, 6.0, -6.0, "XYZ"),
        "clavicle_r": (4.0, 0.0, 6.0, "XYZ"),
        "upperarm_r": (24.0, 12.0, 68.0, "ZXY"),
        "lowerarm_r": (90.0, -32.0, -22.0, "XYZ"),
        "hand_r": (-8.0, 10.0, -10.0, "XYZ"),
        **_relaxed_fingers(1.5, side="l"),
        **_relaxed_fingers(1.0, side="r"),
    },

    # Shuffle R: right foot stepping forward toward jump door while hooked up.
    "shuffle_r": {
        "pelvis": (4.0, 6.0, 0.0, "XYZ"),
        "spine_01": (5.0, -2.0, 0.0, "XYZ"),
        "spine_02": (5.0, -3.0, 0.0, "XYZ"),
        "spine_03": (4.0, -2.0, 0.0, "XYZ"),
        "neck_01": (-3.0, 0.0, 0.0, "XYZ"),
        "Head": (-4.0, 0.0, 0.0, "XYZ"),
        # Right leg forward, left leg trailing.
        "thigh_l": (12.0, 0.0, -4.0, "XYZ"),
        "calf_l": (18.0, 0.0, 1.0, "XYZ"),
        "foot_l": (-16.0, 0.0, 0.0, "XYZ"),
        "thigh_r": (-22.0, 0.0, 4.0, "XYZ"),
        "calf_r": (20.0, 0.0, -1.0, "XYZ"),
        "foot_r": (2.0, 0.0, 0.0, "XYZ"),
        # Left arm still hooked up on static line; right hand bracing reserve.
        "clavicle_l": (4.0, 0.0, 16.0, "XYZ"),
        "upperarm_l": (54.0, -10.0, 46.0, "ZXY"),
        "lowerarm_l": (46.0, 10.0, 10.0, "XYZ"),
        "hand_l": (-8.0, 6.0, -6.0, "XYZ"),
        "clavicle_r": (2.0, 0.0, 6.0, "XYZ"),
        "upperarm_r": (18.0, 12.0, 72.0, "ZXY"),
        "lowerarm_r": (94.0, -34.0, -24.0, "XYZ"),
        "hand_r": (-8.0, 10.0, -10.0, "XYZ"),
        **_relaxed_fingers(1.5, side="l"),
        **_relaxed_fingers(1.0, side="r"),
    },
}


# ---------------------------------------------------------------------------
# Fidgets: small additive deltas on top of any seated/standing pose.
# Designed to read as subtle, quick nervous movement on the flight.
# ---------------------------------------------------------------------------
FIDGETS = {
    # Nervous heel-lift / knee bounce on left leg.
    "knee_bounce_l": {
        "thigh_l": (-7.0, 0.0, -1.5, "XYZ"),
        "calf_l": (9.0, 0.0, 0.0, "XYZ"),
        "foot_l": (12.0, 0.0, 0.0, "XYZ"),
    },
    # Nervous heel-lift / knee bounce on right leg.
    "knee_bounce_r": {
        "thigh_r": (-7.0, 0.0, 1.5, "XYZ"),
        "calf_r": (9.0, 0.0, 0.0, "XYZ"),
        "foot_r": (12.0, 0.0, 0.0, "XYZ"),
    },
    # Quick glance left (toward next man / cabin door).
    "head_left": {
        "neck_01": (0.0, 10.0, 2.0, "XYZ"),
        "Head": (2.0, 18.0, 3.0, "XYZ"),
    },
    # Quick glance right.
    "head_right": {
        "neck_01": (0.0, -10.0, -2.0, "XYZ"),
        "Head": (2.0, -18.0, -3.0, "XYZ"),
    },
    # Quick glance up (overhead cable / red jump light / fuselage).
    "head_up": {
        "neck_01": (-8.0, 0.0, 0.0, "XYZ"),
        "Head": (-14.0, 0.0, 0.0, "XYZ"),
    },
    # Right hand comes up to check/clutch chest harness strap.
    "hand_to_strap": {
        "clavicle_r": (4.0, 0.0, -4.0, "XYZ"),
        "upperarm_r": (14.0, -8.0, -10.0, "ZXY"),
        "lowerarm_r": (28.0, -10.0, -12.0, "XYZ"),
        "hand_r": (8.0, 6.0, -6.0, "XYZ"),
    },
    # Both hands draw inward slightly, rubbing/clasping together nervously.
    "hands_rub": {
        "upperarm_l": (8.0, 10.0, 4.0, "ZXY"),
        "lowerarm_l": (10.0, 12.0, 10.0, "XYZ"),
        "hand_l": (6.0, -8.0, 6.0, "XYZ"),
        "upperarm_r": (8.0, -10.0, -4.0, "ZXY"),
        "lowerarm_r": (10.0, -12.0, -10.0, "XYZ"),
        "hand_r": (6.0, 8.0, -6.0, "XYZ"),
    },
    # Tense shoulder shrug/roll.
    "shoulders_roll": {
        "spine_03": (3.0, 0.0, 0.0, "XYZ"),
        "clavicle_l": (6.0, 0.0, 10.0, "XYZ"),
        "clavicle_r": (6.0, 0.0, -10.0, "XYZ"),
        "upperarm_l": (4.0, 0.0, -6.0, "ZXY"),
        "upperarm_r": (4.0, 0.0, 6.0, "ZXY"),
    },
    # Deep nervous breath: chest lifts slightly, shoulders rise a touch.
    "breathe": {
        "spine_01": (-2.0, 0.0, 0.0, "XYZ"),
        "spine_02": (-3.5, 0.0, 0.0, "XYZ"),
        "spine_03": (-3.0, 0.0, 0.0, "XYZ"),
        "clavicle_l": (-2.0, 0.0, 4.0, "XYZ"),
        "clavicle_r": (-2.0, 0.0, -4.0, "XYZ"),
        "neck_01": (2.0, 0.0, 0.0, "XYZ"),
    },
}


def reset_pose(armature):
    """Clear all pose bone rotations and locations back to rest pose."""
    for pb in armature.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)


def _apply_bone_euler(pb, rx, ry, rz, order, weight, additive):
    eul_delta = mathutils.Euler(
        (math.radians(rx * weight), math.radians(ry * weight), math.radians(rz * weight)),
        order,
    )
    if not additive:
        pb.rotation_mode = order
        pb.rotation_euler = eul_delta
    else:
        if pb.rotation_mode == "QUATERNION":
            q_cur = pb.rotation_quaternion.copy()
            pb.rotation_quaternion = q_cur @ eul_delta.to_quaternion()
        else:
            mode = pb.rotation_mode
            q_cur = pb.rotation_euler.to_quaternion()
            q_new = q_cur @ eul_delta.to_quaternion()
            pb.rotation_euler = q_new.to_euler(mode)


def apply_pose(armature, name, weight=1.0, additive=None):
    """Apply a named pose (from POSES) or additive fidget (from FIDGETS).

    - If `name` is in POSES (and additive is not True): resets the armature to
      rest pose first, then applies all bones scaled by `weight`.
    - If `name` is in FIDGETS (or additive is True): composes the delta on top
      of the armature's current pose, scaled by `weight`.
    """
    if name in POSES:
        data = POSES[name]
        is_add = False if additive is None else bool(additive)
    elif name in FIDGETS:
        data = FIDGETS[name]
        is_add = True if additive is None else bool(additive)
    else:
        raise KeyError(f"Unknown pose or fidget: {name!r}")

    prev_active = bpy.context.view_layer.objects.active
    prev_mode = prev_active.mode if prev_active else "OBJECT"
    bpy.context.view_layer.objects.active = armature
    if armature.mode != "POSE":
        bpy.ops.object.mode_set(mode="POSE")

    if not is_add:
        reset_pose(armature)

    for bone_name, (rx, ry, rz, order) in data.items():
        pb = armature.pose.bones.get(bone_name)
        if pb is not None:
            _apply_bone_euler(pb, rx, ry, rz, order, weight, is_add)

    bpy.context.view_layer.update()
    if prev_mode != "POSE":
        bpy.ops.object.mode_set(mode="OBJECT")
    if prev_active and prev_active != armature:
        bpy.context.view_layer.objects.active = prev_active


def apply_fidget(armature, name, weight=1.0):
    """Explicitly apply a fidget delta on top of the current pose."""
    if name not in FIDGETS:
        raise KeyError(f"Unknown fidget: {name!r}")
    apply_pose(armature, name, weight=weight, additive=True)

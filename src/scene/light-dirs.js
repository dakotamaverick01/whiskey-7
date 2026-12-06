// src/scene/light-dirs.js — where the moon and the cabin searchlight sweep come from (Claude, r31, 5 Dec).
// the owner r30: the moon "feels like actual light coming in rather than soft moonlight", and searchlight light should
// come UP from the ground through the windows at oblique angles, not straight in. ?oldlight = the r30 look.
import * as THREE from 'three';

export const OLD_LIGHT = /[?&]oldlight/.test(location.search);
// r32: The owner: the steep sweep "comes in from 11 o'clock looking forward and gets clipped weirdly by the plane" →
// sweep back to the r30 angle; the steep one stays behind ?slangle=1. The moon change stays.
const OLD_SWEEP = OLD_LIGHT || !/[?&]slangle=1/.test(location.search);

// Moon: was ~7.5° (almost level, straight in) at 1.75× → now ~20° from above and ~35% dimmer (soft, not a lamp).
// beams.js scales its moon shafts with moon.intensity, so the haze shafts soften with it.
export const MOON_REST_POS = OLD_LIGHT ? new THREE.Vector3(6.8, 1.75, -1.8) : new THREE.Vector3(6.4, 3.2, -1.8);
export const MOON_REST_TARGET = new THREE.Vector3(0, 0.85, 0);
export const MOON_PATCH_GAIN = OLD_LIGHT ? 1.75 : 1.12;
export const MOON_SHADOW_HALF_H = OLD_LIGHT ? 1.5 : 1.65;   // steeper light → taller cross-section to cover

// Cabin searchlight sweep (beam from a ground projector far below): enters a low window, travels up and a little
// along the sweep, lands on the opposite upper wall / ceiling. side = window side (±1), dir = sweep direction (±1).
export function searchSpot(spot, side, z, dir) {
  if (OLD_SWEEP) {
    spot.position.set(side * 0.92, 1.18, z);
    spot.target.position.set(-side * 1.15, 1.46, z + dir * 0.12);
    return;
  }
  spot.position.set(side * 0.98, 1.08, z - dir * 0.25);
  spot.target.position.set(-side * 0.85, 2.15, z + dir * 0.45);
}

// Direction the searchlight window shafts travel (cabin space). Old: nearly level (+0.18 up).
export function searchShaftDir(out, side, dir) {
  return OLD_SWEEP ? out.set(-side, 0.18, 0.06).normalize() : out.set(-side, 0.62, dir * 0.28).normalize();
}
export const SHAFT_LEN = OLD_SWEEP ? 2.15 : 1.55;   // steeper shafts would poke through the ceiling at full length

// r33 (the owner 19:02, choice A): flak flashes no longer move the moon (its patches slid away every flash).
// Flak = colour/brightness bump on moon + hemi + door fill only. ?oldflak = r32 behaviour.
export const OLD_FLAK = OLD_LIGHT || /[?&]oldflak/.test(location.search);

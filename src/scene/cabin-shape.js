// C-47 cabin measurements and cross-section, shared by cabin.js and cabin-parts.js.
// Sources: reference/cabin-and-night.md (GROK-001). Cabin ≈ 9.86 m long, 2.08 m wide, 1.88 m tall.
// Axes: -Z = towards the cockpit, -X = port (left) side, where the jump door is. Floor at y = 0.
import * as THREE from 'three';

export const FRONT_Z = -4.93;             // cockpit bulkhead
export const REAR_Z = 4.93;               // rear bulkhead
export const TAPER_Z = 3.95;              // behind the door the fuselage starts to narrow
export const TAPER_END = 0.8;             // size of the cross-section at the rear bulkhead

// Jump door: port side, aft. ~0.9 m wide × ~1.7 m tall (reference: "UNCERTAIN" to the mm).
export const DOOR = { z0: 2.85, z1: 3.75, y0: 0.03, y1: 1.72 };

// Cabin windows: centre height, size, and where they sit ([side, z]). Shared by the shell (which
// cuts real holes for them so you can see out) and the glass panes in cabin-parts.js.
export const WIN = { y: 1.22, w: 0.26, h: 0.32 };
export function windowList() {
  const list = [];
  for (let z = -3.9; z < 2.6; z += 1.0) {
    list.push([1, z]);
    if (z < DOOR.z0 - 0.5) list.push([-1, z]);
  }
  return list;
}

// Half cross-section (starboard side), floor to roof: [x, y] in metres.
const HALF = [
  [0.80, 0.00], [0.93, 0.18], [1.01, 0.42], [1.04, 0.70], [1.03, 0.98],
  [0.97, 1.25], [0.85, 1.50], [0.64, 1.71], [0.34, 1.84], [0.00, 1.88],
];

// The whole cross-section as a smooth curve: port floor → over the roof → starboard floor.
export function profileCurve() {
  const left = HALF.slice().reverse().map(([x, y]) => new THREE.Vector3(-x, y, 0)).reverse();
  const right = HALF.slice(0, -1).reverse().map(([x, y]) => new THREE.Vector3(x, y, 0));
  return new THREE.CatmullRomCurve3([...left, ...right], false, 'centripetal');
}

// How much the cross-section is scaled at a given z (1 = full size).
export function taper(z) {
  if (z <= TAPER_Z) return 1;
  const t = Math.min(1, (z - TAPER_Z) / (REAR_Z - TAPER_Z));
  return 1 - (1 - TAPER_END) * t * (2 - t);   // eases in
}

// Distance from the centre line to the wall at height y (full-size section).
export function wallX(y) {
  for (let i = 1; i < HALF.length; i++) {
    const [x0, y0] = HALF[i - 1], [x1, y1] = HALF[i];
    if (y <= y1) return x0 + (x1 - x0) * ((y - y0) / (y1 - y0));
  }
  return 0;
}

// Troop seats: 12 aluminium bucket seats down each wall (24 = the C-47's paratroop capacity).
export const SEAT_Y = 0.46, SEAT_COUNT = 12, SEAT_FIRST_Z = -4.4, SEAT_GAP = 0.62;
export const SEAT_X = 0.80;               // centre of a seated man's hips from the centre line
export function seatList() {
  const seats = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < SEAT_COUNT; i++) {
      seats.push({ side, index: i, x: side * SEAT_X, y: SEAT_Y, z: SEAT_FIRST_Z + i * SEAT_GAP });
    }
  }
  return seats;
}

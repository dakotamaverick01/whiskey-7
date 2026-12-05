// C-47 cabin — STAGE 2: real proportions from reference/cabin-and-night.md.
// The shell, floor and bulkheads are built here; the details come from cabin-parts.js and the
// measurements from cabin-shape.js. About a dozen draw calls in total.
// Axes: -Z = towards the cockpit, -X = port (left) side, where the jump door is.
import * as THREE from 'three';
import { FRONT_Z, REAR_Z, TAPER_END, DOOR, WIN, windowList, profileCurve, taper, wallX, seatList } from './cabin-shape.js';
import { seats, doorFrame, jumpLamps, anchorCable, windows, nightDome } from './cabin-parts.js';
import { applySkinDetail, flangedRibs, cabinStructure, crewRecess, bulkheadPlacards } from './cabin-detail.js';
import { floorRails, kitBags } from './cabin-kit.js';
import { applySurfaces } from './surfaces.js';

// The floor area you can walk on: the aisle between the seated men's knees. Used by controls.js.
export const WALK_BOUNDS = { minX: -0.3, maxX: 0.3, minZ: FRONT_Z + 0.45, maxZ: DOOR.z1 + 0.2 };
// Where you start: standing at the front of the aisle, looking aft down the cabin towards the door.
export const START = { x: 0, z: FRONT_Z + 0.75, yaw: Math.PI };

// The fuselage skin: rings of the cross-section along Z, with the door left open.
function shellGeometry() {
  const curve = profileCurve();
  const N = 49;
  const pts = curve.getSpacedPoints(N - 1);
  const zs = [];
  for (let z = FRONT_Z; z < REAR_Z - 0.01; z += 0.3) zs.push(z);
  const wins = windowList();
  zs.push(REAR_Z, DOOR.z0, DOOR.z1);
  for (const [, z] of wins) zs.push(z - WIN.w / 2, z + WIN.w / 2);
  zs.sort((a, b) => a - b);

  const pos = [], uv = [], idx = [];
  zs.forEach((z, j) => {
    const k = taper(z);
    pts.forEach((p, i) => { pos.push(p.x * k, p.y * k, z); uv.push(i / (N - 1), (z - FRONT_Z) / (REAR_Z - FRONT_Z)); });
  });
  for (let j = 0; j < zs.length - 1; j++) {
    const zm = (zs[j] + zs[j + 1]) / 2;
    for (let i = 0; i < N - 1; i++) {
      const xm = (pts[i].x + pts[i + 1].x) / 2, ym = (pts[i].y + pts[i + 1].y) / 2;
      const inDoor = xm < 0 && zm > DOOR.z0 && zm < DOOR.z1 && ym > DOOR.y0 && ym < DOOR.y1;
      const inWin = Math.abs(ym - WIN.y) < WIN.h / 2 &&
        wins.some(([side, z]) => Math.sign(xm) === side && Math.abs(zm - z) < WIN.w / 2);
      if (inDoor || inWin) continue;
      const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Make sure the faces point into the cabin (the roof normal must point down).
  const top = Math.floor(N / 2);
  if (g.attributes.normal.getY(top) > 0) { g.setIndex(idx.map((_, n) => idx[n - (n % 3) + [0, 2, 1][n % 3]])); g.computeVertexNormals(); }
  return g;
}

// A flat end wall in the shape of the cross-section, optionally with a doorway cut out.
function bulkheadGeometry(scale, hole) {
  const pts = profileCurve().getSpacedPoints(48);
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x * scale, p.y * scale)));
  if (hole) {
    const h = new THREE.Path();
    h.moveTo(hole.x0, hole.y0); h.lineTo(hole.x1, hole.y0); h.lineTo(hole.x1, hole.y1); h.lineTo(hole.x0, hole.y1);
    shape.holes.push(h);
  }
  return new THREE.ShapeGeometry(shape);
}

export function create(ctx) {
  const group = new THREE.Group();
  group.name = 'cabin';

  // Materials. Colours are starting values; lighting.js / looks.js retune them per look.
  const skin = new THREE.MeshStandardMaterial({ color: 0x6f7563, roughness: 0.8, metalness: 0.15, side: THREE.DoubleSide });
  applySkinDetail(skin);
  const metal = new THREE.MeshStandardMaterial({ color: 0x5a5e55, roughness: 0.6, metalness: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3b3c36, roughness: 0.8, metalness: 0.3 });   // the floor (metal plate)
  const glass = new THREE.MeshBasicMaterial({ color: 0x2a3a55, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const sky = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const redLamp = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  const greenLamp = new THREE.MeshBasicMaterial({ color: 0x0c2a12 });     // off until the green light

  group.add(new THREE.Mesh(shellGeometry(), skin));

  const floorW = wallX(0) * 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorW, REAR_Z - FRONT_Z), wood);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  // Forward cockpit bulkhead with open crew doorway leading into dark radio-rack recess.
  const front = new THREE.Mesh(bulkheadGeometry(1, { x0: -0.3, x1: 0.3, y0: 0.02, y1: 1.68 }), metal);
  front.position.z = FRONT_Z;
  group.add(front, crewRecess(), bulkheadPlacards());

  // Rear bulkhead (smaller: the fuselage has narrowed by here).
  const rear = new THREE.Mesh(bulkheadGeometry(TAPER_END), metal);
  rear.position.z = REAR_Z;
  rear.rotation.y = Math.PI;
  group.add(rear);

  const seatData = seatList();
  const kit = kitBags(seatData, WALK_BOUNDS);
  group.add(
    flangedRibs(metal), cabinStructure(metal), seats(metal),
    floorRails(metal), kit.mesh,
    doorFrame(metal), anchorCable(metal), windows(glass),
  );
  const lamps = jumpLamps(redLamp, greenLamp);
  group.add(lamps.red, lamps.green);
  ctx.plane.add(group);
  ctx.scene.add(nightDome(sky));      // the world outside: not part of the plane

  // Shared with other modules (read-only contract — see AGENTS.md).
  ctx.cabin = {
    group,
    jumpLightPos: lamps.redPos,
    doorPos: new THREE.Vector3(-(wallX(0.9)), 0.9, (DOOR.z0 + DOOR.z1) / 2),
    door: DOOR,
    walkBounds: WALK_BOUNDS,          // the story narrows this while the stick is standing
    seats: seatData,
    // `door` is the night outside the doorway (looks tint it), `glass` the windows.
    materials: { skin, metal, wood, glass, door: sky, redLamp, greenLamp },
  };
  applySurfaces(ctx);

  return { update() { kit.update(ctx); } };
}

// Builders for the cabin's details: ribs, stringers, seats, door frame, jump lights, anchor cable,
// windows and the night outside the door. Each returns ONE mesh (mostly instanced) so the whole
// cabin stays at a handful of draw calls. Used by cabin.js only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FRONT_Z, REAR_Z, TAPER_Z, DOOR, WIN, windowList, profileCurve, taper, wallX, SEAT_Y, SEAT_COUNT, SEAT_FIRST_Z, SEAT_GAP } from './cabin-shape.js';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();

function toPlain(g) {
  const out = g.index ? g.toNonIndexed() : g.clone();
  if (out.attributes.uv) out.deleteAttribute('uv');
  if (!out.attributes.normal) out.computeVertexNormals();
  return out;
}

// Ribs (fuselage frames): one tube following the cross-section, repeated along the cabin.
export function ribs(material) {
  const geo = new THREE.TubeGeometry(profileCurve(), 48, 0.022, 4, false);
  const zs = [];
  for (let z = FRONT_Z + 0.25; z < DOOR.z0 - 0.2; z += 0.5) zs.push(z);
  zs.push(DOOR.z0, DOOR.z1);                      // the door sits between two frames
  for (let z = DOOR.z1 + 0.48; z < REAR_Z; z += 0.48) zs.push(z);
  const mesh = new THREE.InstancedMesh(geo, material, zs.length);
  zs.forEach((z, i) => {
    const k = taper(z);
    mesh.setMatrixAt(i, m4.compose(v.set(0, 0, z), q.identity(), s.set(k, k, 1)));
  });
  mesh.name = 'ribs';
  return mesh;
}

// Stringers: thin strips running fore and aft along the walls and roof, broken at the door.
export function stringers(material) {
  const parts = [];
  const add = (x, y, z0, z1) => {
    const g = new THREE.BoxGeometry(0.03, 0.035, z1 - z0);
    g.translate(x, y, (z0 + z1) / 2);
    parts.push(g);
  };
  for (const y of [0.30, 0.95, 1.40, 1.70]) {
    const x = wallX(y) - 0.03;
    add(x, y, FRONT_Z, TAPER_Z);                                    // starboard
    if (y > DOOR.y1) add(-x, y, FRONT_Z, TAPER_Z);                  // port, above the door
    else { add(-x, y, FRONT_Z, DOOR.z0); add(-x, y, DOOR.z1, TAPER_Z); }
  }
  for (const x of [-0.42, 0.42]) add(x, 1.82, FRONT_Z, TAPER_Z);   // roof
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.name = 'stringers';
  return mesh;
}

// Helper: build a double-sided or single-sided grid patch from (u, v) -> [x, y, z].
function gridPatch(nu, nv, fn, flip) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv));
  }
  const row = nu + 1;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      if (flip) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return toPlain(g);
}

// Continuous pressed-metal bucket-seat troughs down both walls (NEON-013).
// One long row per side: dished pan per seat, raised front lip + tie-down rings, fluted front
// apron down to the floor, and a continuous back plate against the wall. One draw call.
export function seats(material) {
  const parts = [];
  const z0 = SEAT_FIRST_Z - SEAT_GAP / 2;
  const len = SEAT_COUNT * SEAT_GAP;
  const z1 = z0 + len;
  const zMid = (z0 + z1) / 2;
  const xFront = 0.60;                           // aisle edge of trough (clears shins & aisle)
  const xBack = wallX(SEAT_Y) - 0.032;           // against the fuselage ribs
  const ringBase = new THREE.TorusGeometry(0.017, 0.0038, 5, 10);

  for (const side of [-1, 1]) {
    // 1. Dished pressed-metal bucket pans (12 per side) with raised divider ridges.
    for (let i = 0; i < SEAT_COUNT; i++) {
      const za = z0 + i * SEAT_GAP;
      const pan = gridPatch(6, 8, (u, t) => {
        const x = side * (xFront + 0.012 + u * (xBack - xFront - 0.012));
        const z = za + t * SEAT_GAP;
        const ux = u * 2 - 1, vz = t * 2 - 1;
        const dish = Math.pow(Math.max(0, 1 - ux * ux), 0.72) * Math.pow(Math.max(0, 1 - vz * vz), 0.62) * 0.032;
        const edge = Math.exp(-Math.pow((1 - Math.abs(vz)) / 0.13, 2)) * 0.007;
        return [x, SEAT_Y - dish + edge, z];
      }, side < 0);
      parts.push(pan);
    }

    // 2. Raised rolled front lip along the full row.
    const lip = new THREE.BoxGeometry(0.028, 0.040, len);
    lip.translate(side * xFront, SEAT_Y + 0.014, zMid);
    parts.push(toPlain(lip));

    // 3. Tie-down rings along the front lip (one between each seat + ends).
    for (let k = 0; k <= SEAT_COUNT; k++) {
      const zr = z0 + k * SEAT_GAP;
      const tab = new THREE.BoxGeometry(0.024, 0.012, 0.022);
      tab.translate(side * (xFront - 0.002), SEAT_Y + 0.035, zr);
      parts.push(toPlain(tab));
      const ring = ringBase.clone();
      ring.rotateY(Math.PI / 2);
      ring.rotateZ(side * 0.55);                 // tilted slightly toward the aisle
      ring.translate(side * (xFront - 0.012), SEAT_Y + 0.044, zr);
      parts.push(toPlain(ring));
    }

    // 4. Fluted vertical front apron panel down to the floor + bottom rail + end caps.
    const flutes = SEAT_COUNT * 8;               // 4 pressed vertical ribs per seat
    const apron = gridPatch(flutes, 1, (t, vFrac) => {
      const z = z0 + t * len;
      const y = vFrac * (SEAT_Y - 0.004);
      const rib = (Math.round(t * flutes) % 2 === 0 ? 0.006 : -0.006);
      return [side * (xFront + 0.014 + rib), y, z];
    }, side > 0);
    parts.push(apron);

    const rail = new THREE.BoxGeometry(0.032, 0.018, len);
    rail.translate(side * (xFront + 0.012), 0.009, zMid);
    parts.push(toPlain(rail));

    for (const ze of [z0, z1]) {
      const cap = new THREE.BoxGeometry(xBack - xFront, SEAT_Y, 0.016);
      cap.translate(side * ((xFront + xBack) / 2), SEAT_Y / 2, ze);
      parts.push(toPlain(cap));
    }

    // 5. Continuous pressed-metal back plate against the wall + rolled top edge.
    const back = gridPatch(SEAT_COUNT * 2, 4, (t, vFrac) => {
      const z = z0 + t * len;
      const y = SEAT_Y + vFrac * 0.42;           // rises from 0.46 to 0.88
      const crease = Math.abs((t * SEAT_COUNT) % 1 - 0.5) > 0.44 ? -0.008 : 0;
      return [side * (wallX(y) - 0.034 + crease), y, z];
    }, side > 0);
    parts.push(back);

    const topRail = new THREE.BoxGeometry(0.022, 0.022, len);
    topRail.translate(side * (wallX(0.88) - 0.036), 0.88, zMid);
    parts.push(toPlain(topRail));
  }

  ringBase.dispose();
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  parts.forEach((g) => g.dispose());
  mesh.name = 'seats';
  return mesh;
}

// Door frame (thick posts and a header on the port wall) plus the jump light panel and lamps.
export function doorFrame(material) {
  const parts = [];
  const curve = profileCurve();
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const p = curve.getPoint(i / 80);                 // port half only: floor → roof
    if (p.y >= DOOR.y0 && p.y <= DOOR.y1 + 0.05) pts.push(p);
  }
  const postCurve = new THREE.CatmullRomCurve3(pts);
  for (const z of [DOOR.z0, DOOR.z1]) {
    const g = new THREE.TubeGeometry(postCurve, 16, 0.045, 5, false);
    g.translate(0, 0, z);
    parts.push(g);
  }
  const header = new THREE.BoxGeometry(0.09, 0.08, DOOR.z1 - DOOR.z0 + 0.09);
  header.translate(-(wallX(DOOR.y1) - 0.02), DOOR.y1, (DOOR.z0 + DOOR.z1) / 2);
  const sill = new THREE.BoxGeometry(0.22, 0.03, DOOR.z1 - DOOR.z0);
  sill.translate(-(wallX(0.02) - 0.08), 0.015, (DOOR.z0 + DOOR.z1) / 2);
  // Jump light box on the wall just forward of the door, at about eye level.
  const panel = new THREE.BoxGeometry(0.07, 0.26, 0.15);
  panel.translate(-(wallX(1.45) - 0.05), 1.45, DOOR.z0 - 0.16);
  parts.push(header, sill, panel);
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.name = 'doorFrame';
  return mesh;
}

// The two lamps on the jump light panel. Returns { red, green, redPos }.
export function jumpLamps(redMat, greenMat) {
  const x = -(wallX(1.45) - 0.09), z = DOOR.z0 - 0.16;
  const geo = new THREE.SphereGeometry(0.035, 10, 8);
  const red = new THREE.Mesh(geo, redMat); red.position.set(x, 1.51, z);
  const green = new THREE.Mesh(geo, greenMat); green.position.set(x, 1.39, z);
  return { red, green, redPos: red.position.clone() };
}

// Anchor line cable down the centre of the roof, with brackets, ending just past the door.
export function anchorCable(material) {
  const y = 1.74, z0 = FRONT_Z + 0.3, z1 = DOOR.z1 + 0.25;
  const cable = new THREE.CylinderGeometry(0.008, 0.008, z1 - z0, 5);
  cable.rotateX(Math.PI / 2); cable.translate(0, y, (z0 + z1) / 2);
  const parts = [cable];
  for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 5) {
    const b = new THREE.BoxGeometry(0.025, 1.87 - y, 0.04);
    b.translate(0, (1.87 + y) / 2, z);
    parts.push(b);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.name = 'anchorCable';
  return mesh;
}

// Window glass along both walls: a faint sheen over real holes in the shell (one draw call).
export function windows(material) {
  const geo = new THREE.PlaneGeometry(WIN.w, WIN.h);
  const y = WIN.y, list = windowList();
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  const e = new THREE.Euler();
  list.forEach(([side, z], i) => {
    const slope = Math.atan2(wallX(y + 0.1) - wallX(y - 0.1), 0.2);   // walls lean in above the waist
    e.set(0, -side * Math.PI / 2, 0);                                 // face into the cabin
    q.setFromEuler(e);
    const lean = new THREE.Quaternion().setFromAxisAngle(v.set(0, 0, 1), -side * slope);
    q.premultiply(lean);
    mesh.setMatrixAt(i, m4.compose(v.set(side * (wallX(y) - 0.012), y, z), q, s.set(1, 1, 1)));
  });
  mesh.name = 'windows';
  return mesh;
}

// The night outside the door: a big dome, dark sky fading to a pale moonlit haze at the horizon
// and black sea below, plus the moon high on the port side. Placeholder until stage 3.
export function nightDome(material) {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const pos = geo.attributes.position, col = [];
  const top = new THREE.Color(0.10, 0.13, 0.22), hz = new THREE.Color(0.55, 0.62, 0.78), sea = new THREE.Color(0.03, 0.04, 0.06);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) / 400;               // -1 (down) … 1 (up)
    if (h >= 0) c.lerpColors(hz, top, Math.pow(h, 0.45));
    else c.lerpColors(hz, sea, Math.min(1, Math.pow(-h, 0.35) * 1.4));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const dome = new THREE.Mesh(geo, material);
  dome.name = 'nightDome';
  dome.position.y = 1;
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24),
    new THREE.MeshBasicMaterial({ color: 0xe8ecf4, fog: false }));
  moon.position.set(-300, 130, -90);   // ~22° up, port side ahead (GROK-002: ~20–23° at 01:19 DBST)
  moon.lookAt(0, 1, 0);
  dome.add(moon);
  return dome;
}

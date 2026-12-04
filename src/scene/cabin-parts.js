// Builders for the cabin's details: ribs, stringers, seats, door frame, jump lights, anchor cable,
// windows and the night outside the door. Each returns ONE mesh (mostly instanced) so the whole
// cabin stays at a handful of draw calls. Used by cabin.js only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FRONT_Z, REAR_Z, TAPER_Z, DOOR, profileCurve, taper, wallX, seatList } from './cabin-shape.js';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();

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

// Aluminium bucket seats down both walls: pan, back plate against the wall, a front leg.
export function seats(material) {
  const pan = new THREE.BoxGeometry(0.36, 0.035, 0.46); pan.translate(0.02, 0, 0);
  const lip = new THREE.BoxGeometry(0.03, 0.06, 0.46); lip.translate(0.19, 0.02, 0);
  const back = new THREE.BoxGeometry(0.025, 0.40, 0.44); back.translate(-0.19, 0.22, 0);
  const leg = new THREE.BoxGeometry(0.03, 0.46, 0.03); leg.translate(0.12, -0.23, 0);
  const geo = mergeGeometries([pan, lip, back, leg]);
  const list = seatList();
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((st, i) => {
    q.setFromAxisAngle(v.set(0, 1, 0), st.side < 0 ? 0 : Math.PI);   // port seats face +X
    mesh.setMatrixAt(i, m4.compose(v.set(st.side * (wallX(0.45) - 0.21), 0.45, st.z), q, s.set(1, 1, 1)));
  });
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

// Small windows along both walls, glowing faintly with the night outside (one draw call).
export function windows(material) {
  const geo = new THREE.PlaneGeometry(0.26, 0.32);
  const y = 1.22, list = [];
  for (let z = -3.9; z < 2.6; z += 1.0) {
    list.push([1, z]);
    if (z < DOOR.z0 - 0.5) list.push([-1, z]);
  }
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

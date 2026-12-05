// C-47 cabin floor rails, tie-down rings and floor kit bags (NEON-013).
// Built from cabin.js. Two draw calls total: one merged metal mesh for the floor rails + rings,
// and one InstancedMesh for the lumpy canvas kit bags and rolled items tucked by the men's boots.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FRONT_Z, REAR_Z, DOOR } from './cabin-shape.js';

function toPlain(g) {
  const out = g.index ? g.toNonIndexed() : g.clone();
  if (out.attributes.uv) out.deleteAttribute('uv');
  if (!out.attributes.normal) out.computeVertexNormals();
  return out;
}

function seeded(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

// 1. Two parallel cargo floor rails down the aisle + tie-down rings (one draw call).
export function floorRails(material) {
  const parts = [];
  const z0 = FRONT_Z + 0.14, z1 = REAR_Z - 0.14;
  const len = z1 - z0, zMid = (z0 + z1) / 2;

  const addBox = (w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    parts.push(toPlain(g));
    g.dispose();
  };

  // Twin-lipped channel rails at x = ±0.20 (as in c47-cabin-troop-seats-wartime.jpg).
  for (const side of [-1, 1]) {
    const rx = side * 0.20;
    addBox(0.068, 0.005, len, rx, 0.0025, zMid);
    addBox(0.015, 0.014, len, rx - 0.024, 0.009, zMid);
    addBox(0.015, 0.014, len, rx + 0.024, 0.009, zMid);
  }

  // Floor tie-down rings along the rails and near the seat aprons.
  const ringBase = new THREE.TorusGeometry(0.018, 0.0038, 5, 10);
  ringBase.rotateX(Math.PI / 2);
  const addRing = (x, z, rotY) => {
    addBox(0.044, 0.006, 0.044, x, 0.003, z);
    const r = ringBase.clone();
    r.rotateY(rotY);
    r.translate(x, 0.009, z);
    parts.push(toPlain(r));
    r.dispose();
  };

  for (let z = FRONT_Z + 0.55; z < REAR_Z - 0.4; z += 0.96) {
    addRing(-0.20, z, 0);
    addRing(0.20, z, Math.PI);
    // Outer floor tie-down rings clear of the jump door sill.
    if (z < DOOR.z0 - 0.15) addRing(-0.55, z + 0.25, 0.4);
    if (z < 2.6) addRing(0.55, z + 0.25, -0.4);
  }
  ringBase.dispose();

  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  parts.forEach((g) => g.dispose());
  mesh.name = 'floorRails';
  return mesh;
}

// Lumpy stuffed canvas bag unit geometry: width/depth/height ~1 m, flat bottom at y = 0.
function buildBagGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1, 4, 3, 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // Shift y from [-0.5, 0.5] to [0, 1] so the base sits flush on the floor.
    let yn = y + 0.5;
    // Soften corners into a stuffed pillow/duffel silhouette.
    const r = Math.hypot(x * 2, (yn - 0.45) * 1.9, z * 2);
    const round = r > 0.001 ? 0.82 / Math.pow(r, 0.22) : 1;
    x *= round; z *= round;
    // Slight top pinch + organic canvas lumpiness.
    const topPinch = 1 - 0.16 * Math.max(0, yn - 0.5);
    const lump = 1 + 0.08 * Math.sin(x * 7.5 + z * 5.2) + 0.06 * Math.cos(z * 6.8 - yn * 4.5);
    x *= topPinch * lump;
    z *= topPinch * lump;
    yn = yn < 0.06 ? 0 : Math.min(1, yn * (0.94 + 0.08 * Math.cos(x * 5.0 + z * 4.0)));
    pos.setXYZ(i, x, yn, z);
  }
  g.computeVertexNormals();

  // Subtle vertex shading: darker near the floor crease and side folds, lighter on upper canvas.
  const nonIdx = g.toNonIndexed();
  g.dispose();
  const p = nonIdx.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const py = p.getY(i), px = p.getX(i), pz = p.getZ(i);
    const seam = Math.abs(pz) < 0.08 ? 0.86 : 1.0;
    const shade = (0.72 + 0.28 * Math.pow(py, 0.6)) * seam * (0.94 + 0.06 * Math.sin(px * 9 + pz * 7));
    col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade * 0.96;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return nonIdx;
}

// 2. Lumpy canvas kit bags and rolled items on the floor in front of seated men (one InstancedMesh).
// Kept strictly clear of walkBounds; hidden automatically when the stick stands up.
export function kitBags(seats, walkBounds) {
  const rand = seeded(60644);
  const walkEdge = Math.max(Math.abs(walkBounds.minX), Math.abs(walkBounds.maxX)) + 0.008; // strictly > 0.30
  const apronX = 0.585;                           // seat front apron sits at 0.60

  const items = [];
  // Place varied kit bags and rolled items between/beside seated troopers' boots (indices 2..10) + jumpmaster.
  for (const st of seats) {
    if (st.index < 2) continue;
    if (st.index === 11 && st.side > 0) continue; // your empty seat: keep clear
    if (rand() < 0.12) continue;                  // natural gaps so it isn't a uniform line

    const isRoll = rand() < 0.30;
    const sx = isRoll ? 0.12 + rand() * 0.035 : 0.17 + rand() * 0.05;
    const sy = isRoll ? 0.12 + rand() * 0.03 : 0.16 + rand() * 0.065;
    const sz = isRoll ? 0.34 + rand() * 0.10 : 0.19 + rand() * 0.07;
    const yaw = isRoll ? (rand() - 0.5) * 0.26 : (rand() - 0.5) * 0.75;

    // Effective X half-extent after yaw rotation so no corner crosses walkEdge or clips the apron.
    const halfX = 0.5 * (Math.abs(Math.cos(yaw)) * sx + Math.abs(Math.sin(yaw)) * sz);
    const minAbsX = walkEdge + halfX;
    const maxAbsX = Math.max(minAbsX, apronX - halfX);
    // Bias slightly toward the boot line so bags sit between boots rather than buried under knees.
    const absX = minAbsX + Math.pow(rand(), 1.5) * (maxAbsX - minAbsX);
    const zOff = (st.index % 2 === 0 ? 0.24 : -0.22) + (rand() - 0.5) * 0.10;

    items.push({ x: st.side * absX, z: st.z + zOff, sx, sy, sz, yaw });
  }

  const geo = buildBagGeometry();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  mesh.name = 'kitBags';

  const palette = [0x54523b, 0x5f5a42, 0x484936, 0x645c44, 0x4c4a38, 0x59543e];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();

  items.forEach((it, i) => {
    e.set(0, it.yaw, 0);
    q.setFromEuler(e);
    mesh.setMatrixAt(i, m.compose(p.set(it.x, 0, it.z), q, sc.set(it.sx, it.sy, it.sz)));
    c.setHex(palette[Math.floor(rand() * palette.length)]);
    mesh.setColorAt(i, c);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  let hidden = false;
  function update(ctx) {
    if (hidden) return;
    const st = ctx.stick;
    if (!st) return;
    const stood =
      (typeof st.lastZ === 'function' && Number.isFinite(st.lastZ())) ||
      (typeof st.remaining === 'function' && st.seats && st.remaining() < st.seats.length);
    if (stood) {
      hidden = true;
      mesh.visible = false;
    }
  }

  return { mesh, update };
}

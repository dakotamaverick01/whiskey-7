// C-47 cabin wall, window and forward-bulkhead detail (NEON-013).
// Adds riveted skin texture, flanged fuselage ribs, dense stringers + ceiling spine, square
// round-cornered window frames, pressed oval bulkhead panels, open crew door with radio rack
// beyond, two "NO SMOKING" placards and a red-cross first-aid box. Used by cabin.js only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FRONT_Z, REAR_Z, TAPER_Z, DOOR, WIN, windowList, profileCurve, taper, wallX } from './cabin-shape.js';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();

function toPlain(g) {
  const out = g.index ? g.toNonIndexed() : g.clone();
  if (out.attributes.uv) out.deleteAttribute('uv');
  if (!out.attributes.normal) out.computeVertexNormals();
  return out;
}

// 1. Subtle riveted aluminum panel texture (512x512, drawn in code) applied to the shell skin.
// Near-white base so lighting.js's per-look skin colour keeps the exact NEON-007b brightness.
export function applySkinDetail(skin) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#f2f3ef';
  g.fillRect(0, 0, 512, 512);

  // Subtle sheet-to-sheet tone variation.
  const panels = [
    [0, 0, 256, 170, '#eceee9'], [256, 0, 256, 170, '#f4f5f1'],
    [0, 170, 256, 171, '#f5f6f2'], [256, 170, 256, 171, '#ebede8'],
    [0, 341, 256, 171, '#eff0ec'], [256, 341, 256, 171, '#f3f4f0'],
  ];
  for (const [x, y, w, h, col] of panels) { g.fillStyle = col; g.fillRect(x, y, w, h); }

  // Panel lap seams (dark hairlines + faint highlight edge).
  const xs = [0, 256], ys = [0, 170, 341];
  g.fillStyle = 'rgba(28,32,26,0.34)';
  for (const x of xs) g.fillRect(x, 0, 2, 512);
  for (const y of ys) g.fillRect(0, y, 512, 2);
  g.fillStyle = 'rgba(255,255,255,0.28)';
  for (const x of xs) g.fillRect(x + 2, 0, 1, 512);
  for (const y of ys) g.fillRect(0, y + 2, 512, 1);

  // Rows of small rivets along seams and mid-panel stringer lines.
  const rivet = (x, y) => {
    g.fillStyle = 'rgba(24,28,22,0.36)';
    g.fillRect(x, y, 2, 2);
    g.fillStyle = 'rgba(255,255,255,0.30)';
    g.fillRect(x + 2, y, 1, 1);
  };
  for (const x of xs) {
    for (let y = 6; y < 512; y += 12) { rivet((x + 6) % 512, y); rivet((x + 504) % 512, y); }
  }
  for (const y of [...ys, 85, 256, 426]) {
    for (let x = 6; x < 512; x += 12) { rivet(x, (y + 5) % 512); if (ys.includes(y)) rivet(x, (y + 505) % 512); }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  skin.map = tex;
  skin.needsUpdate = true;
}

// 2. Flanged fuselage ribs (~0.5 m spacing): T-profile web + flat inner flange catching light.
export function flangedRibs(material) {
  const pts = profileCurve().getSpacedPoints(44);
  // 6-vertex open T-profile (outer web + wide inner flange) swept along the cross-section.
  const prof = [
    [0.002, -0.007], [0.042, -0.007], [0.042, -0.022],
    [0.049, -0.022], [0.049, 0.022], [0.042, 0.022],
    [0.042, 0.007], [0.002, 0.007],
  ];
  const m = prof.length, pos = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    const tx = next.x - prev.x, ty = next.y - prev.y;
    const tl = Math.hypot(tx, ty) || 1;
    // Inward normal pointing toward cabin centre (0, 0.9).
    let nx = -ty / tl, ny = tx / tl;
    if (nx * (-p.x) + ny * (0.9 - p.y) < 0) { nx = -nx; ny = -ny; }
    for (const [r, dz] of prof) pos.push(p.x + nx * r, p.y + ny * r, dz);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j, b = a + 1, c = a + m, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  // Rib Z positions: every 0.5 m starting at FRONT_Z + 0.25 (clears every window by >= 0.22 m).
  const zs = [];
  for (let z = FRONT_Z + 0.25; z < DOOR.z0 - 0.15; z += 0.5) zs.push(z);
  zs.push(DOOR.z0, DOOR.z1);
  for (let z = DOOR.z1 + 0.45; z < REAR_Z - 0.1; z += 0.45) zs.push(z);

  const mesh = new THREE.InstancedMesh(geo, material, zs.length);
  zs.forEach((z, i) => {
    const k = taper(z);
    mesh.setMatrixAt(i, m4.compose(v.set(0, 0, z), q.identity(), s.set(k, k, 1)));
  });
  mesh.name = 'flangedRibs';
  return mesh;
}

// Helper: rounded-rectangle Shape / Path centred at (0, 0).
function roundedRectPath(path, w, h, r) {
  const hw = w / 2, hh = h / 2, cr = Math.min(r, hw * 0.95, hh * 0.95);
  path.moveTo(-hw + cr, -hh);
  path.lineTo(hw - cr, -hh);
  path.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  path.lineTo(hw, hh - cr);
  path.quadraticCurveTo(hw, hh, hw - cr, hh);
  path.lineTo(-hw + cr, hh);
  path.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  path.lineTo(-hw, -hh + cr);
  path.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
}

// 3. Merged structural metal: dense stringers, ceiling spine, rounded window frames,
// forward bulkhead pressed oval panels, crew door jamb and radio rack beyond. One draw call.
export function cabinStructure(material) {
  const parts = [];
  const addBox = (w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    parts.push(toPlain(g));
    g.dispose();
  };

  // A. Dense longitudinal stringers along walls (framing windows at 1.03 & 1.40) and ceiling.
  const addRun = (x, y, z0, z1, bw = 0.022, bh = 0.024) => addBox(bw, bh, z1 - z0, x, y, (z0 + z1) / 2);
  for (const y of [0.22, 0.56, 0.88, 1.03, 1.40, 1.56, 1.69, 1.79]) {
    const x = wallX(y) - 0.026;
    addRun(x, y, FRONT_Z, TAPER_Z);
    if (y > DOOR.y1) addRun(-x, y, FRONT_Z, TAPER_Z);
    else { addRun(-x, y, FRONT_Z, DOOR.z0); addRun(-x, y, DOOR.z1, TAPER_Z); }
  }
  // Roof stringers + central overhead duct/spine (distinctive feature in both wartime photos).
  for (const [rx, ry] of [[0.50, 1.76], [0.26, 1.84]]) {
    addRun(rx, ry, FRONT_Z, TAPER_Z, 0.022, 0.020);
    addRun(-rx, ry, FRONT_Z, TAPER_Z, 0.022, 0.020);
  }
  addRun(0, 1.855, FRONT_Z, TAPER_Z, 0.24, 0.028);

  // B. Square round-cornered window frames at every windowList() opening.
  const winShape = new THREE.Shape();
  roundedRectPath(winShape, WIN.w + 0.076, WIN.h + 0.076, 0.056);
  const winHole = new THREE.Path();
  roundedRectPath(winHole, WIN.w - 0.008, WIN.h - 0.008, 0.040);
  winShape.holes.push(winHole);
  const frameBase = new THREE.ExtrudeGeometry(winShape, { depth: 0.028, bevelEnabled: false, curveSegments: 3 });
  frameBase.translate(0, 0, -0.014);
  const e = new THREE.Euler();
  const slope = Math.atan2(wallX(WIN.y + 0.1) - wallX(WIN.y - 0.1), 0.2);
  for (const [side, z] of windowList()) {
    const f = frameBase.clone();
    e.set(0, -side * Math.PI / 2, 0);
    q.setFromEuler(e);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(v.set(0, 0, 1), -side * slope));
    f.applyMatrix4(m4.compose(v.set(side * (wallX(WIN.y) - 0.018), WIN.y, z), q, s.set(1, 1, 1)));
    parts.push(toPlain(f));
    f.dispose();
  }
  frameBase.dispose();

  // C. Forward bulkhead: pressed horizontal oval panels flanking the open crew doorway.
  for (const side of [-1, 1]) {
    for (const py of [0.38, 0.67, 0.96, 1.25]) {
      const innerX = 0.355;
      const outerX = Math.max(innerX + 0.18, wallX(py) - 0.10);
      const pw = outerX - innerX, ph = 0.185;
      const sh = new THREE.Shape();
      roundedRectPath(sh, pw, ph, ph * 0.46);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.020, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.009, bevelSegments: 1, curveSegments: 4 });
      g.translate(side * (innerX + pw / 2), py, FRONT_Z + 0.002);
      parts.push(toPlain(g));
      g.dispose();
    }
    // Vertical door jamb + header frame around the crew doorway (x = ±0.30, y = 0.02..1.68).
    addBox(0.036, 1.68, 0.048, side * 0.312, 0.85, FRONT_Z + 0.008);
  }
  addBox(0.66, 0.045, 0.048, 0, 1.69, FRONT_Z + 0.008);
  addBox(0.64, 0.026, 0.052, 0, 0.025, FRONT_Z + 0.008);

  // D. Radio rack & crew-compartment framing visible through the open forward crew doorway.
  addBox(0.03, 1.55, 0.03, -0.26, 0.80, FRONT_Z - 0.55);
  addBox(0.03, 1.55, 0.03, 0.26, 0.80, FRONT_Z - 0.55);
  // Starboard radio operator rack shelves and stacked radio receiver/transmitter boxes.
  addBox(0.28, 0.022, 0.55, 0.24, 0.72, FRONT_Z - 0.62);
  addBox(0.26, 0.24, 0.36, 0.22, 0.86, FRONT_Z - 0.58);
  addBox(0.28, 0.022, 0.55, 0.24, 1.02, FRONT_Z - 0.62);
  addBox(0.24, 0.22, 0.34, 0.23, 1.15, FRONT_Z - 0.60);
  // Port navigator table edge & overhead frame beyond.
  addBox(0.24, 0.024, 0.52, -0.24, 0.82, FRONT_Z - 0.68);
  addBox(0.20, 0.18, 0.28, -0.23, 0.93, FRONT_Z - 0.72);
  addBox(0.56, 0.04, 0.04, 0, 1.56, FRONT_Z - 0.85);

  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  parts.forEach((g) => g.dispose());
  mesh.name = 'cabinStructure';
  return mesh;
}

// 4. Dark crew-compartment recess behind the open forward bulkhead doorway (replaces closed door).
export function crewRecess() {
  const geo = new THREE.BoxGeometry(1.06, 1.82, 1.35);
  geo.translate(0, 0.91, FRONT_Z - 0.685);
  const mat = new THREE.MeshStandardMaterial({ color: 0x0e1110, roughness: 0.96, metalness: 0.05, side: THREE.BackSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'crewRecess';
  return mesh;
}

// 5. Two "NO SMOKING" placards + red-cross first-aid box on the forward bulkhead (one draw call).
export function bulkheadPlacards() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');

  // Top half (v: 0.5..1.0): wartime "NO SMOKING" metal placard.
  g.fillStyle = '#c8c4b2';
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#1c1e1a';
  g.lineWidth = 8;
  g.strokeRect(10, 10, 492, 108);
  g.fillStyle = '#1b1d19';
  g.font = 'bold 58px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('NO SMOKING', 256, 66);

  // Bottom-left (u: 0..0.5, v: 0..0.5): red-cross first-aid box front face.
  g.fillStyle = '#c6c4b4';
  g.fillRect(0, 128, 256, 128);
  g.strokeStyle = '#3a3c34';
  g.lineWidth = 6;
  g.strokeRect(6, 134, 244, 116);
  // Red cross
  g.fillStyle = '#a8221c';
  g.fillRect(108, 146, 40, 74);
  g.fillRect(91, 163, 74, 40);
  g.fillStyle = '#1e201c';
  g.font = 'bold 21px sans-serif';
  g.fillText('FIRST AID', 128, 236);

  // Bottom-right (u: 0.5..1.0, v: 0..0.5): painted metal sides for the first-aid box.
  g.fillStyle = '#8b8d7e';
  g.fillRect(256, 128, 256, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.12 });

  const mapUV = (geo, u0, u1, v0, v1) => {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    }
    return geo.index ? geo.toNonIndexed() : geo;
  };

  const parts = [];
  // Two "NO SMOKING" placards flanking the crew doorway (high, clear of indicator dots at y=1.40).
  for (const sx of [-0.54, 0.54]) {
    const p = mapUV(new THREE.PlaneGeometry(0.26, 0.068), 0, 1, 0.5, 1);
    p.translate(sx, 1.49, FRONT_Z + 0.022);
    parts.push(p);
  }

  // Red-cross first-aid box mounted on the port side of the forward bulkhead.
  const box = new THREE.BoxGeometry(0.20, 0.145, 0.058).toNonIndexed();
  const uv = box.attributes.uv;
  // BoxGeometry face order: +x, -x, +y, -y, +z (index 24..29), -z.
  for (let i = 0; i < uv.count; i++) {
    const isFront = i >= 24 && i < 30;
    const u0 = isFront ? 0 : 0.52, u1 = isFront ? 0.5 : 0.98;
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), uv.getY(i) * 0.5);
  }
  box.translate(-0.57, 1.15, FRONT_Z + 0.032);
  parts.push(box);

  const mesh = new THREE.Mesh(mergeGeometries(parts), mat);
  parts.forEach((g) => g.dispose());
  mesh.name = 'bulkheadPlacards';
  return mesh;
}

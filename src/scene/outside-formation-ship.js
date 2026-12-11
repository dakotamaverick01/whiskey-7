// Douglas C-47 Skytrain geometry builder for the trailing formation (NEON-060).
// Split out from outside-formation.js. Single merged BufferGeometry (~4.8k tris/ship),
// nose toward -Z, wingspan 29.3 m. UV encodes (materialId, ambientOcclusion):
//   mat 0 = painted airframe (OD top / Neutral Grey belly / invasion stripes in shader)
//   mat 1 = dark cockpit glazing & astrodome
//   mat 2 = dark gunmetal / radial engine face / tires / exhausts / spinner
//   mat 3 = cabin window glazing
const { PI, cos, sin, sqrt, max } = Math;

function mergeParts(THREE, list) {
  let nV = 0;
  const parts = list.map(([geo, mat, ao]) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    nV += g.attributes.position.count;
    return [g, geo, mat, ao];
  });
  const pos = new Float32Array(nV * 3);
  const nrm = new Float32Array(nV * 3);
  const uv = new Float32Array(nV * 2);
  let o = 0;
  for (const [g, orig, mat, ao] of parts) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const c = g.attributes.position.count;
    pos.set(p, o * 3);
    nrm.set(n, o * 3);
    for (let i = 0; i < c; i++) {
      const k = (o + i) * 2;
      uv[k] = mat;
      uv[k + 1] = ao;
    }
    o += c;
    if (g !== orig) g.dispose();
    orig.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

function makeLoft(THREE, rings, cap0 = true, cap1 = true) {
  const k = rings.length;
  const m = rings[0].length;
  const v = [];
  const idx = [];
  for (let s = 0; s < k; s++) {
    for (let i = 0; i < m; i++) v.push(...rings[s][i]);
  }
  for (let s = 0; s < k - 1; s++) {
    const r0 = s * m;
    const r1 = r0 + m;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      idx.push(r0 + i, r0 + j, r1 + j, r0 + i, r1 + j, r1 + i);
    }
  }
  const cap = (ri, rev) => {
    const r = rings[ri];
    const c = [0, 0, 0];
    for (let i = 0; i < m; i++) {
      c[0] += r[i][0] / m;
      c[1] += r[i][1] / m;
      c[2] += r[i][2] / m;
    }
    const ci = v.length / 3;
    v.push(...c);
    const b = v.length / 3;
    for (let i = 0; i < m; i++) v.push(...r[i]);
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      idx.push(ci, b + (rev ? j : i), b + (rev ? i : j));
    }
  };
  if (cap0) cap(0, true);
  if (cap1) cap(k - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const naca = (u) =>
  2.969 * sqrt(max(u, 0)) - 1.26 * u - 3.516 * u * u + 2.843 * u * u * u - 1.015 * u * u * u * u;

const mirror = (a) => [...a.slice(1).reverse().map(([x, ...r]) => [-x, ...r]), ...a];

function wingRing(x, y, zL, zT, th, cb = 0.22) {
  const ch = zT - zL;
  const pts = [];
  const h = 11;
  for (let i = 0; i < h; i++) {
    const u = 0.5 * (1 - cos((i / (h - 1)) * PI));
    pts.push([x, y + cb * th * 4 * u * (1 - u) + th * naca(u) * 0.55, zL + u * ch]);
  }
  for (let i = h - 2; i >= 1; i--) {
    const u = 0.5 * (1 - cos((i / (h - 1)) * PI));
    pts.push([x, y + cb * th * 4 * u * (1 - u) - th * naca(u) * 0.4675, zL + u * ch]);
  }
  return pts;
}

function finRing(y, zL, zT, hw) {
  const ch = zT - zL;
  const pts = [];
  const h = 9;
  for (let i = 0; i < h; i++) {
    const u = 0.5 * (1 - cos((1 - i / (h - 1)) * PI));
    pts.push([hw * naca(u) * 0.55, y, zL + u * ch]);
  }
  for (let i = h - 2; i >= 1; i--) {
    const u = 0.5 * (1 - cos((1 - i / (h - 1)) * PI));
    pts.push([-hw * naca(u) * 0.55, y, zL + u * ch]);
  }
  return pts;
}

export function buildC47Geometry(THREE) {
  const P = [];
  const add = (g, m, a) => P.push([g, m, a]);
  const box = (w, h, d, rx, ry, rz, x, y, z, m, a) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    add(g, m, a);
  };
  const cyl = (r0, r1, h, seg, rx, rz, x, y, z, m, a) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, seg);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    add(g, m, a);
  };

  // 1. Fuselage: rounded nose, crisp stepped cockpit brow, cylindrical cabin, tapered tail cone.
  // [z, halfWidth, yTop, yBottom, bellyFlatness]
  const fSt = [
    [-9.75, 0.03, -0.36, -0.44, 0],
    [-9.62, 0.24, -0.14, -0.62, 0],
    [-9.36, 0.48, 0.08, -0.82, 0.02],
    [-8.95, 0.72, 0.28, -0.98, 0.05],
    [-8.35, 0.92, 0.48, -1.12, 0.08],
    [-7.65, 1.05, 0.60, -1.18, 0.10],
    [-7.18, 1.09, 0.65, -1.21, 0.12],
    [-6.62, 1.14, 1.18, -1.23, 0.14],
    [-5.95, 1.18, 1.33, -1.24, 0.15],
    [-4.80, 1.20, 1.35, -1.25, 0.16],
    [-2.80, 1.20, 1.35, -1.25, 0.16],
    [-0.40, 1.20, 1.35, -1.25, 0.16],
    [1.60, 1.17, 1.33, -1.22, 0.15],
    [3.30, 1.05, 1.25, -1.07, 0.12],
    [5.00, 0.87, 1.13, -0.84, 0.08],
    [6.60, 0.66, 0.99, -0.56, 0.04],
    [8.05, 0.44, 0.85, -0.25, 0],
    [9.25, 0.25, 0.73, 0.05, 0],
    [9.98, 0.10, 0.63, 0.25, 0],
    [10.28, 0.02, 0.55, 0.42, 0],
  ];
  add(
    makeLoft(
      THREE,
      fSt.map(([z, rx, yT, yB, fl]) => {
        const yc = (yT + yB) * 0.5;
        const ry = (yT - yB) * 0.5;
        const ring = [];
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * PI * 2;
          const sa = sin(a);
          ring.push([cos(a) * rx, yc + sa * ry + (sa < 0 && fl > 0 ? sa * sa * ry * fl : 0), z]);
        }
        return ring;
      })
    ),
    0,
    1.0
  );

  // 2. Stepped V-windshield dark glazing band, quarter panes, side cockpit panes, astrodome & cabin windows.
  for (const s of [-1, 1]) {
    box(0.68, 0.46, 0.07, -0.34, s * -0.42, 0, s * 0.35, 0.94, -6.80, 1, 1.0);
    box(0.46, 0.42, 0.07, -0.18, s * -1.08, 0, s * 0.80, 0.93, -6.58, 1, 0.98);
    box(0.07, 0.39, 0.96, 0, 0, s * 0.12, s * 1.00, 0.93, -6.08, 1, 0.95);
    for (let i = 0; i < 7; i++) {
      box(0.05, 0.31, 0.42, 0, 0, 0, s * 1.19, 0.33, -4.15 + i * 0.95, 3, 0.9);
    }
  }
  box(0.08, 0.52, 0.16, -0.34, 0, 0, 0, 0.95, -6.96, 0, 0.88);
  const dome = new THREE.SphereGeometry(0.24, 10, 6, 0, PI * 2, 0, PI * 0.55);
  dome.translate(0, 1.31, -5.05);
  add(dome, 1, 1.0);

  // 3. Wings: flat center section, classic swept leading edge, 6 deg outer dihedral & rounded tips.
  const wHalf = [
    [0.0, -0.78, -3.12, 1.38, 0.45],
    [1.5, -0.78, -3.12, 1.38, 0.45],
    [3.4, -0.78, -3.08, 1.38, 0.43],
    [5.2, -0.59, -2.62, 1.36, 0.36],
    [7.4, -0.35, -2.06, 1.33, 0.30],
    [9.8, -0.10, -1.45, 1.28, 0.24],
    [12.0, 0.13, -0.88, 1.20, 0.18],
    [13.45, 0.28, -0.48, 1.10, 0.14],
    [14.15, 0.35, -0.18, 0.96, 0.10],
    [14.52, 0.39, 0.10, 0.72, 0.05],
    [14.66, 0.41, 0.30, 0.52, 0.02],
  ];
  add(
    makeLoft(
      THREE,
      mirror(wHalf).map(([x, y, zl, zt, th]) => wingRing(x, y, zl, zt, th, 0.22))
    ),
    0,
    0.96
  );

  // Subtle wing-root fairings blending lower fuselage into wing center section.
  for (const s of [-1, 1]) {
    box(0.46, 0.34, 4.30, 0, 0, s * -0.35, s * 1.18, -0.66, -0.88, 0, 0.88);
  }

  // 4. Twin Pratt & Whitney R-1830 nacelles, lipped cowls, recessed engine faces, scoops, tires & hubs.
  // Spinning translucent prop discs are rendered in a dedicated instanced pass.
  const nPr = [
    [-4.68, 0.52],
    [-4.58, 0.66],
    [-4.38, 0.74],
    [-3.82, 0.76],
    [-3.25, 0.74],
    [-2.50, 0.70],
    [-1.50, 0.63],
    [-0.50, 0.52],
    [0.32, 0.34],
    [0.78, 0.12],
    [0.95, 0.02],
  ];
  for (const s of [-1, 1]) {
    const cx = s * 2.82;
    const cy = -0.52;
    add(
      makeLoft(
        THREE,
        nPr.map(([z, r]) =>
          Array.from({ length: 20 }, (_, i) => {
            const a = (i / 20) * PI * 2;
            return [cx + cos(a) * r, cy + sin(a) * r * 1.02, z];
          })
        ),
        false,
        true
      ),
      0,
      0.92
    );
    // Dark recessed radial engine face + cowl lip depth
    cyl(0.51, 0.51, 0.24, 14, PI / 2, 0, cx, cy, -4.48, 2, 0.35);
    // Top carburetor air scoop & lower oil cooler scoop
    box(0.26, 0.18, 0.88, 0, 0, 0, cx, cy + 0.78, -3.72, 0, 0.86);
    box(0.32, 0.22, 0.76, 0, 0, 0, cx, cy - 0.78, -3.55, 2, 0.68);
    // Half-retracted main gear tire peeking below nacelle
    cyl(0.46, 0.46, 0.28, 12, 0, PI / 2, cx, cy - 0.58, -2.35, 2, 0.45);
    // Exhaust collector stub stack
    cyl(0.085, 0.095, 0.50, 8, PI / 2 + 0.18, 0, cx - s * 0.28, cy - 0.68, -2.65, 2, 0.60);
    // Propeller hub spinner
    const hub = new THREE.SphereGeometry(0.19, 10, 6);
    hub.scale(1, 1, 1.4);
    hub.translate(cx, cy, -4.82);
    add(hub, 2, 0.9);
  }

  // 5. Tall rounded vertical fin + sweeping dorsal fillet, tapered horizontal tailplane & tailwheel.
  const fV = [
    [0.54, 3.85, 10.12, 0.26],
    [0.95, 4.95, 10.22, 0.23],
    [1.48, 6.18, 10.26, 0.20],
    [2.10, 7.12, 10.24, 0.17],
    [2.78, 7.65, 10.16, 0.15],
    [3.42, 8.02, 10.02, 0.12],
    [3.90, 8.28, 9.82, 0.09],
    [4.20, 8.50, 9.54, 0.06],
    [4.38, 8.74, 9.24, 0.03],
  ];
  add(
    makeLoft(
      THREE,
      fV.map(([y, zl, zt, hw]) => finRing(y, zl, zt, hw))
    ),
    0,
    1.0
  );
  const tH = [
    [0.0, 0.62, 7.32, 9.90, 0.22],
    [1.15, 0.62, 7.60, 9.86, 0.19],
    [2.45, 0.62, 7.98, 9.78, 0.15],
    [3.55, 0.62, 8.32, 9.64, 0.11],
    [4.22, 0.62, 8.58, 9.48, 0.07],
    [4.55, 0.62, 8.82, 9.22, 0.03],
  ];
  add(
    makeLoft(
      THREE,
      mirror(tH).map(([x, y, zl, zt, th]) => wingRing(x, y, zl, zt, th, 0))
    ),
    0,
    0.96
  );
  cyl(0.18, 0.18, 0.12, 8, 0, PI / 2, 0, -0.36, 8.30, 2, 0.5);

  return mergeParts(THREE, P);
}

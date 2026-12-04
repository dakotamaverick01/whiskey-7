import * as THREE from 'three';

const lin = (hex) => {
  const c = new THREE.Color(hex).convertSRGBToLinear();
  return [c.r, c.g, c.b];
};

// Linear RGB palette from 1944 82nd Airborne sRGB values
const C = {
  od: lin(0x4a4a36), khaki: lin(0x6b6448), pack: lin(0x5f5a42),
  mae: lin(0x8a7a3a), helmet: lin(0x3f4232), net: lin(0x333728),
  boot: lin(0x3a2a1e), face: lin(0x4a3a30), strap: lin(0x433f30), metal: lin(0x2d302c),
};

const _a = new THREE.Vector3(), _t0 = new THREE.Vector3(), _t1 = new THREE.Vector3();
const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler();

function createBuilder() {
  const pos = [], norm = [], col = [], idx = [];

  function addRaw(verts, tris, rgb, shade = 1, grad = 0.08) {
    const tmp = new THREE.BufferGeometry();
    tmp.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    tmp.setIndex(tris);
    tmp.computeVertexNormals();
    const na = tmp.attributes.normal.array;
    const base = pos.length / 3;
    for (let i = 0; i < verts.length; i += 3) {
      const ny = na[i + 1], f = shade * (1 + grad * ny);
      pos.push(verts[i], verts[i + 1], verts[i + 2]);
      norm.push(na[i], ny, na[i + 2]);
      col.push(rgb[0] * f, rgb[1] * f, rgb[2] * f);
    }
    for (let i = 0; i < tris.length; i++) idx.push(tris[i] + base);
    tmp.dispose();
  }

  // Loft rings [x, y, z, ru, rvPos?, rvNeg?] with parallel-transported frame (U x V = T).
  function loft(rings, segs, rgb, o = {}) {
    const { ref = [0, 0, 1], c0 = true, c1 = true, rot = 0, shade = 1, grad = 0.08, deform } = o;
    const n = rings.length, verts = [], tris = [], tang = [];
    for (let i = 0; i < n; i++) {
      const p = rings[i > 0 ? i - 1 : 0], q = rings[i < n - 1 ? i + 1 : n - 1];
      const t = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      tang.push(t.lengthSq() < 1e-10 ? t.set(0, 1, 0) : t.normalize());
    }
    _t0.copy(tang[0]);
    _u.set(ref[0], ref[1], ref[2]);
    _u.addScaledVector(_t0, -_u.dot(_t0));
    if (_u.lengthSq() < 1e-6) {
      _u.set(1, 0, 0).addScaledVector(_t0, -_t0.x);
      if (_u.lengthSq() < 1e-6) _u.set(0, 1, 0).addScaledVector(_t0, -_t0.y);
    }
    _u.normalize();
    _v.crossVectors(_t0, _u).normalize();

    for (let i = 0; i < n; i++) {
      if (i > 0) {
        _t1.copy(tang[i]);
        _q.setFromUnitVectors(_t0, _t1);
        _u.applyQuaternion(_q).addScaledVector(_t1, -_u.dot(_t1)).normalize();
        _v.crossVectors(_t1, _u).normalize();
        _t0.copy(_t1);
      }
      const r = rings[i], ru = r[3], rvP = r[4] ?? ru, rvN = r[5] ?? rvP;
      for (let j = 0; j < segs; j++) {
        const ang = (j / segs) * Math.PI * 2 + rot;
        const cs = Math.cos(ang), sn = Math.sin(ang), rv = sn >= 0 ? rvP : rvN;
        const pt = [
          r[0] + _u.x * cs * ru + _v.x * sn * rv,
          r[1] + _u.y * cs * ru + _v.y * sn * rv,
          r[2] + _u.z * cs * ru + _v.z * sn * rv,
        ];
        if (deform) deform(pt, i, j, cs, sn);
        verts.push(pt[0], pt[1], pt[2]);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const a0 = i * segs, b0 = a0 + segs;
      for (let j = 0; j < segs; j++) {
        const j1 = (j + 1) % segs;
        tris.push(a0 + j, a0 + j1, b0 + j1, a0 + j, b0 + j1, b0 + j);
      }
    }
    if (c0) for (let j = 1; j < segs - 1; j++) tris.push(0, j + 1, j);
    if (c1) {
      const off = (n - 1) * segs;
      for (let j = 1; j < segs - 1; j++) tris.push(off, off + j, off + j + 1);
    }
    addRaw(verts, tris, rgb, shade, grad);
  }

  function pillow(a, b, hw, hd, rgb, segs = 8, shade = 1) {
    const rw = hw * 1.08, rd = hd * 1.08;
    loft([
      [a[0], a[1], a[2], rw * 0.84, rd * 0.84],
      [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5, rw, rd],
      [b[0], b[1], b[2], rw * 0.84, rd * 0.84],
    ], segs, rgb, { rot: Math.PI / segs, shade });
  }

  function strap(pts, w, t, rgb, shade = 0.96) {
    const rw = w * 0.71, rt = t * 0.71;
    loft(pts.map((p) => [p[0], p[1], p[2], rw, rt]), 4, rgb, { rot: Math.PI / 4, c0: false, c1: false, shade });
  }

  function box(c, sz, rot, rgb, shade = 1) {
    const g = new THREE.BoxGeometry(sz[0], sz[1], sz[2]);
    _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
    g.applyMatrix4(_m.compose(_a.set(c[0], c[1], c[2]), _q, _s));
    const pa = g.attributes.position.array, na = g.attributes.normal.array, ia = g.index.array;
    const base = pos.length / 3;
    for (let i = 0; i < pa.length; i += 3) {
      const f = shade * (1 + 0.08 * na[i + 1]);
      pos.push(pa[i], pa[i + 1], pa[i + 2]);
      norm.push(na[i], na[i + 1], na[i + 2]);
      col.push(rgb[0] * f, rgb[1] * f, rgb[2] * f);
    }
    for (let i = 0; i < ia.length; i++) idx.push(ia[i] + base);
    g.dispose();
  }

  function build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  return { loft, pillow, strap, box, build };
}

function addHeadAndHelmet(b, neck, bow) {
  const cb = Math.cos(bow), sb = Math.sin(bow);
  const xf = (x, y, z) => [neck[0] + x * cb + y * sb, neck[1] - x * sb + y * cb, neck[2] + z];
  const mapR = (arr) => arr.map((r) => [...xf(r[0], r[1], r[2]), r[3], r[4], r[5]]);

  // Neck & darkened head/jaw
  b.loft(mapR([[0, -0.02, 0, 0.056, 0.054], [0.012, 0.075, 0, 0.050, 0.050]]), 6, C.face, { c0: false, c1: false, shade: 0.86 });
  b.loft(mapR([
    [0.022, 0.072, 0, 0.048, 0.072, 0.045], [0.018, 0.138, 0, 0.074, 0.094, 0.078],
    [0.012, 0.194, 0, 0.078, 0.088, 0.088], [0.002, 0.252, 0, 0.060, 0.066, 0.070],
  ]), 7, C.face, { shade: 0.90 });

  // M1 steel helmet: front visor dip, ear arch & rear nape flare
  b.loft(mapR([
    [0.008, 0.172, 0, 0.114, 0.142, 0.136], [0.006, 0.205, 0, 0.106, 0.124, 0.120],
    [0.004, 0.252, 0, 0.098, 0.114, 0.112], [0.002, 0.292, 0, 0.068, 0.078, 0.078],
    [0.001, 0.312, 0, 0.026, 0.030, 0.030],
  ]), 10, C.helmet, {
    grad: 0.12,
    deform: (p, i, _j, cs, sn) => {
      if (i !== 0) return;
      let dy = cs * cs * 0.012;
      if (sn < 0) dy += sn * 0.022;
      else if (sn > 0.3) dy -= (sn - 0.3) * 0.014;
      p[0] += dy * sb;
      p[1] += dy * cb;
    },
  });

  // Camouflage netting / scrim band + chin strap
  const cMid = xf(0.005, 0.220, 0);
  b.loft(mapR([
    [0.006, 0.198, 0, 0.111, 0.130, 0.126], [0.005, 0.236, 0, 0.106, 0.122, 0.120],
  ]), 8, C.net, {
    c0: false, c1: false, shade: 0.95,
    deform: (p, _i, j) => {
      const k = 1 + 0.055 * Math.sin(j * 3 + 0.7);
      p[0] = cMid[0] + (p[0] - cMid[0]) * k;
      p[2] = cMid[2] + (p[2] - cMid[2]) * k;
    },
  });
  b.strap([xf(0.012, 0.176, -0.098), xf(0.072, 0.066, 0), xf(0.012, 0.176, 0.098)], 0.016, 0.008, C.strap, 0.92);
}

function addUpperKit(b, ox, oy) {
  const P = (x, y, z) => [x + ox, y + oy, z];

  // Bloused M1942 jump jacket torso (leaning ~10 deg forward) + waist belt
  b.loft([
    [ox + 0.010, oy + 0.00, 0, 0.165, 0.122, 0.102], [ox + 0.026, oy + 0.19, 0, 0.162, 0.122, 0.100],
    [ox + 0.060, oy + 0.39, 0, 0.192, 0.128, 0.100], [ox + 0.088, oy + 0.52, 0, 0.200, 0.104, 0.092],
    [ox + 0.108, oy + 0.57, 0, 0.092, 0.078, 0.074],
  ], 8, C.khaki, { shade: 0.98 });
  b.loft([
    [ox + 0.024, oy + 0.145, 0, 0.176, 0.134, 0.108], [ox + 0.028, oy + 0.195, 0, 0.174, 0.132, 0.106],
  ], 8, C.od, { c0: false, c1: false, shade: 0.92 });

  // T-5 main parachute pack (inside fuselage wall x = -0.25) & reserve chute on stomach/chest
  b.pillow(P(-0.164, 0.12, 0), P(-0.096, 0.55, 0), 0.162, 0.075, C.pack, 8, 0.95);
  b.box(P(-0.090, 0.568, 0), [0.10, 0.042, 0.23], [0, 0, -0.15], C.od, 0.90);
  b.pillow(P(0.242, 0.185, 0), P(0.258, 0.365, 0), 0.142, 0.062, C.pack, 8, 1.0);
  b.box(P(0.312, 0.332, 0.085), [0.022, 0.042, 0.030], [0, 0, -0.12], C.metal, 1.0);

  // Mae West B-4 yellow life vest tubes, shoulder harness straps & chest grenades
  for (const s of [-1, 1]) {
    b.loft([
      [ox + 0.062, oy + 0.585, s * 0.072, 0.030, 0.032], [ox + 0.135, oy + 0.565, s * 0.112, 0.044, 0.036],
      [ox + 0.186, oy + 0.455, s * 0.104, 0.046, 0.036], [ox + 0.194, oy + 0.345, s * 0.094, 0.036, 0.024],
    ], 6, C.mae, { shade: 1.02, grad: 0.10 });
    b.strap([
      P(-0.075, 0.555, s * 0.108), P(0.125, 0.588, s * 0.114),
      P(0.214, 0.468, s * 0.102), P(0.222, 0.352, s * 0.095),
    ], 0.042, 0.014, C.strap);
    b.box(P(0.224, 0.480, s * 0.102), [0.046, 0.064, 0.046], [s * 0.15, 0.3, -0.12], C.helmet, 0.96);
  }

  // Chest cross-strap, quick-release buckle, hip musette pouch & canteen
  b.box(P(0.214, 0.435, 0), [0.018, 0.038, 0.21], [0, 0, -0.12], C.strap, 0.94);
  b.box(P(0.224, 0.435, 0), [0.024, 0.050, 0.056], [0, 0, -0.12], C.metal, 0.98);
  b.box(P(0.03, 0.15, -0.195), [0.11, 0.13, 0.058], [0.08, 0, -0.1], C.od, 0.94);
  b.box(P(0.02, 0.15, 0.195), [0.095, 0.12, 0.062], [-0.08, 0, -0.1], C.od, 0.94);
}

function addBoot(b, ankle, yaw, soleY) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const pt = (d, y) => [ankle[0] + d * cy, y, ankle[2] - d * sy];

  // High jump boot shaft + sculpted foot with flat sole on soleY (ref = left so +V = +Y)
  b.loft([
    [ankle[0], soleY + 0.065, ankle[2], 0.048, 0.052], [ankle[0], soleY + 0.215, ankle[2], 0.054, 0.056],
  ], 6, C.boot, { c0: false, c1: false, shade: 0.92 });
  b.loft([
    [...pt(-0.052, soleY + 0.036), 0.042, 0.040, 0.040], [...pt(0.018, soleY + 0.052), 0.050, 0.056, 0.058],
    [...pt(0.095, soleY + 0.032), 0.052, 0.038, 0.038], [...pt(0.152, soleY + 0.020), 0.032, 0.024, 0.026],
  ], 6, C.boot, {
    ref: [-sy, 0, -cy], rot: Math.PI / 6, shade: 0.95,
    deform: (p) => { if (p[1] < soleY) p[1] = soleY; },
  });
}

function addGriswoldBag(b, bot, top, floorY = null) {
  const L = (t) => [bot[0] + (top[0] - bot[0]) * t, bot[1] + (top[1] - bot[1]) * t, bot[2] + (top[2] - bot[2]) * t];
  b.loft([
    [...L(0), 0.044, 0.066], [...L(0.32), 0.050, 0.072], [...L(0.72), 0.042, 0.054], [...L(1), 0.030, 0.036],
  ], 6, C.pack, {
    rot: Math.PI / 6, shade: 0.96,
    deform: floorY === null ? null : (p) => { if (p[1] < floorY) p[1] = floorY; },
  });
}

// Seated paratrooper: origin = seat top center, facing +X, wall ~ -0.25, floor y = -0.46, helmet ~ +0.89.
export function buildTrooperGeometry() {
  const b = createBuilder();
  addUpperKit(b, 0, 0);
  addHeadAndHelmet(b, [0.112, 0.576, 0], 0.20);

  for (const s of [-1, 1]) {
    b.loft([
      [0.035, 0.070, s * 0.102, 0.080, 0.080], [0.210, 0.095, s * 0.122, 0.084, 0.084],
      [0.372, 0.112, s * 0.140, 0.074, 0.076], [0.402, -0.195, s * 0.132, 0.074, 0.076],
      [0.398, -0.265, s * 0.128, 0.052, 0.056],
    ], 6, C.khaki, { shade: 0.96 });
    b.strap([[0.09, 0.145, s * 0.075], [0.165, 0.165, s * 0.165], [0.155, 0.025, s * 0.165]], 0.034, 0.012, C.strap);
    b.box([0.22, 0.095, s * 0.205], [0.165, 0.105, 0.044], [0, 0, 0.10], C.od, 0.96);
    addBoot(b, [0.398, -0.37, s * 0.128], s * -0.09, -0.46);
  }

  // Strapped leg bag on outer left calf + upright Griswold rifle bag between knees
  b.box([0.40, -0.12, -0.205], [0.10, 0.19, 0.055], [0, 0, -0.04], C.pack, 0.94);
  addGriswoldBag(b, [0.330, -0.46, 0], [0.352, 0.50, 0], -0.46);

  // Arms & hands gripping the Griswold bag upright (staggered grip)
  b.loft([
    [0.088, 0.485, -0.192, 0.064, 0.064], [0.165, 0.235, -0.198, 0.052, 0.054],
    [0.260, 0.245, -0.135, 0.046, 0.048], [0.332, 0.255, -0.062, 0.036, 0.036],
  ], 6, C.khaki, { shade: 0.97 });
  b.box([0.355, 0.258, -0.046], [0.064, 0.068, 0.044], [0, 0.25, 0], C.face, 0.90);

  b.loft([
    [0.088, 0.485, 0.192, 0.064, 0.064], [0.175, 0.265, 0.195, 0.052, 0.054],
    [0.268, 0.312, 0.130, 0.046, 0.048], [0.338, 0.350, 0.056, 0.036, 0.036],
  ], 6, C.khaki, { shade: 0.97 });
  b.box([0.362, 0.354, 0.042], [0.064, 0.068, 0.044], [0, -0.25, 0], C.face, 0.90);

  return b.build();
}

// Standing, hooked-up paratrooper: origin = floor between boots, facing +X, helmet ~1.66, right hand +Z at y ~1.72.
export function buildStandingTrooperGeometry() {
  const b = createBuilder();
  const ox = -0.035, oy = 0.785;
  addUpperKit(b, ox, oy);
  addHeadAndHelmet(b, [ox + 0.112, oy + 0.562, 0], 0.08);

  const legs = [
    {
      s: -1, ankle: [0.025, 0.09, -0.122], yaw: 0.08, pkt: [0.025, 0.67, -0.200],
      pts: [
        [0.025, 0.195, -0.122, 0.052, 0.056], [0.032, 0.255, -0.124, 0.074, 0.076],
        [0.068, 0.495, -0.128, 0.074, 0.076], [0.022, 0.675, -0.118, 0.086, 0.086],
        [-0.022, 0.840, -0.102, 0.082, 0.082],
      ],
    },
    {
      s: 1, ankle: [-0.048, 0.09, 0.122], yaw: -0.10, pkt: [-0.005, 0.67, 0.200],
      pts: [
        [-0.048, 0.195, 0.122, 0.052, 0.056], [-0.042, 0.255, 0.124, 0.074, 0.076],
        [0.018, 0.495, 0.128, 0.074, 0.076], [-0.005, 0.675, 0.118, 0.086, 0.086],
        [-0.030, 0.840, 0.102, 0.082, 0.082],
      ],
    },
  ];
  for (const lg of legs) {
    b.loft(lg.pts, 6, C.khaki, { shade: 0.96 });
    b.box(lg.pkt, [0.105, 0.165, 0.044], [0, 0, -0.08], C.od, 0.96);
    b.strap([[ox + 0.055, oy + 0.08, lg.s * 0.065], [lg.pkt[0] + 0.02, 0.72, lg.s * 0.175], [ox - 0.02, 0.70, lg.s * 0.145]], 0.034, 0.012, C.strap);
    addBoot(b, lg.ankle, lg.yaw, 0);
  }

  // Leg bag on left calf + Griswold rifle bag tucked tightly along left flank
  b.box([0.04, 0.34, -0.198], [0.10, 0.19, 0.055], [0, 0, 0.05], C.pack, 0.94);
  addGriswoldBag(b, [0.11, 0.44, -0.20], [0.22, 1.35, -0.14]);

  // Left arm (-Z) steadying Griswold bag & reserve pack
  b.loft([
    [ox + 0.088, oy + 0.485, -0.192, 0.064, 0.064], [ox + 0.085, oy + 0.235, -0.215, 0.052, 0.054],
    [ox + 0.175, oy + 0.245, -0.190, 0.046, 0.048], [ox + 0.245, oy + 0.265, -0.150, 0.036, 0.036],
  ], 6, C.khaki, { shade: 0.97 });
  b.box([ox + 0.262, oy + 0.268, -0.142], [0.064, 0.068, 0.044], [0, 0.2, 0], C.face, 0.90);

  // Right arm (+Z) raised to hold static line snap hook on overhead anchor cable (y ~ 1.72)
  b.loft([
    [ox + 0.092, oy + 0.505, 0.192, 0.064, 0.064], [ox + 0.165, oy + 0.725, 0.225, 0.052, 0.054],
    [ox + 0.185, oy + 0.840, 0.178, 0.045, 0.046], [ox + 0.192, oy + 0.915, 0.132, 0.036, 0.036],
  ], 6, C.khaki, { shade: 0.98 });
  b.box([ox + 0.195, 1.72, 0.122], [0.064, 0.068, 0.050], [0.15, 0, -0.1], C.face, 0.92);

  // Snap hook & static line webbing from T-5 pack over right shoulder to raised right fist
  b.box([ox + 0.195, 1.752, 0.122], [0.022, 0.050, 0.036], [0, 0, 0], C.metal, 1.0);
  b.box([ox + 0.195, 1.772, 0.122], [0.022, 0.018, 0.050], [0, 0, 0], C.metal, 1.0);
  b.strap([
    [ox - 0.090, oy + 0.560, 0.110], [ox + 0.045, oy + 0.600, 0.145],
    [ox + 0.135, oy + 0.750, 0.150], [ox + 0.190, 1.700, 0.124],
  ], 0.032, 0.010, C.pack, 1.0);

  return b.build();
}
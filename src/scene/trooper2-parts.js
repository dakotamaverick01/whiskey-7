// Shared geometry builder, palette, variant masks and upper-body/kit parts for NEON-012 paratrooper.
import * as THREE from 'three';

// Variant bitmask flags (aPart.x): A=1 (Griswold), B=2 (leg bag), C=4 (plain M1C + thigh gas-mask).
export const M = { ALL: 7, A: 1, B: 2, C: 4, AB: 3, AC: 5, BC: 6 };

// Rim-light weight presets (aPart.y): 0.01 -> 0 in shader (dark faces), higher on light-catchers.
export const R = { NONE: 0.01, DARK: 0.14, CLOTH: 0.30, GEAR: 0.48, STRAP: 0.68, HELM: 0.84, METAL: 1.20 };

const lin = (hex, rim = R.CLOTH) => {
  const c = new THREE.Color(hex).convertSRGBToLinear();
  return [c.r, c.g, c.b, rim];
};

// Linear RGB palette + default rim weight: dark matte 1944 82nd Airborne kit + light-catchers.
export const C = {
  khaki: lin(0x6c6448, R.CLOTH),      // M1942 jump suit (CC2-impregnated khaki)
  khakiDk: lin(0x56503a, R.CLOTH),    // pocket folds / shadow cloth
  od: lin(0x474935, R.CLOTH),         // OD #7 webbing / pouches / gear
  pack: lin(0x625d44, R.GEAR),        // T-5 main & reserve canvas
  packEdge: lin(0x7c765a, R.STRAP),   // light-catcher on reserve seams & edges
  mae: lin(0x827238, R.GEAR),         // B-4 Mae West dull yellow-khaki
  helmet: lin(0x505640, R.HELM),      // M1C steel pot (catches dim cabin rim light)
  net: lin(0x323627, R.CLOTH),        // OD helmet net
  scrim: lin(0x6a6347, R.GEAR),       // burlap scrim strips
  scrimDk: lin(0x4a4c36, R.CLOTH),    // dark OD scrim strips
  strap: lin(0x4a4534, R.STRAP),      // harness webbing
  strapLt: lin(0x645d46, R.STRAP),    // raised harness/static-line webbing
  metal: lin(0x707670, R.METAL),      // buckles, quick-release box, D-rings, snap hook
  steelDk: lin(0x3a3e3a, R.GEAR),     // entrenching tool / grenade body
  boot: lin(0x38261a, R.DARK),        // Corcoran brown leather jump boots
  glove: lin(0x2e251d, R.DARK),       // dark leather/wool gloves
  face: lin(0x28201b, R.NONE),        // cork/charcoal blackened face (stays dark)
  bag: lin(0x5c5740, R.GEAR),         // gas-mask / musette / Griswold / leg bag canvas
};

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t0 = new THREE.Vector3(), _t1 = new THREE.Vector3();
const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler();

export function createBuilder() {
  const pos = [], norm = [], col = [], part = [], idx = [];
  let curMask = M.ALL;

  function setMask(mask) { curMask = mask; }

  function addRaw(verts, tris, rgb, o = {}) {
    const { shade = 1, grad = 0.10, colFn = null, rimFn = null, mask = curMask, rim = rgb[3] ?? R.CLOTH } = o;
    const tmp = new THREE.BufferGeometry();
    tmp.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    tmp.setIndex(tris);
    tmp.computeVertexNormals();
    const na = tmp.attributes.normal.array;
    const base = pos.length / 3;
    for (let i = 0; i < verts.length; i += 3) {
      const vi = i / 3, ny = na[i + 1];
      const m = colFn ? colFn(vi, na[i], ny, na[i + 2]) : 1;
      const f = shade * m * (1 + grad * ny);
      const rw = rimFn ? rimFn(vi, na[i], ny, na[i + 2]) : rim;
      pos.push(verts[i], verts[i + 1], verts[i + 2]);
      norm.push(na[i], ny, na[i + 2]);
      col.push(rgb[0] * f, rgb[1] * f, rgb[2] * f);
      part.push(mask, rw);
    }
    for (let i = 0; i < tris.length; i++) idx.push(tris[i] + base);
    tmp.dispose();
  }

  // Loft rings [x, y, z, ru, rvPos?, rvNeg?] with parallel-transported frame (U x V = T).
  // sq > 0 turns the cross-section into a superellipse (rounded rectangle).
  function loft(rings, segs, rgb, o = {}) {
    const { ref = [0, 0, 1], c0 = true, c1 = true, rot = 0, sq = 0, deform } = o;
    const n = rings.length, verts = [], tris = [], tang = [];
    const exp = 1 - sq;
    for (let i = 0; i < n; i++) {
      const p = rings[i > 0 ? i - 1 : 0], q = rings[i < n - 1 ? i + 1 : n - 1];
      const t = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      tang.push(t.lengthSq() < 1e-10 ? t.set(0, 1, 0) : t.normalize());
    }
    _t0.copy(tang[0]);
    _u.set(ref[0], ref[1], ref[2]).addScaledVector(_t0, -_t0.dot(_u.set(ref[0], ref[1], ref[2])));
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
        const c2 = sq > 0 ? Math.sign(cs) * Math.pow(Math.abs(cs), exp) : cs;
        const s2 = sq > 0 ? Math.sign(sn) * Math.pow(Math.abs(sn), exp) : sn;
        const pt = [
          r[0] + _u.x * c2 * ru + _v.x * s2 * rv,
          r[1] + _u.y * c2 * ru + _v.y * s2 * rv,
          r[2] + _u.z * c2 * ru + _v.z * s2 * rv,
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
    addRaw(verts, tris, rgb, o);
  }

  // Soft pillow/pack between points a and b with half-width hw (along ref) and half-depth hd.
  function pillow(a, b, hw, hd, rgb, segs = 10, shade = 1, o = {}) {
    const rw = hw * 1.04, rd = hd * 1.04;
    const L = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    loft([
      [...L(0.0), rw * 0.78, rd * 0.76],
      [...L(0.16), rw * 0.98, rd * 0.98],
      [...L(0.50), rw * 1.03, rd * 1.04],
      [...L(0.84), rw * 0.98, rd * 0.98],
      [...L(1.0), rw * 0.78, rd * 0.76],
    ], segs, rgb, { rot: o.sq ? 0 : Math.PI / segs, shade, ...o });
  }

  // Raised rectangular webbing strap along polyline pts.
  function strap(pts, w, t, rgb, shade = 0.98, ref = [0, 0, 1], o = {}) {
    const rw = w * 0.72, rt = t * 0.72;
    loft(pts.map((p) => [p[0], p[1], p[2], rw, rt]), 4, rgb, { ref, rot: Math.PI / 4, c0: false, c1: false, shade, ...o });
  }

  // Crisp small box for metal hardware (buckles, D-rings, snap hooks, quick-release).
  function box(c, sz, rot, rgb, shade = 1, grad = 0.10, o = {}) {
    const mask = o.mask ?? curMask, rim = o.rim ?? rgb[3] ?? R.CLOTH;
    const g = new THREE.BoxGeometry(sz[0], sz[1], sz[2]);
    _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
    g.applyMatrix4(_m.compose(_a.set(c[0], c[1], c[2]), _q, _s));
    const pa = g.attributes.position.array, na = g.attributes.normal.array, ia = g.index.array;
    const base = pos.length / 3;
    for (let i = 0; i < pa.length; i += 3) {
      const f = shade * (1 + grad * na[i + 1]);
      pos.push(pa[i], pa[i + 1], pa[i + 2]);
      norm.push(na[i], na[i + 1], na[i + 2]);
      col.push(rgb[0] * f, rgb[1] * f, rgb[2] * f);
      part.push(mask, rim);
    }
    for (let i = 0; i < ia.length; i++) idx.push(ia[i] + base);
    g.dispose();
  }

  function cyl(a, b, r0, r1, segs, rgb, shade = 1, o = {}) {
    loft([[a[0], a[1], a[2], r0, r0], [b[0], b[1], b[2], r1, r1]], segs, rgb, { shade, ...o });
  }

  function build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 2));
    g.setIndex(idx);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  return { setMask, loft, pillow, strap, box, cyl, build };
}

// Bulky M1942 torso, rounded shoulders, T-5 main pack, square chest reserve, raised harness & gear.
export function addUpperKit(b, ox, oy) {
  const P = (x, y, z) => [x + ox, y + oy, z];

  // Bloused M1942 jump jacket torso (14-sided for smooth shoulders/chest) + collar
  b.loft([
    [ox + 0.005, oy + 0.00, 0, 0.172, 0.128, 0.108],
    [ox + 0.018, oy + 0.14, 0, 0.178, 0.136, 0.112],
    [ox + 0.030, oy + 0.22, 0, 0.170, 0.130, 0.106],
    [ox + 0.062, oy + 0.40, 0, 0.198, 0.134, 0.106],
    [ox + 0.090, oy + 0.52, 0, 0.204, 0.112, 0.098],
    [ox + 0.108, oy + 0.57, 0, 0.096, 0.082, 0.078],
  ], 14, C.khaki, { shade: 0.96 });

  // M1936 pistol belt
  b.loft([
    [ox + 0.024, oy + 0.135, 0, 0.186, 0.144, 0.118],
    [ox + 0.028, oy + 0.192, 0, 0.184, 0.142, 0.116],
  ], 14, C.od, { c0: false, c1: false, shade: 0.92 });

  for (const s of [-1, 1]) {
    // Rounded shoulder deltoid caps so jacket shoulders read round, never boxy
    b.pillow(P(0.088, 0.440, s * 0.186), P(0.092, 0.548, s * 0.174), 0.066, 0.070, C.khaki, 10, 0.97);
    // Bulging M1942 slanted chest cargo pockets (rounded-rect pillows)
    b.pillow(P(0.165, 0.355, s * 0.118), P(0.175, 0.485, s * 0.105), 0.066, 0.036, C.khakiDk, 8, 0.98, { sq: 0.34 });
    // Rounded rigger ammo pouches on belt
    b.pillow(P(0.115, 0.112, s * 0.165), P(0.118, 0.198, s * 0.162), 0.030, 0.040, C.od, 8, 0.94, { sq: 0.38 });
  }

  // Main T-5 parachute pack on the back (~50 x 35 x 15 cm, rounded-rect cross-section)
  b.pillow(P(-0.158, 0.085, 0), P(-0.085, 0.565, 0), 0.170, 0.078, C.pack, 12, 0.95, { sq: 0.36 });
  b.pillow(P(-0.100, 0.548, 0), P(-0.078, 0.596, 0), 0.136, 0.062, C.od, 10, 0.92, { sq: 0.38 });
  b.strap([P(-0.228, 0.12, -0.155), P(-0.160, 0.54, -0.155)], 0.018, 0.012, C.packEdge, 0.95);
  b.strap([P(-0.228, 0.12, 0.155), P(-0.160, 0.54, 0.155)], 0.018, 0.012, C.packEdge, 0.95);

  // Prominent SQUARE chest reserve parachute (~30 x 25 x 13 cm) with rounded edges & rim boost
  b.pillow(P(0.245, 0.155, 0), P(0.268, 0.395, 0), 0.152, 0.068, C.pack, 14, 1.0, {
    sq: 0.42, grad: 0.16,
    colFn: (vi, nx, ny) => ((vi < 14 || vi >= 56) ? 1.18 : 1.0 + 0.16 * Math.max(0, nx) + 0.10 * Math.max(0, ny)),
    rimFn: (vi, nx, ny) => ((vi < 14 || vi >= 56) ? 1.15 : (Math.abs(nx) < 0.55 || ny > 0.3 ? 0.96 : 0.62)),
  });
  // Canvas reinforcement tape across reserve front + top/bottom seam piping
  b.strap([P(0.320, 0.275, -0.146), P(0.326, 0.275, 0), P(0.320, 0.275, 0.146)], 0.036, 0.010, C.strapLt, 0.96, [0, 1, 0]);
  for (const s of [-1, 1]) {
    b.box(P(0.266, 0.402, s * 0.106), [0.016, 0.022, 0.018], [0, 0, -0.12], C.metal, 1.04);
  }
  b.box(P(0.326, 0.338, 0.088), [0.016, 0.044, 0.028], [0, 0, -0.10], C.metal, 1.06);

  // B-4 Mae West life vest tubes + raised T-5 main harness lift webs
  for (const s of [-1, 1]) {
    b.loft([
      [ox + 0.068, oy + 0.585, s * 0.072, 0.032, 0.032],
      [ox + 0.140, oy + 0.562, s * 0.114, 0.044, 0.036],
      [ox + 0.190, oy + 0.455, s * 0.108, 0.044, 0.034],
      [ox + 0.198, oy + 0.370, s * 0.096, 0.034, 0.024],
    ], 8, C.mae, { shade: 0.98 });

    b.strap([
      P(-0.082, 0.555, s * 0.112), P(0.122, 0.592, s * 0.116),
      P(0.218, 0.478, s * 0.112), P(0.230, 0.382, s * 0.112),
      P(0.210, 0.145, s * 0.118), P(0.115, 0.025, s * 0.115),
    ], 0.048, 0.016, C.strapLt, 1.0, [0, 0, 1], { rim: 0.96 });
    b.strap([
      P(-0.145, 0.250, s * 0.165), P(0.035, 0.235, s * 0.195), P(0.205, 0.255, s * 0.148),
    ], 0.040, 0.014, C.strap, 0.94, [0, 1, 0]);
    b.box(P(0.226, 0.468, s * 0.112), [0.014, 0.022, 0.042], [0, 0, -0.12], C.metal, 1.04);
    b.cyl(P(0.228, 0.500, s * 0.128), P(0.236, 0.555, s * 0.122), 0.024, 0.020, 8, C.steelDk, 0.96);
  }

  // Chest cross-strap & central quick-release box (metal light-catcher)
  b.strap([P(0.224, 0.432, -0.115), P(0.228, 0.432, 0), P(0.224, 0.432, 0.115)], 0.040, 0.016, C.strapLt, 0.98, [0, 1, 0], { rim: 0.96 });
  b.box(P(0.236, 0.432, 0), [0.020, 0.044, 0.050], [0, 0, -0.12], C.metal, 1.06);

  // Hanging hip gear (|z| <= 0.255 so neighbours don't clip):
  // 1. Canteen in rounded canvas cover on right hip (+Z)
  b.pillow(P(-0.015, 0.055, 0.205), P(-0.005, 0.195, 0.205), 0.044, 0.056, C.od, 10, 0.96, { ref: [1, 0, 0] });
  b.cyl(P(-0.005, 0.195, 0.205), P(-0.002, 0.222, 0.205), 0.016, 0.016, 8, C.metal, 1.05);
  // 2. Entrenching tool (M1943 shovel) in rounded canvas carrier on left rear hip (-Z)
  b.pillow(P(-0.068, 0.022, -0.204), P(-0.056, 0.172, -0.206), 0.046, 0.024, C.od, 8, 0.94, { sq: 0.36, ref: [1, 0, 0] });
  b.cyl(P(-0.065, 0.025, -0.208), P(-0.075, -0.115, -0.212), 0.016, 0.015, 8, C.boot, 0.92);
  // 3. Assault gas-mask bag under left arm (variants A & B; variant C wears it on left thigh)
  b.setMask(M.AB);
  b.pillow(P(0.055, 0.145, -0.208), P(0.068, 0.305, -0.204), 0.044, 0.068, C.bag, 8, 0.95, { sq: 0.32, ref: [1, 0, 0] });
  b.setMask(M.ALL);
}

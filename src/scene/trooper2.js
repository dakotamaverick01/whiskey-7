// NEON-011 paratrooper geometry: seated and standing poses for 1944 82nd Airborne (505th PIR).
// Exports buildTrooperGeometry() and buildStandingTrooperGeometry() with exact NEON-003 conventions.
import { C, createBuilder, addUpperKit } from './trooper2-parts.js';

// M1C paratrooper helmet with net, burlap scrim tufts, chin strap + cup, and blackened face.
function addHeadAndHelmet(b, neck, bow) {
  const cb = Math.cos(bow), sb = Math.sin(bow);
  const xf = (x, y, z) => [neck[0] + x * cb + y * sb, neck[1] - x * sb + y * cb, neck[2] + z];
  const mapR = (arr) => arr.map((r) => [...xf(r[0], r[1], r[2]), r[3], r[4], r[5]]);

  b.loft(mapR([[0, -0.02, 0, 0.056, 0.054], [0.012, 0.075, 0, 0.050, 0.050]]), 6, C.face, { c0: false, c1: false, shade: 0.84 });
  b.loft(mapR([
    [0.024, 0.070, 0, 0.048, 0.072, 0.046], [0.020, 0.138, 0, 0.074, 0.094, 0.078],
    [0.012, 0.194, 0, 0.078, 0.088, 0.088], [0.002, 0.250, 0, 0.060, 0.066, 0.070],
  ]), 8, C.face, { shade: 0.88, grad: 0.05 });

  // M1C steel helmet: deep pot, front visor dip, ear arch, rear nape flare, light-catching rim
  b.loft(mapR([
    [0.006, 0.162, 0, 0.118, 0.148, 0.142], [0.005, 0.198, 0, 0.112, 0.132, 0.128],
    [0.004, 0.242, 0, 0.106, 0.122, 0.120], [0.002, 0.282, 0, 0.084, 0.096, 0.096],
    [0.001, 0.308, 0, 0.050, 0.056, 0.056], [0.000, 0.320, 0, 0.018, 0.020, 0.020],
  ]), 14, C.helmet, {
    grad: 0.22,
    colFn: (vi, nx, ny) => (vi < 14 ? 1.16 : 0.96 + 0.18 * Math.max(0, ny) + 0.08 * Math.max(0, nx)),
    deform: (p, i, _j, cs, sn) => {
      if (i > 1) return;
      const k = i === 0 ? 1 : 0.45;
      let dy = cs * cs * 0.015 * k;
      if (sn < 0) dy += sn * 0.024 * k;
      else if (sn > 0.25) dy -= (sn - 0.25) * 0.018 * k;
      const flare = i === 0 && sn > 0.35 ? (sn - 0.35) * 0.016 : 0;
      p[0] += dy * sb + flare * cb;
      p[1] += dy * cb - flare * sb;
    },
  });

  // Camouflage net wrap + elastic rim band (lumpy organic silhouette, not smooth)
  const cMid = xf(0.004, 0.225, 0);
  b.loft(mapR([
    [0.005, 0.180, 0, 0.121, 0.142, 0.137], [0.004, 0.232, 0, 0.116, 0.133, 0.130],
    [0.002, 0.282, 0, 0.094, 0.106, 0.105], [0.001, 0.312, 0, 0.052, 0.058, 0.058],
  ]), 14, C.net, {
    c0: false, c1: false, shade: 0.94,
    deform: (p, i, j) => {
      const k = 1 + 0.055 * Math.sin(j * 3.1 + i * 1.9) + 0.03 * Math.cos(j * 5.0 - i);
      p[0] = cMid[0] + (p[0] - cMid[0]) * k;
      p[2] = cMid[2] + (p[2] - cMid[2]) * k;
    },
  });
  b.loft(mapR([
    [0.005, 0.194, 0, 0.123, 0.144, 0.139], [0.005, 0.208, 0, 0.122, 0.142, 0.137],
  ]), 12, C.od, { c0: false, c1: false, shade: 0.92 });

  // Draped burlap scrim strips tucked under the net (thin, irregular fabric breaking the dome naturally)
  const scrimStrips = [
    [[[0.055, 0.304, -0.048], [0.106, 0.266, -0.066], [0.120, 0.202, -0.058]], 0.026, 0.009, C.scrim],
    [[[-0.038, 0.310, 0.028], [0.042, 0.292, 0.084], [0.072, 0.226, 0.104]], 0.028, 0.009, C.scrimDk],
    [[[-0.010, 0.314, -0.018], [-0.074, 0.282, -0.070], [-0.104, 0.218, -0.078]], 0.026, 0.009, C.scrim],
    [[[0.018, 0.306, 0.038], [-0.052, 0.276, 0.092], [-0.088, 0.210, 0.095]], 0.025, 0.009, C.scrim],
    [[[0.092, 0.256, 0.042], [0.128, 0.222, 0.014], [0.132, 0.186, -0.014]], 0.024, 0.008, C.scrimDk],
    [[[-0.015, 0.272, -0.106], [0.012, 0.232, -0.121], [0.028, 0.186, -0.118]], 0.025, 0.009, C.scrim],
    [[[-0.022, 0.270, 0.106], [-0.004, 0.230, 0.121], [0.014, 0.184, 0.118]], 0.025, 0.009, C.scrimDk],
    [[[0.070, 0.242, -0.092], [0.095, 0.205, -0.100], [0.098, 0.175, -0.096]], 0.022, 0.008, C.scrim],
    [[[-0.082, 0.255, 0.055], [-0.112, 0.215, 0.062], [-0.115, 0.180, 0.056]], 0.022, 0.008, C.scrimDk],
  ];
  for (const [pts, w, t, col] of scrimStrips) {
    b.strap(pts.map((p) => xf(p[0], p[1], p[2])), w, t, col, 1.0);
  }

  // M1C chin strap + leather chin cup + small side buckles
  b.strap([
    xf(0.014, 0.172, -0.106), xf(0.036, 0.110, -0.082), xf(0.068, 0.064, 0),
    xf(0.036, 0.110, 0.082), xf(0.014, 0.172, 0.106),
  ], 0.016, 0.008, C.strap, 0.95);
  b.box(xf(0.072, 0.064, 0), [0.024, 0.026, 0.048], [0, 0, -bow], C.boot, 0.95);
  for (const s of [-1, 1]) b.box(xf(0.028, 0.128, s * 0.092), [0.010, 0.014, 0.010], [0, 0, -bow], C.metal, 1.02);
}

// Gloved hand (dark leather/wool glove with thumb bulge).
function addGlove(b, pos, rot, side) {
  b.box(pos, [0.068, 0.074, 0.048], rot, C.glove, 0.94);
  b.box([pos[0] + 0.012, pos[1] + 0.024, pos[2] - side * 0.024], [0.038, 0.030, 0.022], rot, C.glove, 0.98);
}

// High Corcoran jump boot with flat sole on soleY.
function addBoot(b, ankle, yaw, soleY) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const pt = (d, y) => [ankle[0] + d * cy, y, ankle[2] - d * sy];
  b.loft([
    [ankle[0], soleY + 0.065, ankle[2], 0.048, 0.052],
    [ankle[0], soleY + 0.225, ankle[2], 0.055, 0.058],
  ], 8, C.boot, { c0: false, c1: false, shade: 0.94 });
  b.loft([
    [...pt(-0.055, soleY + 0.036), 0.044, 0.042, 0.042],
    [...pt(0.018, soleY + 0.054), 0.052, 0.058, 0.060],
    [...pt(0.098, soleY + 0.034), 0.054, 0.038, 0.038],
    [...pt(0.158, soleY + 0.022), 0.034, 0.024, 0.026],
  ], 8, C.boot, {
    ref: [-sy, 0, -cy], rot: Math.PI / 8, shade: 0.96,
    deform: (p) => { if (p[1] < soleY) p[1] = soleY; },
  });
}

// M3 trench knife in M8 scabbard strapped to outer right calf (+Z).
function addCalfKnife(b, pos, tiltZ) {
  b.box(pos, [0.036, 0.185, 0.026], [0, 0, tiltZ], C.od, 0.94);
  b.box([pos[0] - Math.sin(tiltZ) * 0.125, pos[1] + Math.cos(tiltZ) * 0.125, pos[2]], [0.028, 0.085, 0.024], [0, 0, tiltZ], C.boot, 0.96);
  for (const dy of [-0.05, 0.05]) {
    b.box([pos[0], pos[1] + dy, pos[2] - 0.048], [0.115, 0.016, 0.108], [0, 0, tiltZ], C.strap, 0.92);
  }
}

// Padded Griswold rifle bag (~1 m valise) with cinch straps.
function addGriswoldBag(b, bot, top, floorY = null) {
  const L = (t) => [bot[0] + (top[0] - bot[0]) * t, bot[1] + (top[1] - bot[1]) * t, bot[2] + (top[2] - bot[2]) * t];
  b.loft([
    [...L(0.00), 0.046, 0.068], [...L(0.28), 0.054, 0.076],
    [...L(0.68), 0.044, 0.056], [...L(1.00), 0.032, 0.038],
  ], 8, C.bag, {
    rot: Math.PI / 8, shade: 0.96,
    deform: floorY === null ? null : (p) => { if (p[1] < floorY) p[1] = floorY; },
  });
  for (const t of [0.26, 0.66]) {
    const p = L(t), q = L(t + 0.03);
    b.loft([[...p, 0.056, 0.078], [...q, 0.056, 0.078]], 8, C.strap, { c0: false, c1: false, rot: Math.PI / 8, shade: 0.90 });
  }
}

// Seated paratrooper: origin = seat top center, facing +X, wall ~ -0.25, floor y = -0.47, helmet ~ +0.90.
// Sits forward on the seat edge (main T-5 pack against seat back), knees high and apart, head slightly bowed.
export function buildTrooperGeometry() {
  const b = createBuilder();
  const ox = 0.045, oy = 0.015;
  addUpperKit(b, ox, oy);
  addHeadAndHelmet(b, [ox + 0.114, oy + 0.568, 0], 0.24);

  // Musette bag hanging below the chest reserve between the upper thighs
  b.pillow([ox + 0.195, oy + 0.025, 0], [ox + 0.215, oy + 0.140, 0], 0.095, 0.052, C.bag, 8, 0.94);

  for (const s of [-1, 1]) {
    // Baggy M1942 trousers: hips forward on seat edge, knees high & apart, bloused cuff over jump boot
    b.loft([
      [0.075, 0.075, s * 0.108, 0.084, 0.084],
      [0.245, 0.122, s * 0.138, 0.088, 0.090],
      [0.408, 0.145, s * 0.158, 0.078, 0.080],       // high knee
      [0.428, -0.150, s * 0.148, 0.078, 0.080],
      [0.426, -0.218, s * 0.144, 0.082, 0.084],      // bloused trouser cuff overhang
      [0.424, -0.268, s * 0.142, 0.054, 0.058],      // tucked into boot top
    ], 8, C.khaki, { shade: 0.95 });

    // Big bulging M1942 thigh cargo pocket (soft multi-ring pillow on outer thigh, |z| <= 0.252)
    b.pillow([0.165, 0.105, s * 0.205], [0.345, 0.135, s * 0.215], 0.044, 0.068, C.khakiDk, 8, 0.98, { ref: [0, 0, 1] });
    // Pocket flap ridge
    b.box([0.255, 0.168, s * 0.216], [0.160, 0.020, 0.036], [s * 0.20, 0, 0.16], C.khaki, 0.95);

    // T-5 harness leg strap: from lower front harness down between legs and wrapping around outer thigh
    b.strap([
      [ox + 0.115, oy + 0.025, s * 0.115],
      [0.145, 0.015, s * 0.048],
      [0.205, 0.025, s * 0.175],
      [0.215, 0.185, s * 0.182],
      [0.125, 0.155, s * 0.175],
    ], 0.038, 0.014, C.strapLt, 0.98);
    // Leg-strap hardware buckle (small light-catcher)
    b.box([0.212, 0.178, s * 0.192], [0.024, 0.032, 0.016], [0, 0, 0.12], C.metal, 1.06);

    addBoot(b, [0.424, -0.37, s * 0.142], s * -0.10, -0.47);
  }

  // M3 trench knife strapped to outer right calf (+Z)
  addCalfKnife(b, [0.424, -0.115, 0.216], -0.05);

  // Upright Griswold rifle bag (~0.98 m) between the knees, resting on cabin floor
  addGriswoldBag(b, [0.370, -0.47, 0], [0.402, 0.51, 0], -0.47);

  // Bulked M1942 arms & gloved hands holding the Griswold bag upright (staggered grip, |z| <= 0.255)
  b.loft([
    [ox + 0.092, oy + 0.485, -0.198, 0.068, 0.068],
    [ox + 0.168, oy + 0.240, -0.210, 0.058, 0.060],
    [ox + 0.268, oy + 0.252, -0.145, 0.050, 0.052],
    [ox + 0.342, oy + 0.265, -0.066, 0.038, 0.040],
  ], 8, C.khaki, { shade: 0.96 });
  addGlove(b, [ox + 0.362, oy + 0.268, -0.048], [0, 0.28, 0], -1);

  b.loft([
    [ox + 0.092, oy + 0.485, 0.198, 0.068, 0.068],
    [ox + 0.178, oy + 0.270, 0.208, 0.058, 0.060],
    [ox + 0.274, oy + 0.318, 0.138, 0.050, 0.052],
    [ox + 0.346, oy + 0.362, 0.060, 0.038, 0.040],
  ], 8, C.khaki, { shade: 0.96 });
  addGlove(b, [ox + 0.368, oy + 0.365, 0.044], [0, -0.28, 0], 1);

  return b.build();
}

// Standing, hooked-up paratrooper: origin = floor between boots, facing +X, helmet ~1.66, right hand +Z at y ~1.72.
// Leaning slightly forward under load, knees soft, right hand up on static-line snap at the overhead cable.
export function buildStandingTrooperGeometry() {
  const b = createBuilder();
  const ox = -0.025, oy = 0.785;
  addUpperKit(b, ox, oy);
  addHeadAndHelmet(b, [ox + 0.112, oy + 0.562, 0], 0.10);

  // Musette bag hanging below the chest reserve between the upper legs
  b.pillow([ox + 0.205, oy - 0.035, 0], [ox + 0.225, oy + 0.095, 0], 0.095, 0.054, C.bag, 8, 0.94);

  const legs = [
    {
      s: -1, ankle: [0.030, 0.09, -0.125], yaw: 0.08, pktA: [0.025, 0.56, -0.205], pktB: [0.005, 0.74, -0.198],
      pts: [
        [0.030, 0.198, -0.125, 0.054, 0.058],       // tucked into boot top
        [0.034, 0.252, -0.126, 0.082, 0.084],       // bloused trouser cuff overhang
        [0.072, 0.495, -0.130, 0.078, 0.080],       // soft bent knee
        [0.026, 0.675, -0.120, 0.090, 0.090],
        [-0.015, 0.840, -0.104, 0.084, 0.084],
      ],
    },
    {
      s: 1, ankle: [-0.042, 0.09, 0.125], yaw: -0.10, pktA: [-0.005, 0.56, 0.205], pktB: [-0.020, 0.74, 0.198],
      pts: [
        [-0.042, 0.198, 0.125, 0.054, 0.058],
        [-0.038, 0.252, 0.126, 0.082, 0.084],
        [0.024, 0.495, 0.130, 0.078, 0.080],
        [0.002, 0.675, 0.120, 0.090, 0.090],
        [-0.022, 0.840, 0.104, 0.084, 0.084],
      ],
    },
  ];
  for (const lg of legs) {
    b.loft(lg.pts, 8, C.khaki, { shade: 0.95 });
    // Bulging M1942 thigh cargo pocket
    b.pillow(lg.pktA, lg.pktB, 0.068, 0.044, C.khakiDk, 8, 0.98, { ref: [1, 0, 0] });
    // Harness leg strap wrapping between thighs and around hip
    b.strap([
      [ox + 0.115, oy + 0.025, lg.s * 0.115],
      [ox + 0.055, oy - 0.095, lg.s * 0.042],
      [lg.pktA[0] + 0.01, 0.69, lg.s * 0.188],
      [ox - 0.035, 0.76, lg.s * 0.155],
    ], 0.038, 0.014, C.strapLt, 0.98);
    b.box([lg.pktA[0] + 0.02, 0.70, lg.s * 0.198], [0.024, 0.032, 0.016], [0, 0, -0.08], C.metal, 1.06);
    addBoot(b, lg.ankle, lg.yaw, 0);
  }

  // M3 trench knife strapped to outer right calf (+Z)
  addCalfKnife(b, [-0.015, 0.355, 0.196], 0.08);

  // Griswold rifle bag slung tightly along left flank (-Z)
  addGriswoldBag(b, [0.11, 0.44, -0.205], [0.22, 1.36, -0.145]);

  // Left arm (-Z) steadying Griswold bag & reserve pack, gloved hand
  b.loft([
    [ox + 0.090, oy + 0.485, -0.198, 0.068, 0.068],
    [ox + 0.088, oy + 0.238, -0.220, 0.058, 0.060],
    [ox + 0.178, oy + 0.248, -0.194, 0.050, 0.052],
    [ox + 0.250, oy + 0.270, -0.152, 0.038, 0.040],
  ], 8, C.khaki, { shade: 0.96 });
  addGlove(b, [ox + 0.268, oy + 0.274, -0.144], [0, 0.2, 0], -1);

  // Right arm (+Z) raised to hold static-line snap hook on overhead anchor cable (y ~ 1.72..1.76)
  b.loft([
    [ox + 0.094, oy + 0.505, 0.198, 0.068, 0.068],
    [ox + 0.165, oy + 0.725, 0.225, 0.056, 0.058],
    [ox + 0.188, oy + 0.840, 0.165, 0.048, 0.050],
    [ox + 0.195, oy + 0.912, 0.108, 0.038, 0.040],
  ], 8, C.khaki, { shade: 0.97 });
  addGlove(b, [ox + 0.198, 1.718, 0.096], [0.15, 0, -0.10], 1);

  // Bright metal static-line snap hook on anchor cable + static-line webbing from T-5 pack over right shoulder
  b.box([ox + 0.198, 1.752, 0.096], [0.024, 0.052, 0.038], [0, 0, 0], C.metal, 1.12);
  b.box([ox + 0.198, 1.774, 0.096], [0.024, 0.020, 0.054], [0, 0, 0], C.metal, 1.12);
  b.strap([
    [ox - 0.088, oy + 0.565, 0.112],
    [ox + 0.048, oy + 0.605, 0.145],
    [ox + 0.138, oy + 0.755, 0.142],
    [ox + 0.192, 1.698, 0.098],
  ], 0.036, 0.012, C.strapLt, 1.02);

  return b.build();
}

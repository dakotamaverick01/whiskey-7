// NEON-012 paratrooper geometry: smoother shapes, raised heads, 3 variants (A=Griswold, B=leg bag, C=plain M1C + thigh gas-mask).
import { C, M, createBuilder, addUpperKit } from './trooper2-parts.js';

// M1C helmet (smooth dome + rolled brim), sculpted head/jaw, chin strap + cup, and optional net+scrim (M.AB).
function addHeadAndHelmet(b, neck, bow) {
  const cb = Math.cos(bow), sb = Math.sin(bow);
  const xf = (x, y, z) => [neck[0] + x * cb + y * sb, neck[1] - x * sb + y * cb, neck[2] + z];
  const mapR = (arr) => arr.map((r) => [...xf(r[0], r[1], r[2]), r[3], r[4], r[5]]);

  // Neck + sculpted head with jaw, chin, cheekbones & subtle nose (dark via C.face)
  b.loft(mapR([[0, -0.025, 0, 0.056, 0.054], [0.010, 0.082, 0, 0.050, 0.050]]), 10, C.face, { c0: false, c1: false, shade: 0.84 });
  b.loft(mapR([
    [0.036, 0.058, 0, 0.036, 0.054, 0.028], [0.030, 0.098, 0, 0.062, 0.078, 0.056],
    [0.024, 0.142, 0, 0.075, 0.092, 0.076], [0.016, 0.184, 0, 0.078, 0.090, 0.086],
    [0.008, 0.224, 0, 0.070, 0.078, 0.080], [0.002, 0.252, 0, 0.044, 0.048, 0.052],
  ]), 12, C.face, {
    shade: 0.88, grad: 0.05,
    deform: (p, i, _j, _cs, sn) => {
      const d = (i === 2 && sn > 0.72) ? (sn - 0.72) * 0.036 : (i === 0 && sn > 0.3) ? (sn - 0.3) * 0.016 : 0;
      if (d) { p[0] += d * cb; p[1] -= d * sb; }
    },
  });

  // M1C steel helmet: 18-sided dome, slight visor brim, ear arch, rear nape flare, open bottom with tucked lip
  const HSEG = 18;
  b.loft(mapR([
    [0.006, 0.176, 0, 0.112, 0.140, 0.134],   // tucked inner lip (avoids flat-cap normal pull)
    [0.006, 0.172, 0, 0.120, 0.151, 0.143],   // rolled brim edge
    [0.005, 0.192, 0, 0.115, 0.138, 0.132],
    [0.004, 0.224, 0, 0.111, 0.128, 0.126],
    [0.003, 0.258, 0, 0.100, 0.114, 0.114],
    [0.002, 0.288, 0, 0.078, 0.088, 0.088],
    [0.001, 0.309, 0, 0.048, 0.054, 0.054],
    [0.000, 0.320, 0, 0.016, 0.018, 0.018],
  ]), HSEG, C.helmet, {
    c0: false, grad: 0.22,
    colFn: (vi, nx, ny) => (vi < HSEG ? 0.55 : vi < HSEG * 2 ? 1.14 : 0.96 + 0.18 * Math.max(0, ny) + 0.08 * Math.max(0, nx)),
    rimFn: (vi) => (vi < HSEG ? 0.01 : vi < HSEG * 2 ? 0.90 : 0.78),
    deform: (p, i, _j, cs, sn) => {
      if (i > 3) return;
      const k = i <= 1 ? 1 : i === 2 ? 0.55 : 0.2;
      let dy = cs * cs * 0.014 * k;
      if (sn > 0.2) dy -= (sn - 0.2) * 0.018 * k;
      else if (sn < -0.25) dy -= (-sn - 0.25) * 0.022 * k;
      const brim = i === 1 ? (sn > 0.25 ? (sn - 0.25) * 0.016 : sn < -0.3 ? (-sn - 0.3) * 0.012 : 0.003) : 0;
      p[0] += dy * sb + brim * cb * Math.sign(sn || 1);
      p[1] += dy * cb - brim * sb * Math.sign(sn || 1);
    },
  });

  // Variants A & B only: snug camo net hanging slightly at brim + elastic band + flatter burlap scrim tufts
  b.setMask(M.AB);
  const cMid = xf(0.004, 0.232, 0);
  b.loft(mapR([
    [0.006, 0.175, 0, 0.122, 0.151, 0.144],
    [0.005, 0.200, 0, 0.118, 0.140, 0.135],
    [0.004, 0.244, 0, 0.112, 0.128, 0.126],
    [0.002, 0.288, 0, 0.085, 0.097, 0.097],
    [0.001, 0.314, 0, 0.048, 0.054, 0.054],
  ]), HSEG, C.net, {
    c0: false, c1: false, shade: 0.94,
    rimFn: (vi) => (vi < HSEG ? 0.58 : 0.34),
    deform: (p, i, j) => {
      const k = 1 + (i === 0 ? 0.022 : 0.032) * Math.sin(j * 3.1 + i * 1.9) + 0.016 * Math.cos(j * 5.0 - i);
      p[0] = cMid[0] + (p[0] - cMid[0]) * k;
      p[2] = cMid[2] + (p[2] - cMid[2]) * k;
    },
  });
  b.loft(mapR([[0.005, 0.197, 0, 0.121, 0.142, 0.137], [0.005, 0.210, 0, 0.120, 0.140, 0.135]]), 16, C.od, { c0: false, c1: false, shade: 0.92, rim: 0.44 });

  // Irregular matted burlap scrim tufts hugging the helmet dome under the net
  const scrims = [
    [[[0.052, 0.296, -0.044], [0.092, 0.264, -0.058], [0.112, 0.228, -0.056], [0.118, 0.194, -0.052]], 0.022, C.scrim],
    [[[-0.030, 0.304, 0.024], [0.028, 0.288, 0.072], [0.062, 0.252, 0.092], [0.074, 0.212, 0.100]], 0.024, C.scrimDk],
    [[[-0.012, 0.306, -0.018], [-0.062, 0.278, -0.062], [-0.092, 0.242, -0.074], [-0.102, 0.204, -0.076]], 0.022, C.scrim],
    [[[0.016, 0.300, 0.034], [-0.042, 0.274, 0.082], [-0.074, 0.240, 0.092], [-0.088, 0.202, 0.094]], 0.021, C.scrim],
    [[[-0.014, 0.268, -0.102], [0.004, 0.240, -0.114], [0.018, 0.210, -0.118], [0.026, 0.184, -0.116]], 0.021, C.scrim],
    [[[-0.018, 0.266, 0.102], [-0.002, 0.238, 0.114], [0.010, 0.208, 0.118], [0.018, 0.182, 0.116]], 0.021, C.scrimDk],
  ];
  for (const [pts, w, col] of scrims) {
    b.strap(pts.map((p) => xf(p[0], p[1], p[2])), w, 0.0045, col, 0.96, [0, 0, 1], { rim: 0.38 });
  }
  b.setMask(M.ALL);

  // M1C chin strap + rounded leather chin cup + cheek buckles
  b.strap([xf(0.018, 0.178, -0.106), xf(0.042, 0.114, -0.080), xf(0.076, 0.062, 0), xf(0.042, 0.114, 0.080), xf(0.018, 0.178, 0.106)],
    0.016, 0.008, C.strapLt, 0.96, [0, 0, 1], { rim: 0.60 });
  b.pillow(xf(0.078, 0.056, -0.024), xf(0.078, 0.056, 0.024), 0.014, 0.016, C.boot, 8, 0.96, { ref: [0, 1, 0], rim: 0.30 });
  for (const s of [-1, 1]) b.box(xf(0.032, 0.132, s * 0.090), [0.010, 0.014, 0.010], [0, 0, -bow], C.metal, 1.04);
}

function addGlove(b, a, tip, side) {
  b.pillow(a, tip, 0.034, 0.026, C.glove, 8, 0.95, { ref: [0, 1, 0] });
  const mid = [(a[0] + tip[0]) * 0.5, (a[1] + tip[1]) * 0.5 + 0.018, (a[2] + tip[2]) * 0.5 - side * 0.022];
  b.pillow(mid, [tip[0], tip[1] + 0.022, tip[2] - side * 0.026], 0.014, 0.012, C.glove, 6, 0.98);
}

function addBoot(b, ankle, yaw, soleY) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const pt = (d, y) => [ankle[0] + d * cy, y, ankle[2] - d * sy];
  b.loft([[ankle[0], soleY + 0.065, ankle[2], 0.048, 0.052], [ankle[0], soleY + 0.225, ankle[2], 0.055, 0.058]], 10, C.boot, { c0: false, c1: false, shade: 0.94 });
  b.loft([
    [...pt(-0.056, soleY + 0.038), 0.044, 0.042, 0.042], [...pt(0.018, soleY + 0.056), 0.052, 0.058, 0.060],
    [...pt(0.098, soleY + 0.036), 0.054, 0.038, 0.038], [...pt(0.158, soleY + 0.022), 0.036, 0.024, 0.026],
  ], 10, C.boot, { ref: [-sy, 0, -cy], rot: Math.PI / 10, shade: 0.96, deform: (p) => { if (p[1] < soleY) p[1] = soleY; } });
}

function addCalfKnife(b, pos, tiltZ) {
  const dx = -Math.sin(tiltZ), dy = Math.cos(tiltZ);
  const P = (d) => [pos[0] + dx * d, pos[1] + dy * d, pos[2]];
  b.pillow(P(-0.09), P(0.09), 0.018, 0.014, C.od, 8, 0.94, { sq: 0.36, ref: [1, 0, 0] });
  b.pillow(P(0.09), P(0.175), 0.014, 0.012, C.boot, 6, 0.96, { ref: [1, 0, 0] });
  for (const d of [-0.045, 0.045]) {
    b.loft([[pos[0] + dx * d, pos[1] + dy * d - 0.008, pos[2] - 0.052, 0.058, 0.056],
            [pos[0] + dx * d, pos[1] + dy * d + 0.008, pos[2] - 0.052, 0.058, 0.056]], 8, C.strap, { c0: false, c1: false, shade: 0.92 });
  }
}

function addGriswoldBag(b, bot, top, floorY = null) {
  const L = (t) => [bot[0] + (top[0] - bot[0]) * t, bot[1] + (top[1] - bot[1]) * t, bot[2] + (top[2] - bot[2]) * t];
  b.loft([[...L(0), 0.046, 0.068], [...L(0.28), 0.054, 0.076], [...L(0.68), 0.044, 0.056], [...L(1), 0.032, 0.038]], 10, C.bag, {
    sq: 0.24, shade: 0.96, deform: floorY === null ? null : (p) => { if (p[1] < floorY) p[1] = floorY; },
  });
  for (const t of [0.26, 0.66]) {
    b.loft([[...L(t), 0.056, 0.078], [...L(t + 0.03), 0.056, 0.078]], 10, C.strap, { c0: false, c1: false, sq: 0.24, shade: 0.90 });
  }
}

function addLegBag(b, a, c, ref = [0, 0, 1]) {
  const L = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
  b.pillow(a, c, 0.062, 0.068, C.bag, 8, 0.97, { sq: 0.30, ref, rim: 0.62 });
  for (const t of [0.28, 0.72]) {
    b.loft([[...L(t), 0.066, 0.072], [...L(t + 0.05), 0.066, 0.072]], 8, C.strapLt, { c0: false, c1: false, sq: 0.30, ref, shade: 0.94 });
  }
}

function addThighGasMask(b, a, c, bucklePos, ref = [0, 0, 1]) {
  b.pillow(a, c, 0.052, 0.068, C.bag, 8, 0.97, { sq: 0.35, ref, rim: 0.62 });
  const m = [(a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5, (a[2] + c[2]) * 0.5];
  b.loft([[m[0] - 0.01, m[1] - 0.01, m[2], 0.056, 0.072], [m[0] + 0.01, m[1] + 0.01, m[2], 0.056, 0.072]], 8, C.strapLt, { c0: false, c1: false, ref, shade: 0.95 });
  b.box(bucklePos, [0.016, 0.022, 0.016], [0, 0, 0.1], C.metal, 1.05);
}

// Seated paratrooper: origin = seat top center, facing +X, wall ~ -0.25, floor y = -0.47, helmet ~ +0.90.
export function buildTrooperGeometry() {
  const b = createBuilder();
  const ox = 0.045, oy = 0.015;
  addUpperKit(b, ox, oy);
  addHeadAndHelmet(b, [ox + 0.114, oy + 0.568, 0], 0.0); // level head: brim, jaw & chin strap read clearly

  b.pillow([ox + 0.195, oy + 0.025, 0], [ox + 0.215, oy + 0.140, 0], 0.094, 0.052, C.bag, 8, 0.94, { sq: 0.32 });

  for (const s of [-1, 1]) {
    b.loft([
      [0.075, 0.075, s * 0.108, 0.084, 0.084], [0.245, 0.122, s * 0.138, 0.088, 0.090],
      [0.390, 0.146, s * 0.156, 0.080, 0.082], [0.420, 0.118, s * 0.156, 0.078, 0.080],
      [0.428, -0.150, s * 0.148, 0.078, 0.080], [0.426, -0.218, s * 0.144, 0.082, 0.084],
      [0.424, -0.268, s * 0.142, 0.054, 0.058],
    ], 12, C.khaki, { shade: 0.95 });

    b.pillow([0.165, 0.105, s * 0.205], [0.345, 0.135, s * 0.215], 0.044, 0.068, C.khakiDk, 8, 0.98, { sq: 0.32, ref: [0, 0, 1] });
    b.pillow([0.175, 0.168, s * 0.214], [0.335, 0.174, s * 0.218], 0.018, 0.014, C.khaki, 6, 0.96, { ref: [0, 0, 1] });
    b.strap([[ox + 0.115, oy + 0.025, s * 0.115], [0.145, 0.015, s * 0.048], [0.205, 0.025, s * 0.175], [0.215, 0.185, s * 0.182], [0.125, 0.155, s * 0.175]],
      0.038, 0.014, C.strapLt, 0.98, [0, 0, 1], { rim: 0.78 });
    b.box([0.212, 0.178, s * 0.192], [0.024, 0.032, 0.016], [0, 0, 0.12], C.metal, 1.06);
    addBoot(b, [0.424, -0.37, s * 0.142], s * -0.10, -0.47);
  }
  addCalfKnife(b, [0.424, -0.115, 0.216], -0.05);

  // Shared upper arms (10-sided)
  b.loft([[ox + 0.092, oy + 0.485, -0.196, 0.068, 0.068], [ox + 0.132, oy + 0.360, -0.208, 0.062, 0.062], [ox + 0.168, oy + 0.240, -0.210, 0.058, 0.060]], 10, C.khaki, { shade: 0.96 });
  b.loft([[ox + 0.092, oy + 0.485, 0.196, 0.068, 0.068], [ox + 0.136, oy + 0.375, 0.206, 0.062, 0.062], [ox + 0.178, oy + 0.270, 0.208, 0.058, 0.060]], 10, C.khaki, { shade: 0.96 });

  // Variant A: Griswold rifle bag between knees + forearms gripping it
  b.setMask(M.A);
  addGriswoldBag(b, [0.370, -0.47, 0], [0.402, 0.51, 0], -0.47);
  b.loft([[ox + 0.168, oy + 0.240, -0.210, 0.058, 0.060], [ox + 0.268, oy + 0.252, -0.145, 0.050, 0.052], [ox + 0.342, oy + 0.265, -0.066, 0.038, 0.040]], 10, C.khaki, { shade: 0.96 });
  addGlove(b, [ox + 0.340, oy + 0.265, -0.066], [ox + 0.388, oy + 0.272, -0.034], -1);
  b.loft([[ox + 0.178, oy + 0.270, 0.208, 0.058, 0.060], [ox + 0.274, oy + 0.318, 0.138, 0.050, 0.052], [ox + 0.346, oy + 0.362, 0.060, 0.038, 0.040]], 10, C.khaki, { shade: 0.96 });
  addGlove(b, [ox + 0.344, oy + 0.360, 0.060], [ox + 0.392, oy + 0.368, 0.030], 1);

  // Variant B: bulky leg bag on right leg (+Z)
  b.setMask(M.B);
  addLegBag(b, [0.448, -0.220, 0.188], [0.456, 0.155, 0.194], [0, 0, 1]);

  // Variant C: gas-mask bag on left thigh (-Z) (plain M1C helmet via M.AB)
  b.setMask(M.C);
  addThighGasMask(b, [0.215, 0.195, -0.165], [0.375, 0.218, -0.182], [0.295, 0.268, -0.175], [0, 0, 1]);

  // Variants B & C: forearms & gloves resting on thighs/knees
  b.setMask(M.BC);
  b.loft([[ox + 0.168, oy + 0.240, -0.210, 0.058, 0.060], [ox + 0.255, oy + 0.205, -0.178, 0.050, 0.052], [ox + 0.335, oy + 0.190, -0.148, 0.038, 0.040]], 10, C.khaki, { shade: 0.96 });
  addGlove(b, [ox + 0.332, oy + 0.190, -0.148], [ox + 0.388, oy + 0.175, -0.135], -1);
  b.loft([[ox + 0.178, oy + 0.270, 0.208, 0.058, 0.060], [ox + 0.262, oy + 0.222, 0.176, 0.050, 0.052], [ox + 0.340, oy + 0.198, 0.145, 0.038, 0.040]], 10, C.khaki, { shade: 0.96 });
  addGlove(b, [ox + 0.338, oy + 0.198, 0.145], [ox + 0.392, oy + 0.180, 0.132], 1);
  b.setMask(M.ALL);

  return b.build();
}

// Standing, hooked-up paratrooper: origin = floor between boots, facing +X, helmet ~1.66, right hand +Z at y ~1.72.
export function buildStandingTrooperGeometry() {
  const b = createBuilder();
  const ox = -0.025, oy = 0.785;
  addUpperKit(b, ox, oy);
  addHeadAndHelmet(b, [ox + 0.112, oy + 0.562, 0], -0.02);

  b.pillow([ox + 0.205, oy - 0.035, 0], [ox + 0.225, oy + 0.095, 0], 0.094, 0.054, C.bag, 8, 0.94, { sq: 0.32 });

  const legs = [
    { s: -1, ankle: [0.030, 0.09, -0.125], yaw: 0.08, pktA: [0.025, 0.56, -0.205], pktB: [0.005, 0.74, -0.198],
      pts: [[0.030, 0.198, -0.125, 0.054, 0.058], [0.034, 0.252, -0.126, 0.082, 0.084], [0.072, 0.495, -0.130, 0.078, 0.080], [0.026, 0.675, -0.120, 0.090, 0.090], [-0.015, 0.840, -0.104, 0.084, 0.084]] },
    { s: 1, ankle: [-0.042, 0.09, 0.125], yaw: -0.10, pktA: [-0.005, 0.56, 0.205], pktB: [-0.020, 0.74, 0.198],
      pts: [[-0.042, 0.198, 0.125, 0.054, 0.058], [-0.038, 0.252, 0.126, 0.082, 0.084], [0.024, 0.495, 0.130, 0.078, 0.080], [0.002, 0.675, 0.120, 0.090, 0.090], [-0.022, 0.840, 0.104, 0.084, 0.084]] },
  ];
  for (const lg of legs) {
    b.loft(lg.pts, 12, C.khaki, { shade: 0.95 });
    b.pillow(lg.pktA, lg.pktB, 0.068, 0.044, C.khakiDk, 8, 0.98, { sq: 0.32, ref: [1, 0, 0] });
    b.strap([[ox + 0.115, oy + 0.025, lg.s * 0.115], [ox + 0.055, oy - 0.095, lg.s * 0.042], [lg.pktA[0] + 0.01, 0.69, lg.s * 0.188], [ox - 0.035, 0.76, lg.s * 0.155]],
      0.038, 0.014, C.strapLt, 0.98, [0, 0, 1], { rim: 0.78 });
    b.box([lg.pktA[0] + 0.02, 0.70, lg.s * 0.198], [0.024, 0.032, 0.016], [0, 0, -0.08], C.metal, 1.06);
    addBoot(b, lg.ankle, lg.yaw, 0);
  }
  addCalfKnife(b, [-0.015, 0.355, 0.196], 0.08);

  b.setMask(M.A);
  addGriswoldBag(b, [0.11, 0.44, -0.205], [0.22, 1.36, -0.145]);
  b.setMask(M.B);
  addLegBag(b, [0.028, 0.34, 0.208], [0.038, 0.74, 0.212], [1, 0, 0]);
  b.setMask(M.C);
  addThighGasMask(b, [0.098, 0.52, -0.185], [0.082, 0.71, -0.182], [0.148, 0.62, -0.185], [1, 0, 0]);
  b.setMask(M.ALL);

  // Left arm (-Z) steadying gear & right arm (+Z) hooked to overhead static-line cable
  b.loft([[ox + 0.090, oy + 0.485, -0.196, 0.068, 0.068], [ox + 0.088, oy + 0.238, -0.220, 0.058, 0.060], [ox + 0.178, oy + 0.248, -0.194, 0.050, 0.052], [ox + 0.250, oy + 0.270, -0.152, 0.038, 0.040]], 10, C.khaki, { shade: 0.96 });
  addGlove(b, [ox + 0.248, oy + 0.270, -0.152], [ox + 0.296, oy + 0.278, -0.132], -1);
  b.loft([[ox + 0.094, oy + 0.505, 0.196, 0.068, 0.068], [ox + 0.165, oy + 0.725, 0.225, 0.056, 0.058], [ox + 0.188, oy + 0.840, 0.165, 0.048, 0.050], [ox + 0.195, oy + 0.912, 0.108, 0.038, 0.040]], 10, C.khaki, { shade: 0.97 });
  addGlove(b, [ox + 0.195, 1.695, 0.108], [ox + 0.200, 1.742, 0.092], 1);

  b.box([ox + 0.198, 1.752, 0.096], [0.024, 0.052, 0.038], [0, 0, 0], C.metal, 1.12);
  b.box([ox + 0.198, 1.774, 0.096], [0.024, 0.020, 0.054], [0, 0, 0], C.metal, 1.12);
  b.strap([[ox - 0.088, oy + 0.565, 0.112], [ox + 0.048, oy + 0.605, 0.145], [ox + 0.138, oy + 0.755, 0.142], [ox + 0.192, 1.698, 0.098]], 0.036, 0.012, C.strapLt, 1.02, [0, 0, 1], { rim: 0.78 });

  return b.build();
}

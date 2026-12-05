// src/scene/flak-tracers.js — Three AA tracer types from the ground: 20 mm, 37 mm (+ self-destruct puff), small arms
// 1 draw call (instanced shader with per-instance mode), additive blend, zero per-frame allocs.

const { abs, exp, floor, max, min, random, sin } = Math;
const MAX_TR = 410; // <= 1.5x original 280 budget (420)
const EMIT_20 = 12;
const EMIT_37 = 5;
const EMIT_MG = 14;

// Linear HDR palettes tuned for AgX + War film grade (sat 0.55): [bodyR,G,B, headR,G,B]
const PAL = [
  [3.2, 0.16, 0.01, 5.0, 0.55, 0.03], // 0: 20 mm orange-red (~63%)
  [2.4, 1.85, 0.55, 4.9, 4.20, 2.20], // 1: 20 mm yellow-white (~22%)
  [0.65, 1.85, 0.58, 1.65, 3.35, 1.15], // 2: 20 mm muted green (~15%, less saturated)
  [3.4, 0.36, 0.01, 4.3, 0.72, 0.04], // 3: 37 mm bigger softer orange ball
  [1.5, 0.36, 0.04, 2.2, 0.85, 0.22], // 4: small-arms faint warm streak
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + random() * (b - a);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const set4 = (a, i, x, y, z, w) => { i *= 4; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = w; };

const TM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

// aP: xyz = world pos, w = width (or puff diameter for mode 3)
// aV: xyz = apparent velocity, w = streak length
// aC: rgb = tail/body HDR color, a = intensity
// aH: rgb = hot head HDR color, a = mode (0=20mm, 1=37mm ball, 2=small arms, 3=37mm puff)
const TRACER_VS = `
attribute vec4 aP, aV, aC, aH;
varying vec2 vU;
varying vec4 vC, vH;
varying float vD;
void main() {
  vU = uv;
  vC = aC;
  vH = aH;
  float dist = length(aP.xyz);
  vD = dist;
  // Pull high-altitude tracers inside the r=400 nightDome with identical angular size
  float sc = dist > 355.0 ? 355.0 / dist : 1.0;
  vec4 m = modelViewMatrix * vec4(aP.xyz * sc, 1.0);
  float w = aP.w * sc;
  if (aH.a > 2.5) {
    m.xy += position.xy * w;
  } else {
    vec3 v = (modelViewMatrix * vec4(aV.xyz, 0.0)).xyz;
    float l = length(v.xy);
    vec2 aL = l > 0.001 ? v.xy / l : vec2(0.0, 1.0);
    vec2 aW = vec2(aL.y, -aL.x);
    float h = max(w * 1.15, aV.w * sc * clamp(l / (length(v) + 0.001), 0.25, 1.0));
    m.xy += aW * (position.x * w) + aL * (position.y * h);
  }
  gl_Position = projectionMatrix * m;
}`;

const TRACER_FS = `
varying vec2 vU;
varying vec4 vC, vH;
varying float vD;
void main() {
  float mode = vH.a;
  float sk = smoothstep(780.0, 560.0, vD);
  vec3 col;
  if (mode < 0.5) {
    // 20 mm: small crisp bright dot + tight fast streak tail
    float dx = (vU.x - 0.5) * 2.0;
    vec2 hd = vec2(dx * 1.55, (vU.y - 0.85) * 5.6);
    float r2 = dot(hd, hd);
    float dotCore = exp(-r2 * 6.4);
    float dotHalo = exp(-r2 * 1.85) * 0.28;
    float tMask = smoothstep(0.0, 0.82, vU.y) * smoothstep(0.95, 0.84, vU.y);
    float tail = pow(clamp(vU.y / 0.85, 0.0, 1.0), 2.0) * tMask * exp(-dx * dx * 22.0) * 0.44;
    col = vH.rgb * (dotCore + dotHalo) + vC.rgb * tail;
  } else if (mode < 1.5) {
    // 37 mm: bigger, softer glowing orange ball + short warm smudge
    float dx = (vU.x - 0.5) * 2.0;
    vec2 bd = vec2(dx * 1.08, (vU.y - 0.66) * 1.95);
    float r2 = dot(bd, bd);
    float radFade = smoothstep(1.0, 0.35, length(vU - vec2(0.5, 0.66)) * 2.0);
    float ballCore = exp(-r2 * 2.2) * 0.92;
    float ballHalo = exp(-r2 * 0.72) * 0.58 * radFade;
    float tMask = smoothstep(0.0, 0.62, vU.y) * smoothstep(0.82, 0.62, vU.y);
    float tail = pow(clamp(vU.y / 0.66, 0.0, 1.0), 1.5) * tMask * exp(-dx * dx * 6.8) * 0.22;
    col = vH.rgb * ballCore + vC.rgb * (ballHalo + tail);
  } else if (mode < 2.5) {
    // Small arms / MG: faint, short, thin streak
    float dx = (vU.x - 0.5) * 2.0;
    float cw = exp(-dx * dx * 26.0);
    float along = smoothstep(0.0, 0.78, vU.y) * smoothstep(1.0, 0.86, vU.y);
    float tip = exp(-pow((vU.y - 0.84) * 6.0, 2.0)) * 0.55;
    float st = (pow(clamp(vU.y / 0.84, 0.0, 1.0), 1.5) * along * 0.68 + tip) * cw;
    col = mix(vC.rgb, vH.rgb, tip) * st;
  } else {
    // 37 mm self-destruct puff at top of trajectory
    vec2 d = (vU - 0.5) * 2.0;
    float r2 = dot(d, d);
    if (r2 >= 1.0) discard;
    float ang = atan(d.y, d.x);
    float lobe = 0.82 + 0.18 * sin(ang * 5.0 + vD * 0.13) * cos(ang * 3.0 - vD * 0.07);
    float edge = smoothstep(1.0, 0.14, sqrt(r2) / lobe);
    col = vH.rgb * exp(-r2 * 8.0) + vC.rgb * (edge * edge * 0.72);
  }
  col *= vC.a * sk;
  if (col.r + col.g + col.b < 0.002) discard;
  gl_FragColor = vec4(col, 1.0);` + TM;

export function createTracers(THREE, root, AIR, GY) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));

  const attrs = {};
  for (const k of ['aP', 'aV', 'aC', 'aH']) {
    const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX_TR * 4), 4);
    at.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(k, at);
    attrs[k] = at;
  }
  geo.instanceCount = 0;

  const mat = new THREE.ShaderMaterial({
    vertexShader: TRACER_VS,
    fragmentShader: TRACER_FS,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  root.add(mesh);

  const tracers = Array.from({ length: MAX_TR }, () => ({
    on: 0, type: 0, pal: 0, a: 0, l: 2.0, x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0, w: 1.0, ln: 4.5, g: 5, drag: 0.07, sd: 0, alpha: 1,
  }));

  const makeEmit = (type, cd) => ({
    type, cd, n: 0, t: 0, iv: 0.09, gx: -90, gz: -90,
    vx: 0, vy: 220, vz: 0, swX: 0, swZ: 0, pal: 0, burstsLeft: 0,
  });
  const emits = [
    ...Array.from({ length: EMIT_20 }, (_, i) => makeEmit(0, 0.04 + i * 0.16)),
    ...Array.from({ length: EMIT_37 }, (_, i) => makeEmit(1, 0.10 + i * 0.52)),
    ...Array.from({ length: EMIT_MG }, (_, i) => makeEmit(2, 0.06 + i * 0.11)),
  ];
  let trIdx = 0;

  function startEmitter(e, reusePos) {
    const tp = e.type;
    if (!reusePos || e.gz > 85 || e.gz < -215) {
      // ~75% port (door & port windows), ~25% starboard
      const sd = random() < 0.75 ? -1 : 1;
      const ax = tp === 2 ? rand(38, 175) : tp === 1 ? rand(55, 175) : rand(42, 185);
      e.gx = sd * ax;
      e.gz = tp === 2 ? rand(-145, 75) : tp === 1 ? rand(-165, 25) : rand(-155, 50);
      if (tp === 0) {
        const r = random();
        e.pal = r < 0.63 ? 0 : r < 0.85 ? 1 : 2; // 63% orange-red, 22% yellow-white, 15% muted green
        e.burstsLeft = 1 + floor(random() * 2);
      } else if (tp === 1) {
        e.pal = 3;
        e.burstsLeft = random() < 0.6 ? 1 : 0;
      } else {
        e.pal = 4;
        e.burstsLeft = 1 + floor(random() * 2);
      }
    } else {
      e.burstsLeft--;
    }

    const sd = e.gx < 0 ? -1 : 1;
    const ax = abs(e.gx);
    e.t = 0;
    if (tp === 0) {
      // 20 mm: fast, nearly straight, 4-8 rounds rising steeply past us (burnout 200-600 m above)
      e.n = floor(rand(4, 9));
      e.iv = rand(0.075, 0.115);
      e.vy = rand(195, 265);
      const tCross = (-GY) / e.vy; // ~0.57-0.77 s to reach y=0
      const maxIn = max(0, (ax - 18) / tCross);
      e.vx = -sd * rand(maxIn * 0.25, maxIn * 0.85);
      e.vz = rand(-26, 20);
      e.swX = rand(-11, 11);
      e.swZ = rand(-14, 14);
    } else if (tp === 1) {
      // 37 mm: slower, curving, 5-8 rounds, wider lazy spacing
      e.n = floor(rand(5, 9));
      e.iv = rand(0.24, 0.36);
      e.vy = rand(128, 168);
      const tCross = (-GY) / (e.vy * 0.88);
      const maxIn = max(0, (ax - 22) / tCross);
      e.vx = -sd * rand(maxIn * 0.18, maxIn * 0.68);
      e.vz = rand(-22, 14);
      e.swX = rand(-6, 6);
      e.swZ = rand(-8, 8);
    } else {
      // Small arms / MG: rapid short low bursts scattered across ground
      e.n = floor(rand(3, 7));
      e.iv = rand(0.055, 0.085);
      e.vy = rand(75, 130);
      e.vx = -sd * rand(-25, 58);
      e.vz = rand(-45, 40);
      e.swX = rand(-14, 14);
      e.swZ = rand(-14, 14);
    }
  }

  function spawnRound(e, mgAmt) {
    const tr = tracers[trIdx];
    trIdx = (trIdx + 1) % MAX_TR;
    const tp = e.type;
    const far = clamp(abs(e.gx) / 95, 0.75, 1.75);
    tr.on = 1;
    tr.type = tp;
    tr.pal = e.pal;
    tr.a = 0;
    tr.x = e.gx + rand(-1.0, 1.0);
    tr.y = GY + 1.5;
    tr.z = e.gz + rand(-1.0, 1.0);
    if (tp === 0) {
      tr.l = rand(1.85, 3.35); // crosses our altitude & burns out 200-600 m above us
      tr.vx = e.vx + rand(-2.2, 2.2);
      tr.vy = e.vy + rand(-3.5, 3.5);
      tr.vz = e.vz + rand(-2.2, 2.2);
      tr.w = rand(0.62, 0.94) * far;
      tr.ln = rand(4.8, 8.4) * far;
      tr.g = rand(3.0, 6.0);
      tr.drag = 0.065;
      tr.sd = 0;
      tr.alpha = 1.0;
    } else if (tp === 1) {
      tr.l = rand(2.0, 3.3); // climbs past us (+45..+185 m) while curving lazily under gravity
      tr.vx = e.vx + rand(-1.8, 1.8);
      tr.vy = e.vy + rand(-3.0, 3.0);
      tr.vz = e.vz + rand(-1.8, 1.8);
      tr.w = rand(2.2, 3.1) * far;
      tr.ln = rand(2.8, 4.0) * far;
      tr.g = rand(22, 30);
      tr.drag = 0.095;
      tr.sd = random() < 0.65 ? 1 : 0; // ~65% self-destruct puff at top
      tr.alpha = 1.0;
    } else {
      tr.l = rand(0.55, 1.05); // stays low down below the plane
      tr.vx = e.vx + rand(-6.0, 6.0);
      tr.vy = e.vy + rand(-6.0, 6.0);
      tr.vz = e.vz + rand(-6.0, 6.0);
      tr.w = rand(0.28, 0.44) * far;
      tr.ln = rand(3.0, 4.8) * far;
      tr.g = 12;
      tr.drag = 0.18;
      tr.sd = 0;
      tr.alpha = rand(0.55, 0.85) * mgAmt;
    }
  }

  function stepSim(dt, active, flakAge) {
    // 37 mm comes in waves across the flak timeline; small arms near drop zone only (last ~60 s)
    const wave37 = sin(flakAge * 0.27 - 2.3) > -0.35;
    const mgAmt = sstep(65, 82, flakAge);

    for (const e of emits) {
      if (e.n > 0) {
        e.gz += AIR * dt;
        e.vx += e.swX * dt;
        e.vz += e.swZ * dt;
        if ((e.t -= dt) <= 0) {
          if (active && (e.type !== 2 || mgAmt > 0.05)) spawnRound(e, mgAmt);
          e.t += e.iv;
          if (--e.n <= 0) {
            e.cd = e.type === 1 ? rand(1.4, 3.0) : e.type === 2 ? rand(0.35, 1.15) : rand(0.45, 1.35);
          }
        }
      } else if (active) {
        e.gz += AIR * dt;
        if (e.type === 1 && !wave37) continue;
        if (e.type === 2 && mgAmt <= 0.05) continue;
        if ((e.cd -= dt) <= 0) startEmitter(e, e.burstsLeft > 0);
      }
    }

    for (const tr of tracers) {
      if (!tr.on) continue;
      if ((tr.a += dt) >= tr.l) {
        if (tr.type === 1 && tr.sd) {
          // Transition 37 mm round into a small self-destruct puff at the top
          tr.type = 3;
          tr.a = 0;
          tr.l = rand(0.42, 0.62);
          tr.vx *= 0.12;
          tr.vy *= 0.12;
          tr.vz *= 0.12;
          tr.g = 0;
          tr.drag = 1.6;
          tr.w = tr.w * rand(1.5, 2.0);
          tr.sd = 0;
        } else {
          tr.on = 0;
        }
        continue;
      }
      const d = exp(-tr.drag * dt);
      tr.vx *= d;
      tr.vy = tr.vy * d - tr.g * dt;
      tr.vz *= d;
      tr.x += tr.vx * dt;
      tr.y += tr.vy * dt;
      tr.z += (tr.vz + AIR) * dt;
      if (tr.y < GY - 5 || tr.x * tr.x + tr.y * tr.y + tr.z * tr.z > 780 * 780) tr.on = 0;
    }
  }

  function update(dt, active, aF, flakAge = 0) {
    stepSim(dt, active, flakAge);

    const aP = attrs.aP.array, aV = attrs.aV.array, aC = attrs.aC.array, aH = attrs.aH.array;
    let n = 0;
    for (const tr of tracers) {
      if (!tr.on || n >= MAX_TR) continue;
      const u = tr.a / tr.l;
      if (tr.type === 3) {
        // 37 mm self-destruct puff: brief warm flash expanding into a soft orange puff
        const inten = sstep(0, 0.06, u) * (1 - sstep(0.22, 1.0, u)) * aF;
        if (inten < 0.008) continue;
        const sz = tr.w * (0.65 + u * 2.25);
        const cool = clamp(u * 2.2, 0, 1);
        set4(aP, n, tr.x, tr.y, tr.z, sz);
        set4(aV, n, 0, 1, 0, sz);
        set4(aC, n, lerp(3.4, 1.15, cool), lerp(0.55, 0.16, cool), lerp(0.05, 0.01, cool), inten * 0.95);
        set4(aH, n, lerp(5.4, 1.5, cool), lerp(2.2, 0.25, cool), lerp(0.45, 0.02, cool), 3.0);
        n++;
        continue;
      }

      // 20 mm & 37 mm stay bright up to burnout then snuff out cleanly; small arms fade softly
      const fadeOut = tr.type === 2 ? (1 - sstep(0.55, 1.0, u)) : (1 - sstep(0.90, 1.0, u));
      const inten = sstep(0, 0.05, u) * fadeOut * tr.alpha * aF;
      if (inten < 0.008) continue;

      const p = PAL[tr.pal];
      set4(aP, n, tr.x, tr.y, tr.z, tr.w);
      set4(aV, n, tr.vx, tr.vy, tr.vz + AIR, tr.ln);
      set4(aC, n, p[0], p[1], p[2], inten);
      set4(aH, n, p[3], p[4], p[5], tr.type);
      n++;
    }

    geo.instanceCount = n;
    if (n > 0) for (const k in attrs) attrs[k].needsUpdate = true;
  }

  function prewarm(flakAge = 0) {
    for (let i = 0; i < 48; i++) stepSim(0.08, true, flakAge);
  }

  function clear() {
    for (const tr of tracers) tr.on = 0;
    for (const e of emits) { e.n = 0; e.burstsLeft = 0; }
    geo.instanceCount = 0;
  }

  return { update, prewarm, clear };
}

// src/scene/flak-tracers.js — Curving blooming AA tracer streams from the ground (red-orange & green)
// 1 draw call (instanced velocity-aligned analytical glow dots + fading comet streaks), zero per-frame allocs.

const { abs, exp, floor, max, min, random } = Math;
const MAX_TR = 280;
const EMITTERS = 9;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + random() * (b - a);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const set4 = (a, i, x, y, z, w) => { i *= 4; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = w; };

const TM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

// aP: xyz = world pos, w = width
// aV: xyz = apparent velocity, w = streak length
// aC: rgb = tail/body HDR color, a = intensity
// aH: rgb = hot head HDR color, a = fade/glow boost
const TRACER_VS = `
attribute vec4 aP, aV, aC, aH;
varying vec2 vU;
varying vec4 vC, vH;
varying float vD;
void main() {
  vU = uv;
  vC = aC;
  vH = aH;
  vD = length(aP.xyz);
  vec4 m = modelViewMatrix * vec4(aP.xyz, 1.0);
  vec3 v = (modelViewMatrix * vec4(aV.xyz, 0.0)).xyz;
  float l = length(v.xy);
  vec2 aL = l > 0.001 ? v.xy / l : vec2(0.0, 1.0);
  vec2 aW = vec2(aL.y, -aL.x);
  float w = aP.w;
  float h = max(w * 1.25, aV.w * clamp(l / (length(v) + 0.001), 0.28, 1.0));
  m.xy += aW * (position.x * w) + aL * (position.y * h);
  gl_Position = projectionMatrix * m;
}`;

// Analytical glowing dot head + soft tapering streak tail behind each dot.
// Linear HDR intensities sit well above post.js bloom threshold (0.34) so every dot blooms cleanly.
const TRACER_FS = `
varying vec2 vU;
varying vec4 vC, vH;
varying float vD;
void main() {
  float dx = (vU.x - 0.5) * 2.0;
  // Crisp glowing dot head centered near the leading tip (vU.y = 0.84)
  vec2 hd = vec2(dx * 1.35, (vU.y - 0.84) * 4.8);
  float r2 = dot(hd, hd);
  float dotCore = exp(-r2 * 5.2);
  float dotHalo = exp(-r2 * 1.65) * 0.32;

  // Faint comet streak trailing behind the dot (vU.y: 0.0 -> 0.84)
  float tMask = smoothstep(0.0, 0.82, vU.y) * smoothstep(0.95, 0.82, vU.y);
  float tailAlong = pow(clamp(vU.y / 0.84, 0.0, 1.0), 2.1) * tMask;
  float tailCross = exp(-dx * dx * 18.0);
  float streak = tailAlong * tailCross * 0.34;

  float sk = smoothstep(378.0, 320.0, vD);
  vec3 col = vH.rgb * (dotCore + dotHalo) + vC.rgb * streak;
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
    on: 0, a: 0, l: 2.4, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 1.0, ln: 4.5, green: 0, g: 42,
  }));
  const emits = Array.from({ length: EMITTERS }, (_, i) => ({
    cd: 0.1 + i * 0.35, n: 0, t: 0, iv: 0.09,
    gx: -90, gz: -120, vx: 0, vy: 165, vz: 0,
    swX: 0, swZ: 0, green: 0, burstsLeft: 0,
  }));
  let trIdx = 0;

  function startEmitter(e, reusePos) {
    if (!reusePos || e.gz > 110 || e.gz < -220) {
      // ~68% port (door & port windows), ~32% starboard (starboard windows)
      const sd = random() < 0.68 ? -1 : 1;
      const ax = rand(45, 205);
      e.gx = sd * ax;
      e.gz = rand(-175, 45);
      e.green = random() < 0.25 ? 1 : 0; // mostly red-orange, ~25% vivid green
      e.burstsLeft = 1 + floor(random() * 2);
    } else {
      e.burstsLeft--;
    }
    const sd = e.gx < 0 ? -1 : 1;
    const ax = abs(e.gx);
    e.n = floor(rand(8, 15));
    e.iv = rand(0.088, 0.132);
    e.t = 0;
    // Apex around y = -35..+30 so curving arcs sweep right across door & window sightlines
    e.vy = rand(96, 146);
    e.vx = -sd * rand(-14, min(28, max(0, (ax - 28) * 0.52)));
    e.vz = rand(-22, 22);
    e.swX = rand(-14, 14);
    e.swZ = rand(-18, 18);
  }

  function stepSim(dt, active) {
    for (const e of emits) {
      if (e.n > 0) {
        e.gz += AIR * dt;
        e.vx += e.swX * dt;
        e.vz += e.swZ * dt;
        if ((e.t -= dt) <= 0) {
          if (active) {
            const tr = tracers[trIdx];
            trIdx = (trIdx + 1) % MAX_TR;
            const far = clamp(abs(e.gx) / 95, 0.72, 1.75);
            tr.on = 1;
            tr.a = 0;
            tr.l = rand(2.6, 3.7);
            tr.x = e.gx + rand(-1.0, 1.0);
            tr.y = GY + 1.5;
            tr.z = e.gz + rand(-1.0, 1.0);
            tr.vx = e.vx + rand(-2.2, 2.2);
            tr.vy = e.vy + rand(-3.0, 3.0);
            tr.vz = e.vz + rand(-2.2, 2.2);
            tr.w = rand(0.62, 0.96) * far;
            tr.ln = rand(3.6, 6.4) * far;
            tr.green = e.green;
            tr.g = rand(36, 48);
          }
          e.t += e.iv;
          if (--e.n <= 0) e.cd = rand(1.1, 2.9);
        }
      } else if (active) {
        e.gz += AIR * dt;
        if ((e.cd -= dt) <= 0) startEmitter(e, e.burstsLeft > 0);
      }
    }

    const drag = exp(-0.22 * dt);
    for (const tr of tracers) {
      if (!tr.on) continue;
      if ((tr.a += dt) >= tr.l) { tr.on = 0; continue; }
      tr.vx *= drag;
      tr.vy = tr.vy * drag - tr.g * dt;
      tr.vz *= drag;
      const vzApp = tr.vz + AIR;
      tr.x += tr.vx * dt;
      tr.y += tr.vy * dt;
      tr.z += vzApp * dt;
      if (tr.y < GY - 5 || tr.x * tr.x + tr.y * tr.y + tr.z * tr.z > 375 * 375) tr.on = 0;
    }
  }

  function update(dt, active, aF) {
    stepSim(dt, active);

    const aP = attrs.aP.array, aV = attrs.aV.array, aC = attrs.aC.array, aH = attrs.aH.array;
    let n = 0;
    for (const tr of tracers) {
      if (!tr.on) continue;
      const u = tr.a / tr.l;
      const inten = sstep(0, 0.06, u) * (1 - sstep(0.52, 1.0, u)) * aF;
      if (inten < 0.008 || n >= MAX_TR) continue;

      set4(aP, n, tr.x, tr.y, tr.z, tr.w);
      set4(aV, n, tr.vx, tr.vy, tr.vz + AIR, tr.ln);
      if (tr.green) {
        set4(aC, n, 0.22, 2.1, 0.26, inten);
        set4(aH, n, 0.95, 3.8, 0.52, 1.0);
      } else {
        set4(aC, n, 2.4, 0.28, 0.03, inten);
        set4(aH, n, 4.1, 1.05, 0.16, 1.0);
      }
      n++;
    }

    geo.instanceCount = n;
    if (n > 0) for (const k in attrs) attrs[k].needsUpdate = true;
  }

  function prewarm() {
    for (let i = 0; i < 24; i++) stepSim(0.08, true);
  }

  function clear() {
    for (const tr of tracers) tr.on = 0;
    for (const e of emits) { e.n = 0; e.burstsLeft = 0; }
    geo.instanceCount = 0;
  }

  return { update, prewarm, clear };
}

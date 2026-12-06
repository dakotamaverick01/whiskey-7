// src/scene/flak-beams.js — Volumetric searchlight cones in haze + source glows, cloud bloom & window wash
// 2 draw calls (instanced soft cones + instanced additive glows/wash), zero per-frame allocs.
import { SL } from '../core/sldebug.js';

const { abs, cos, hypot, max, pow, random, sin, PI } = Math;
const BEAMS = 6;
const BEAM_LEN = 335;
const MAX_GLOW = BEAMS * 3; // ground source + cloud-pierce patch + close-pass window wash

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + random() * (b - a);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const set4 = (a, i, x, y, z, w) => { i *= 4; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = w; };

const TM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

// Soft cone vertex shader
// aB: xyz = ground base, w = top radius
// aD: xyz = unit direction, w = length
// aM: x = intensity, y = noise phase, z = close-pass wash, w = smoke-hit height (0..1)
// aS: x = smoke-hit strength, y = cloud-band boost, zw = unused
const BEAM_VS = `
attribute vec4 aB, aD, aM, aS;
varying float vH;
varying vec3 vN, vV, vW;
varying vec4 vM, vS;
void main() {
  vH = position.y;
  vM = aM;
  vS = aS;
  vec3 u = normalize(aD.xyz);
  vec3 r = normalize(cross(abs(u.x) < 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), u));
  vec3 f = cross(u, r);
  vec3 w = aB.xyz + r * (position.x * aB.w) + u * (position.y * aD.w) + f * (position.z * aB.w);
  vW = w;
  vec2 rd = normalize(position.xz);
  vec3 n = normalize(vec3(rd.x * aD.w, -0.955 * aB.w, rd.y * aD.w));
  vec4 mv = modelViewMatrix * vec4(w, 1.0);
  vN = normalize(mat3(viewMatrix * modelMatrix) * normalize(r * n.x + u * n.y + f * n.z));
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

// Volumetric haze beam: brightest near ground, fading with height, gentle animated noise,
// brightening where it pierces cloud decks or nearby flak smoke.
const BEAM_FS = `
uniform float uT;
varying float vH;
varying vec3 vN, vV, vW;
varying vec4 vM, vS;

float hazeNoise(vec3 p, float t) {
  vec3 q = p * 0.028 + vec3(0.0, -t * 0.16, -t * 0.38);
  float n1 = sin(q.x * 1.7 + sin(q.z * 1.3 + q.y * 0.9)) * cos(q.y * 1.5 - q.z * 1.1);
  float n2 = sin(q.x * 4.1 - q.y * 3.1 + q.z * 2.8) * 0.45;
  float n3 = cos(q.x * 7.3 + q.y * 5.7 - q.z * 6.1) * 0.22;
  return clamp(0.5 + 0.30 * n1 + 0.16 * n2 + 0.10 * n3, 0.0, 1.0);
}

void main() {
  float nv = abs(dot(normalize(vN), normalize(vV)));
  // Very soft feathered cone silhouette (zero hard edge)
  float edge = pow(clamp(nv, 0.0, 1.0), 2.85) * (1.0 - 0.30 * pow(nv, 8.0));
  // Brightest near the ground source, fading gracefully with height
  float heightFade = smoothstep(0.0, 0.04, vH) * smoothstep(0.98, 0.20, vH) * pow(max(0.0, 1.0 - vH), 1.15);
  float sourceBoost = 1.0 / (0.55 + vH * 2.1);
  float farFade = smoothstep(375.0, 315.0, length(vW));
  float cabinClear = smoothstep(4.0, 11.0, length(vec3(vW.x, vW.y - 1.0, max(abs(vW.z) - 5.5, 0.0))));

  // Visible drifting haze wisps inside the beam
  float nz = hazeNoise(vW, uT + vM.y);
  float haze = 0.50 + 0.82 * nz;

  // Cloud-deck brightening (matches outside-clouds.js bands: lower stratus ~-82, mid ~+4)
  float lowCloud = exp(-pow((vW.y + 82.0) / 24.0, 2.0));
  float midCloud = exp(-pow((vW.y - 4.0) / 20.0, 2.0));
  float cloudHit = (lowCloud * 0.75 + midCloud * 0.95) * smoothstep(0.36, 0.84, nz) * vS.y;

  // Flak smoke brightening where an active smoke puff sits near this beam
  float smokeBand = exp(-pow((vH - vM.w) / 0.085, 2.0)) * vS.x;

  float i = edge * heightFade * sourceBoost * farFade * cabinClear * haze * vM.x * 0.36;
  i *= (1.0 + cloudHit * 0.85 + smokeBand * 1.45);
  if (i < 0.002) discard;

  vec3 col = mix(vec3(0.40, 0.64, 1.10), vec3(0.92, 0.96, 1.14), pow(nv, 2.2));
  col = mix(col, vec3(1.08, 0.95, 0.85), clamp(smokeBand * 0.45, 0.0, 0.5));
  col *= (1.0 + vM.z * 0.45) * i;
  gl_FragColor = vec4(col, 1.0);` + TM;

// Soft radial additive glows for ground searchlight sources, cloud-pierce patches & close-pass window wash
const GLOW_VS = `
attribute vec4 aP, aC;
varying vec2 vU;
varying vec4 vC;
varying float vD;
void main() {
  vU = uv;
  vC = aC;
  vD = length(aP.xyz);
  vec4 m = modelViewMatrix * vec4(aP.xyz, 1.0);
  m.xy += position.xy * aP.w;
  gl_Position = projectionMatrix * m;
}`;

const GLOW_FS = `
varying vec2 vU;
varying vec4 vC;
varying float vD;
void main() {
  vec2 d = (vU - 0.5) * 2.0;
  float r2 = dot(d, d);
  if (r2 >= 1.0) discard;
  float s = 1.0 - r2;
  float mask = s * s * (0.45 + 0.55 * exp(-r2 * 5.0));
  float sk = smoothstep(378.0, 322.0, vD);
  vec3 col = vC.rgb * (vC.a * mask * sk);
  if (col.r + col.g + col.b < 0.002) discard;
  gl_FragColor = vec4(col, 1.0);` + TM;

export function createBeams(THREE, root, AIR, GY) {
  // 1) Soft volumetric cone mesh (28 radial segments, open cylinder tapered to narrow ground source)
  const cyl = new THREE.CylinderGeometry(1, 0.045, 1, 28, 1, true);
  cyl.translate(0, 0.5, 0);
  const bGeo = new THREE.InstancedBufferGeometry();
  bGeo.setIndex(cyl.getIndex());
  bGeo.setAttribute('position', cyl.getAttribute('position'));
  const bAttrs = {};
  for (const k of ['aB', 'aD', 'aM', 'aS']) {
    const at = new THREE.InstancedBufferAttribute(new Float32Array(BEAMS * 4), 4);
    at.setUsage(THREE.DynamicDrawUsage);
    bGeo.setAttribute(k, at);
    bAttrs[k] = at;
  }
  bGeo.instanceCount = 0;
  const bMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: BEAM_VS,
    fragmentShader: BEAM_FS,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const beamMesh = new THREE.Mesh(bGeo, bMat);
  beamMesh.frustumCulled = false;
  beamMesh.renderOrder = -3;

  // 2) Additive glows: bright ground sources, soft cloud-pierce patches & close-pass window wash
  const gGeo = new THREE.InstancedBufferGeometry();
  gGeo.setIndex([0, 1, 2, 0, 2, 3]);
  gGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  gGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  const gAttrs = {};
  for (const k of ['aP', 'aC']) {
    const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GLOW * 4), 4);
    at.setUsage(THREE.DynamicDrawUsage);
    gGeo.setAttribute(k, at);
    gAttrs[k] = at;
  }
  gGeo.instanceCount = 0;
  const gMat = new THREE.ShaderMaterial({
    vertexShader: GLOW_VS,
    fragmentShader: GLOW_FS,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const glowMesh = new THREE.Mesh(gGeo, gMat);
  glowMesh.frustumCulled = false;
  glowMesh.renderOrder = -2;

  root.add(beamMesh, glowMesh);

  // 4 port beams (visible through door & port windows) + 2 starboard beams (visible through starboard windows)
  const specs = [
    [-1, 50, 88, -125],
    [-1, 120, 180, -35],
    [ 1, 58, 105, -165],
    [-1, 90, 145, 75],
    [ 1, 105, 165, 20],
    [-1, 65, 115, -200],
  ];
  const beams = specs.map(([sd, x0, x1, z0], i) => ({
    sd, x0, x1,
    bx: sd * rand(x0, x1),
    bz: z0,
    r: rand(22, 33),
    a: rand(0.14, 0.20),
    f1: rand(0.15, 0.26),
    f2: rand(0.11, 0.21),
    p1: i * 1.7 + rand(0, 2),
    p2: i * 2.3 + rand(0, 2),
    pT: 0, pD: 1, pDir: 1,
  }));
  let nextPass = 4.0;

  function update(dt, t, active, aF, bursts) {
    bMat.uniforms.uT.value = t;
    if (SL.fireOutside) { if (active) nextPass = 0; SL.fireOutside = false; }
    beamMesh.visible = SL.cones;
    let wMax = 0;
    if (active && (nextPass -= dt) <= 0) {
      let best = null, sc0 = 1e9;
      for (const b of beams) {
        if (b.pT <= 0 && b.bz >= -165 && b.bz <= 35) {
          const sc = abs(b.bz + 55) + (b.sd < 0 ? 0 : 40);
          if (sc < sc0) { sc0 = sc; best = b; }
        }
      }
      if (best) {
        best.pD = rand(2.4, 3.3);
        best.pT = best.pD;
        best.pDir = random() < 0.5 ? 1 : -1;
      }
      nextPass = rand(7.5, 13.5);
    }

    const bB = bAttrs.aB.array, bD = bAttrs.aD.array, bM = bAttrs.aM.array, bS = bAttrs.aS.array;
    const gP = gAttrs.aP.array, gC = gAttrs.aC.array;
    let gN = 0;
    const putGlow = (x, y, z, sz, r, g, b, inten) => {
      if (gN < MAX_GLOW) { set4(gP, gN, x, y, z, sz); set4(gC, gN++, r, g, b, inten); }
    };

    for (let i = 0; i < BEAMS; i++) {
      const b = beams[i];
      if ((b.bz += AIR * 0.72 * dt) > 225) {
        b.bz = -225;
        b.bx = b.sd * rand(b.x0, b.x1);
        b.r = rand(22, 33);
        b.pT = 0;
      }
      let tx = b.bx * 0.5 + sin(t * b.f1 + b.p1) * 78;
      let ty = 138;
      let tz = b.bz * 0.5 + cos(t * b.f2 + b.p2) * 75;
      if (b.pT > 0) {
        b.pT = max(0, b.pT - dt);
        const u = 1 - b.pT / b.pD;
        const bl = pow(sin(u * PI), 1.15);
        const sw = (u * 2 - 1) * b.pDir;
        tx = lerp(tx, b.sd * 12.5, bl);
        ty = lerp(ty, 1.8 + sw * 26, bl);
        tz = lerp(tz, 2 + sw * 52, bl);
      }
      const vx = tx - b.bx, vy = ty - GY, vz = tz - b.bz;
      const vl = hypot(vx, vy, vz) || 1;
      const dx = vx / vl, dy = vy / vl, dz = vz / vl;
      const ef = sstep(-225, -165, b.bz) * sstep(225, 165, b.bz);
      const cA = b.a * ef * aF;

      // Closest approach to cabin for close-pass window wash (exact existing behavior)
      const tP = clamp(-b.bx * dx + (1.1 - GY) * dy + (1.5 - b.bz) * dz, 0, BEAM_LEN);
      const px = b.bx + dx * tP, py = GY + dy * tP, pz = b.bz + dz * tP;
      const w = sstep(34, 10, hypot(px, py - 1.1, pz - 1.5)) * ef * aF * (SL.wash ? 1 : 0);
      if (b.pT > 0) wMax = max(wMax, sin((1 - b.pT / b.pD) * PI) * ef * aF);

      // Check if any active flak smoke cloud sits near this beam so the beam brightens through smoke
      let smokeH = 0.5, smokeStr = 0;
      if (bursts && cA > 0.005) {
        for (let j = 0; j < bursts.length; j++) {
          const bk = bursts[j];
          if (!bk.on || bk.far || bk.a < 0.08) continue;
          const rx = bk.x - b.bx, ry = bk.y - GY, rz = bk.z - b.bz;
          const proj = rx * dx + ry * dy + rz * dz;
          if (proj < 15 || proj > BEAM_LEN - 10) continue;
          const perp = hypot(rx - dx * proj, ry - dy * proj, rz - dz * proj);
          const hit = sstep(bk.r * 2.8 + 16, bk.r * 0.5, perp) * (1 - bk.a / bk.l);
          if (hit > smokeStr) { smokeStr = hit; smokeH = proj / BEAM_LEN; }
        }
      }

      set4(bB, i, b.bx, GY, b.bz, b.r);
      set4(bD, i, dx, dy, dz, BEAM_LEN);
      set4(bM, i, cA, b.p1, w, smokeH);
      set4(bS, i, smokeStr, 1.0, 0, 0);

      // Bright searchlight source glow near the ground (blooms softly at the projector)
      if (cA > 0.004 && SL.cones) {
        putGlow(b.bx, GY + 3.5, b.bz, 28, 0.95, 1.25, 1.85, cA * 1.65);
        // Subtle cloud-deck scatter glow where beam crosses mid-level cloud band (~y = 4)
        if (dy > 0.25) {
          const tCloud = (4.0 - GY) / dy;
          if (tCloud > 40 && tCloud < BEAM_LEN * 0.88) {
            const cx = b.bx + dx * tCloud, cy = 4.0, cz = b.bz + dz * tCloud;
            const pulse = 0.55 + 0.45 * sin(t * 0.7 + b.p1 + cx * 0.03);
            putGlow(cx, cy, cz, 32, 0.52, 0.76, 1.15, cA * 0.22 * pulse);
          }
        }
      }

      // Close-pass window wash — keep Claude's dimmed value (.16)
      if (w > 0.006) {
        const wy = py - 1.1, wz = pz - 1.5, wd = hypot(px, wy, wz) || 1, sf = max(wd, 11.5);
        putGlow((px / wd) * sf, 1.1 + (wy / wd) * sf * 0.5, 1.5 + (wz / wd) * sf, 26 + w * 22, 0.62, 0.84, 1.2, w * 0.16); // Claude: was .58, clipped windows to white
      }
    }

    SL.outsideNow = wMax;
    bGeo.instanceCount = BEAMS;
    for (const k in bAttrs) bAttrs[k].needsUpdate = true;
    gGeo.instanceCount = gN;
    if (gN > 0) for (const k in gAttrs) gAttrs[k].needsUpdate = true;
  }

  function clear() {
    bGeo.instanceCount = 0;
    gGeo.instanceCount = 0;
  }

  return { update, clear };
}

import * as THREE from 'three';

const SPEED = 65;
const GROUND_Y = -150;
const DOME_RADIUS = 370;
const TEX_SIZE = 256;

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTileGrid(n, rng) {
  const g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  return g;
}

function sampleTileGrid(grid, n, u, v) {
  const fx = u * n;
  const fy = v * n;
  const x0 = Math.floor(fx) % n;
  const y0 = Math.floor(fy) % n;
  const x1 = (x0 + 1) % n;
  const y1 = (y0 + 1) % n;
  const sx = fx - Math.floor(fx);
  const sy = fy - Math.floor(fy);
  const wx = sx * sx * (3 - 2 * sx);
  const wy = sy * sy * (3 - 2 * sy);
  const a = grid[y0 * n + x0];
  const b = grid[y0 * n + x1];
  const c = grid[y1 * n + x0];
  const d = grid[y1 * n + x1];
  return (a + (b - a) * wx) * (1 - wy) + (c + (d - c) * wx) * wy;
}

// 256x256 tileable RGBA map:
// R, G = smooth value noise; B = bocage field border distance; A = per-field shade ID
function buildLandTexture() {
  const rng = makeRng(19440606);
  const n8a = makeTileGrid(8, rng);
  const n16a = makeTileGrid(16, rng);
  const n8b = makeTileGrid(8, rng);
  const n16b = makeTileGrid(16, rng);

  const cells = 10;
  const ox = new Float32Array(cells * cells);
  const oy = new Float32Array(cells * cells);
  const cid = new Float32Array(cells * cells);
  for (let i = 0; i < cells * cells; i++) {
    ox[i] = 0.02 + rng() * 0.96;
    oy[i] = 0.02 + rng() * 0.96;
    cid[i] = rng();
  }

  const data = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  for (let y = 0; y < TEX_SIZE; y++) {
    const v = (y + 0.5) / TEX_SIZE;
    const gy = v * cells;
    const iy = Math.floor(gy);

    for (let x = 0; x < TEX_SIZE; x++) {
      const u = (x + 0.5) / TEX_SIZE;
      const gx = u * cells;
      const ix = Math.floor(gx);

      const r = 0.65 * sampleTileGrid(n8a, 8, u, v) + 0.35 * sampleTileGrid(n16a, 16, u, v);
      const g = 0.65 * sampleTileGrid(n8b, 8, u, v) + 0.35 * sampleTileGrid(n16b, 16, u, v);

      let d1 = 99;
      let d2 = 99;
      let bestId = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = (iy + dy + cells) % cells;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = (ix + dx + cells) % cells;
          const idx = ny * cells + nx;
          const px = ix + dx + ox[idx] - gx;
          const py = iy + dy + oy[idx] - gy;
          const ax = Math.abs(px) * 1.35, ay = Math.abs(py);
          const dist = 0.65 * Math.max(ax, ay) + 0.35 * Math.hypot(ax, ay); // boxy, field-like cells
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            bestId = cid[idx];
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }

      const edge = Math.min(1, (d2 - d1) * 2.6);
      const o = (y * TEX_SIZE + x) * 4;
      data[o] = (r * 255) | 0;
      data[o + 1] = (g * 255) | 0;
      data[o + 2] = (edge * 255) | 0;
      data[o + 3] = (bestId * 255) | 0;
    }
  }

  const tex = new THREE.DataTexture(data, TEX_SIZE, TEX_SIZE, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const VERT = /* glsl */ `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */ `
precision highp float;

uniform sampler2D uTex;
uniform float uCoastZ;
uniform float uTime;
uniform vec3 uMoonDir;

varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Irregular elongated flooded valley lobe (returns 0..1 water mask)
float floodBlob(vec2 g, vec2 center, vec2 radii, float angle, vec2 warp) {
  vec2 d = g - center;
  float ca = cos(angle), sa = sin(angle);
  d = vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y);
  d += warp;
  float q = length(d / radii);
  return 1.0 - smoothstep(0.76, 1.06, q);
}

// Small dark cluster of Normandy farm buildings with faint moonlit roof edge
vec2 farmCluster(vec2 g) {
  const float CELL = 420.0;
  vec2 id = floor(g / CELL);
  float rnd = hash21(id);
  if (rnd > 0.42) return vec2(0.0);

  vec2 ofs = vec2(hash21(id + 7.1), hash21(id + 19.3)) - 0.5;
  vec2 lp = (fract(g / CELL) - 0.5) * CELL - ofs * 220.0;

  // Two or three small structures (~10x16 m, ~9x11 m, ~8x8 m)
  vec2 b1 = abs(lp) - vec2(6.5, 10.0);
  vec2 b2 = abs(lp - vec2(16.0, -9.0)) - vec2(5.0, 6.5);
  vec2 b3 = abs(lp - vec2(-13.0, 12.0)) - vec2(4.5, 4.5);

  float d1 = max(b1.x, b1.y);
  float d2 = max(b2.x, b2.y);
  float d3 = max(b3.x, b3.y);
  float d = min(d1, min(d2, d3));

  float body = 1.0 - smoothstep(0.0, 2.5, d);
  // Thin moonlit roof glint on port (-X) slope
  float roof = body * smoothstep(2.0, -4.0, lp.x) * 0.6;
  return vec2(body, roof);
}

// Distant flickering fire (core + subtle ground glow)
vec3 fireGlow(vec2 g, vec2 pos, float phase, float f1, float f2) {
  vec2 d = g - pos;
  float d2 = dot(d, d);
  if (d2 > 4500.0) return vec3(0.0);
  float flick = 0.72 + 0.28 * sin(uTime * f1 + phase) * sin(uTime * f2 + phase * 1.7);
  float core = exp(-d2 * 0.055);
  float halo = exp(-d2 * 0.0014) * 0.11;
  return (vec3(1.85, 0.55, 0.09) * core + vec3(0.85, 0.22, 0.03) * halo) * flick;
}

void main() {
  vec3 dir = normalize(vWorldPos - cameraPosition);
  if (dir.y >= -0.002) discard;

  float t = (${GROUND_Y.toFixed(1)} - cameraPosition.y) / dir.y;
  if (t <= 0.0 || t > 5800.0) discard;

  vec3 hit = cameraPosition + dir * t;
  // Ground-fixed coordinates in metres: g.y = 0 at nominal coast, > 0 inland
  vec2 g = vec2(hit.x, uCoastZ - hit.z);

  // Lookup 1: large-scale noise (coast irregularity, flood warp, macro terrain)
  vec4 macro = texture2D(uTex, g * 0.00043);

  float coastWave =
    sin(g.x * 0.00105) * 92.0 +
    sin(g.x * 0.00285 + 1.7) * 44.0 +
    sin(g.x * 0.0072 - 0.8) * 16.0 +
    (macro.r - 0.5) * 34.0;

  float inland = g.y + coastWave;
  if (inland < -28.0) discard;

  // Lookup 2: rotated & lightly warped Normandy bocage fields + hedgerows
  vec2 bocRot = vec2(g.x * 0.94 - g.y * 0.34, g.x * 0.34 + g.y * 0.94);
  vec4 boc = texture2D(uTex, bocRot * 0.00125 + (macro.rg - 0.5) * 0.08);

  // Lookup 3: fine animated ripple / surf detail
  vec4 detail = texture2D(uTex, g * 0.0075 + vec2(uTime * 0.012, -uTime * 0.028));

  // --- Base bocage fields (very dark moonlit green-greys, occasional lighter field) ---
  float fieldId = boc.a;
  vec3 col = mix(vec3(0.005, 0.008, 0.008), vec3(0.010, 0.014, 0.012), fieldId);
  // A few lighter plowed/meadow fields
  col = mix(col, vec3(0.015, 0.018, 0.016), smoothstep(0.80, 0.95, fieldId));
  // Occasional dark orchard / woodlot
  col = mix(col, vec3(0.003, 0.005, 0.005), 1.0 - smoothstep(0.08, 0.18, fieldId));
  // Subtle micro-variation and macro terrain modulation
  col *= 0.82 + 0.36 * boc.g; // static (detail scrolls; would make fields crawl)
  col *= 0.85 + 0.30 * macro.g;

  // Darker hedgerow lines along field borders
  float hedge = 1.0 - smoothstep(0.05, 0.21, boc.b);
  col = mix(col, vec3(0.002, 0.003, 0.004), hedge * 0.85);

  // --- Faint pale roads ---
  float rCoast = abs(inland - (250.0 + sin(g.x * 0.0017) * 65.0 + (macro.r - 0.5) * 45.0));
  float rIn1 = abs(g.x - (-220.0 + sin(g.y * 0.0013 + 0.6) * 145.0 + (macro.g - 0.5) * 55.0));
  float rIn2 = abs(g.x - (270.0 + sin(g.y * 0.0011 - 1.1) * 160.0 + (macro.r - 0.5) * 55.0));
  float road = max(
    1.0 - smoothstep(2.0, 5.5, rCoast),
    max(1.0 - smoothstep(2.0, 5.2, rIn1), 1.0 - smoothstep(2.0, 5.2, rIn2))
  );
  road *= smoothstep(55.0, 95.0, inland);
  col = mix(col, vec3(0.016, 0.018, 0.021), road * 0.6);

  // --- Small dark clusters of farm buildings ---
  vec2 farm = farmCluster(g);
  float farmMask = farm.x * smoothstep(80.0, 130.0, inland);
  vec3 farmCol = mix(vec3(0.004, 0.005, 0.006), vec3(0.020, 0.024, 0.029), farm.y);
  col = mix(col, farmCol, farmMask * 0.9);

  // --- Flooded river valleys (3 large irregular areas mirroring moonlight) ---
  vec2 fWarp = (macro.rg - 0.5) * 170.0 + (detail.rg - 0.5) * 28.0;
  float flood = 0.0;
  flood = max(flood, floodBlob(g, vec2(-330.0, 690.0), vec2(210.0, 125.0), 0.35, fWarp));
  flood = max(flood, floodBlob(g, vec2(340.0, 1360.0), vec2(225.0, 135.0), -0.42, fWarp));
  flood = max(flood, floodBlob(g, vec2(-470.0, 2180.0), vec2(300.0, 165.0), 0.22, fWarp));
  flood *= smoothstep(140.0, 240.0, inland);

  vec3 V = normalize(cameraPosition - hit);
  if (flood > 0.01) {
    vec3 N = normalize(vec3((detail.r - 0.5) * 0.09, 1.0, (detail.g - 0.5) * 0.09));
    vec3 H = normalize(uMoonDir + V);
    float ndh = max(dot(N, H), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    vec3 water = vec3(0.010, 0.016, 0.024);
    water += vec3(0.020, 0.030, 0.045) * fresnel;
    water += vec3(0.72, 0.84, 1.0) * (pow(ndh, 24.0) * 0.035 + pow(ndh, 160.0) * 0.12);
    // Tops of drowned hedgerows faintly breaking the surface
    water = mix(water, vec3(0.006, 0.009, 0.011), hedge * 0.12);

    col = mix(col, water, flood);
  }

  // --- Coastline: pale beach, low moonlit dunes, wet foreshore, surf ---
  float beachW = 26.0 + macro.g * 18.0;
  float beachMask = smoothstep(-2.0, 4.0, inland) * (1.0 - smoothstep(beachW, beachW + 26.0, inland));
  float duneRidge = smoothstep(8.0, 20.0, inland) * (1.0 - smoothstep(22.0, beachW + 18.0, inland));
  vec3 sandCol = vec3(0.044, 0.050, 0.056) * (0.85 + 0.30 * detail.g);
  sandCol += vec3(0.022, 0.026, 0.032) * duneRidge * (0.5 + 0.5 * detail.r);

  // Wet foreshore sheen near water's edge
  float wetMask = smoothstep(-2.0, 2.0, inland) * (1.0 - smoothstep(5.0, 14.0, inland));
  vec3 Hflat = normalize(uMoonDir + V);
  float wetSpec = pow(max(Hflat.y, 0.0), 32.0) * 0.14;
  sandCol = mix(sandCol, vec3(0.022, 0.030, 0.040) + vec3(0.65, 0.78, 0.95) * wetSpec, wetMask * 0.75);

  col = mix(col, sandCol, beachMask);

  // Small irregular surf line on the sea side
  float wavePhase = sin(inland * 0.34 - uTime * 1.15 + detail.r * 3.5);
  float shoreFoam = exp(-pow((inland + 1.5) * 0.26, 2.0)) * (0.55 + 0.45 * detail.g);
  float outerSurf = exp(-pow((inland + 13.0) * 0.15, 2.0)) * smoothstep(0.25, 0.85, wavePhase) * detail.r;
  float surf = clamp(shoreFoam + outerSurf * 0.65, 0.0, 1.0);
  vec3 surfCol = vec3(0.085, 0.105, 0.130);
  col = mix(col, surfCol, surf * (1.0 - smoothstep(2.0, 10.0, inland)));

  // Alpha: solid on land/beach, feathered on surf into the sea below
  float landAlpha = smoothstep(-2.5, 2.0, inland);
  float alpha = max(landAlpha, surf * smoothstep(-27.0, -6.0, inland));

  // --- Distant horizon night haze ---
  float haze = smoothstep(850.0, 4400.0, t);
  col = mix(col, vec3(0.011, 0.016, 0.025), haze * 0.85);

  // --- Three tiny flickering distant fires (burning buildings) ---
  vec3 fire = vec3(0.0);
  fire += fireGlow(g, vec2(-680.0, 1140.0), 0.7, 7.3, 13.1);
  fire += fireGlow(g, vec2(-910.0, 2420.0), 2.4, 8.9, 15.7);
  fire += fireGlow(g, vec2(740.0, 1790.0), 4.1, 6.5, 11.9);
  col += fire * (1.0 - haze * 0.45);

  // Soft horizon cutoff
  alpha *= 1.0 - smoothstep(4300.0, 5800.0, t);
  if (alpha < 0.005) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function create(ctx) {
  const moonDir = new THREE.Vector3(-300, 130, -90).normalize();
  const tex = buildLandTexture();

  const geo = new THREE.SphereGeometry(
    DOME_RADIUS,
    32,
    16,
    0,
    Math.PI * 2,
    Math.PI * 0.48,
    Math.PI * 0.52
  );

  const uniforms = {
    uTex: { value: tex },
    uCoastZ: { value: 0 },
    uTime: { value: 0 },
    uMoonDir: { value: moonDir },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = -15; // after sea (-20), before clouds (-10) and flak (-3..-1)
  ctx.scene.add(mesh);

  const camPos = new THREE.Vector3();
  let active = false;
  let coastZ = 0;

  ctx.coast = {
    cross(inSeconds) {
      coastZ = -inSeconds * SPEED;
      uniforms.uCoastZ.value = coastZ;
      active = true;
      mesh.visible = true;
      ctx.camera.getWorldPosition(camPos);
      mesh.position.copy(camPos);
    },
  };

  return {
    update(dt, t) {
      if (!active) return;
      coastZ += SPEED * dt;
      uniforms.uCoastZ.value = coastZ;
      uniforms.uTime.value = t;
      ctx.camera.getWorldPosition(camPos);
      mesh.position.copy(camPos);
    },
  };
}
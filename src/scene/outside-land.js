import * as THREE from 'three';
import { GROUND_Y, VERT, FRAG_HELPERS } from './outside-land-shader.js';
import { buildGroundMapTexture, MAP_BOUNDS } from './outside-land-map.js';

const SPEED = 65;
const DOME_RADIUS = 370;
const TEX_SIZE = 256;
const MAP_INV_W = 1 / (MAP_BOUNDS.xMax - MAP_BOUNDS.xMin);
const MAP_INV_H = 1 / (MAP_BOUNDS.yMax - MAP_BOUNDS.yMin);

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

// 256x256 tileable RGBA noise map:
// R, G = smooth multi-octave value noise (warp, macro terrain, field variation)
// B, A = finer clumpy noise (hedgerow foliage, orchards, water ripple gradients)
function buildLandTexture() {
  const rng = makeRng(19440606);
  const g4a = makeTileGrid(4, rng), g8a = makeTileGrid(8, rng), g16a = makeTileGrid(16, rng);
  const g4b = makeTileGrid(4, rng), g8b = makeTileGrid(8, rng), g16b = makeTileGrid(16, rng);
  const g16c = makeTileGrid(16, rng), g32c = makeTileGrid(32, rng);
  const g16d = makeTileGrid(16, rng), g32d = makeTileGrid(32, rng);

  const data = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  for (let y = 0; y < TEX_SIZE; y++) {
    const v = (y + 0.5) / TEX_SIZE;
    for (let x = 0; x < TEX_SIZE; x++) {
      const u = (x + 0.5) / TEX_SIZE;
      const r = 0.50 * sampleTileGrid(g4a, 4, u, v) + 0.33 * sampleTileGrid(g8a, 8, u, v) + 0.17 * sampleTileGrid(g16a, 16, u, v);
      const g = 0.50 * sampleTileGrid(g4b, 4, u, v) + 0.33 * sampleTileGrid(g8b, 8, u, v) + 0.17 * sampleTileGrid(g16b, 16, u, v);
      const b = 0.58 * sampleTileGrid(g16c, 16, u, v) + 0.42 * sampleTileGrid(g32c, 32, u, v);
      const a = 0.58 * sampleTileGrid(g16d, 16, u, v) + 0.42 * sampleTileGrid(g32d, 32, u, v);

      const o = (y * TEX_SIZE + x) * 4;
      data[o] = (r * 255) | 0;
      data[o + 1] = (g * 255) | 0;
      data[o + 2] = (b * 255) | 0;
      data[o + 3] = (a * 255) | 0;
    }
  }

  const tex = new THREE.DataTexture(data, TEX_SIZE, TEX_SIZE, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const FRAG = /* glsl */ `
precision highp float;

uniform sampler2D uTex;
uniform sampler2D uMap;
uniform float uCoastZ;
uniform float uTime;
uniform vec3 uMoonDir;

varying vec3 vWorldPos;
${FRAG_HELPERS}
void main() {
  vec3 dir = normalize(vWorldPos - cameraPosition);
  if (dir.y >= -0.002) discard;

  float t = (${GROUND_Y.toFixed(1)} - cameraPosition.y) / dir.y;
  if (t <= 0.0 || t > 5800.0) discard;

  vec3 hit = cameraPosition + dir * t;
  vec2 g = vec2(hit.x, uCoastZ - hit.z);

  // Lookup 1 (static): large-scale noise (~2.6 km tile)
  vec4 macro = texture2D(uTex, g * 0.00038);

  float coastWave =
    sin(g.x * 0.00105) * 92.0 +
    sin(g.x * 0.00285 + 1.7) * 44.0 +
    sin(g.x * 0.0072 - 0.8) * 16.0 +
    (macro.r - 0.5) * 34.0;
  float inland = g.y + coastWave;
  if (inland < -28.0) discard;

  // Lookup 2 (static): medium-fine terrain/foliage grain (~270 m tile)
  vec4 grain = texture2D(uTex, g * 0.0037);

  // Lookup 3 (static): real Cotentin map (R=road, G=railway, B=Merderet floods, A=village)
  vec2 mapUV = (g - vec2(${MAP_BOUNDS.xMin.toFixed(1)}, ${MAP_BOUNDS.yMin.toFixed(1)}))
             * vec2(${MAP_INV_W.toFixed(8)}, ${MAP_INV_H.toFixed(8)});
  vec2 inMap = step(vec2(0.001), mapUV) * step(mapUV, vec2(0.999));
  vec4 map = texture2D(uMap, clamp(mapUV, 0.0, 1.0)) * (inMap.x * inMap.y);

  float pxM = t * 0.0024;
  float aa = max(1.5, pxM * 0.85);
  float distFade = 1.0 - smoothstep(1900.0, 4200.0, t);

  // --- 1. Normandy bocage fields & hedgerows ---
  float coastOpen = smoothstep(320.0, 1050.0, inland);
  vec4 boc = sampleBocage(g, macro.rg - 0.5, coastOpen);
  float dHedge = boc.x;
  float fieldId = boc.y;
  float moonDot = boc.z;

  // Dark, low-contrast cool moonlit grey-green fields
  vec3 col = mix(vec3(0.0085, 0.0115, 0.0110), vec3(0.0145, 0.0185, 0.0168), fieldId);
  col = mix(col, vec3(0.0225, 0.0265, 0.0235), smoothstep(0.72, 0.94, fieldId));
  float isWood = 1.0 - smoothstep(0.06, 0.15, fieldId);
  col = mix(col, vec3(0.0038, 0.0055, 0.0052) * (0.65 + 0.70 * grain.b), isWood);
  // Static organic interior mottling + sparse orchard/tree clumps
  col *= (0.76 + 0.48 * grain.r) * (0.78 + 0.44 * macro.g);
  float treeDot = smoothstep(0.75, 0.90, grain.b * 0.62 + grain.a * 0.52) * coastOpen * distFade;
  col *= 1.0 - treeDot * 0.42;
  col = mix(col * vec3(0.94, 0.98, 1.05), col, coastOpen);

  // Near-black 5-8 m hedgerows with organic leafy edges; kept clear of roads & railways
  float clearCorridor = (1.0 - smoothstep(0.14, 0.40, map.r)) * (1.0 - smoothstep(0.14, 0.42, map.g));
  float hedgePresence = smoothstep(140.0, 620.0, inland) * clearCorridor;
  float dLeafy = dHedge + (grain.b - 0.5) * 3.4 + (grain.a - 0.5) * 1.8;
  float hedgeHalfW = 3.2 + grain.b * 1.8 + pxM * 0.40;
  float hedgeMask = (1.0 - smoothstep(hedgeHalfW - aa * 0.6, hedgeHalfW + aa * 1.9 + 1.8, dLeafy)) * hedgePresence;
  float rimBand = smoothstep(hedgeHalfW - 0.5, hedgeHalfW + 2.2, dLeafy)
                * (1.0 - smoothstep(hedgeHalfW + 2.2, hedgeHalfW + 6.5 + aa, dLeafy));
  float rimLight = rimBand * smoothstep(0.15, 0.85, moonDot) * hedgePresence * distFade;
  float shBand = smoothstep(hedgeHalfW - 0.5, hedgeHalfW + 1.8, dLeafy)
               * (1.0 - smoothstep(hedgeHalfW + 4.5, hedgeHalfW + 14.0 + aa, dLeafy));
  float hedgeShadow = shBand * smoothstep(0.10, 0.80, -moonDot) * hedgePresence * distFade;

  col = mix(col, col * 0.38, hedgeShadow * 0.75);
  col = mix(col, vec3(0.0010, 0.0015, 0.0018), hedgeMask * (0.85 + 0.13 * distFade));
  col += vec3(0.012, 0.015, 0.017) * rimLight * 0.72;

  // --- 2. Real roads (R: main + lanes, hedged verges) & railways (G: pale bed, dark line, no verges) ---
  float inlandRoad = smoothstep(100.0, 180.0, inland);
  float roadTrack = smoothstep(0.32, 0.62, map.r) * mix(0.55, 1.0, smoothstep(0.55, 0.90, map.r)) * inlandRoad;
  float roadVerge = smoothstep(0.06, 0.24, map.r) * (1.0 - smoothstep(0.30, 0.50, map.r))
                  * smoothstep(180.0, 340.0, inland) * (1.0 - smoothstep(0.12, 0.35, map.b));
  col = mix(col, vec3(0.0012, 0.0017, 0.0020), roadVerge * 0.62);
  col = mix(col, vec3(0.022, 0.026, 0.028) * (0.86 + 0.28 * grain.g), roadTrack * 0.78);

  float railBed = smoothstep(0.14, 0.46, map.g) * inlandRoad;
  float railTrack = smoothstep(0.70, 0.93, map.g) * inlandRoad;
  col = mix(col, vec3(0.0155, 0.0175, 0.0195) * (0.88 + 0.24 * grain.g), railBed * 0.66);
  col = mix(col, vec3(0.0020, 0.0024, 0.0030), railTrack * 0.88);

  // --- 3. Real villages (blackout: no lights, nearest 1 evaluated) + scattered farms ---
  vec4 vil = map.a > 0.02 ? evalNearestVillage(g) : vec4(0.0);

  float inVillage = clamp(vil.x + vil.w, 0.0, 1.0);
  col = mix(col, vec3(0.023, 0.027, 0.030) * (0.9 + 0.2 * grain.g), vil.w * 0.80);
  col = mix(col, vec3(0.0009, 0.0013, 0.0016), vil.z * 0.90);
  col = mix(col, mix(vec3(0.0025, 0.0032, 0.0040), vec3(0.026, 0.030, 0.035), vil.y), vil.x * 0.94);

  if (inVillage < 0.05 && map.r < 0.25 && map.g < 0.25 && map.b < 0.15) {
    vec2 farm = farmCluster(g);
    float fMask = farm.x * smoothstep(180.0, 320.0, inland);
    col = mix(col, mix(vec3(0.0025, 0.0032, 0.0040), vec3(0.022, 0.026, 0.030), farm.y), fMask * 0.9);
  }

  // --- 4. Merderet floods (B channel; La Fiere causeway & rail embankment stay raised above water) ---
  float floodRaw = map.b;
  float flood = 0.0;
  float causeway = 0.0;
  if (floodRaw > 0.01) {
    float shoreNoise = (grain.r - 0.5) * 0.22 + (macro.g - 0.5) * 0.24;
    flood = smoothstep(0.18, 0.56, floodRaw + shoreNoise);
    float knoll = smoothstep(0.76, 0.90, macro.r * 0.65 + grain.g * 0.35) * smoothstep(0.90, 0.35, floodRaw);
    causeway = smoothstep(0.22, 0.55, map.r);
    float railEmb = smoothstep(0.22, 0.52, map.g);
    flood *= (1.0 - knoll * 0.85) * (1.0 - causeway * 0.96) * (1.0 - railEmb * 0.92);
  }

  vec3 V = normalize(cameraPosition - hit);
  vec4 ripple = vec4(0.5);

  // Lookup 4 (animated): water ripple & surf detail ONLY where water/surf exists
  if (flood > 0.005 || inland < 45.0) {
    ripple = texture2D(uTex, g * 0.0082 + vec2(uTime * 0.011, -uTime * 0.023));
  }

  if (flood > 0.005) {
    // Lookup 5 (animated): cross-ripple for natural broken silver glint
    vec4 rip2 = texture2D(uTex, g * 0.0145 + vec2(-uTime * 0.014, uTime * 0.017));
    vec2 rGrad = (ripple.ba - 0.5) * 0.065 + (rip2.ba - 0.5) * 0.045;
    vec3 N = normalize(vec3(rGrad.x, 1.0, rGrad.y));
    vec3 H = normalize(uMoonDir + V);
    float ndh = max(dot(N, H), 0.0);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    float moonSide = smoothstep(-0.35, 0.85, dot(normalize(dir.xz), normalize(uMoonDir.xz)));

    vec3 water = vec3(0.009, 0.015, 0.024);
    water += vec3(0.022, 0.033, 0.048) * fres * (0.40 + 0.60 * moonSide);
    float sheen = pow(ndh, 20.0) * 0.032;
    float glint = pow(ndh, 96.0) * 0.085 * (0.50 + 0.90 * ripple.r);
    water += vec3(0.66, 0.78, 0.94) * (sheen + glint) * (0.32 + 0.68 * moonSide);

    float drowned = hedgeMask * mix(0.50, 0.05, smoothstep(0.15, 0.70, flood)) * (0.3 + 0.7 * grain.g); // Claude: faint, patchy
    water = mix(water, vec3(0.003, 0.005, 0.008), drowned);

    float mud = smoothstep(0.02, 0.18, flood) * (1.0 - smoothstep(0.18, 0.45, flood));
    col = mix(col, vec3(0.004, 0.006, 0.009), mud * 0.65);
    col = mix(col, water, smoothstep(0.08, 0.42, flood));
  }
  if (causeway > 0.05) {
    col = mix(col, vec3(0.025, 0.029, 0.032) * (0.9 + 0.2 * grain.g), causeway * 0.65);
  }

  // --- 5. Coastline: pale beach, low moonlit dunes, wet foreshore, surf ---
  if (inland < 75.0) {
    float beachW = 26.0 + macro.g * 18.0;
    float beachMask = smoothstep(-2.0, 4.0, inland) * (1.0 - smoothstep(beachW, beachW + 26.0, inland));
    float duneRidge = smoothstep(8.0, 20.0, inland) * (1.0 - smoothstep(22.0, beachW + 18.0, inland));
    vec3 sandCol = vec3(0.044, 0.050, 0.056) * (0.85 + 0.30 * grain.g);
    sandCol += vec3(0.022, 0.026, 0.032) * duneRidge * (0.5 + 0.5 * grain.r);

    float wetMask = smoothstep(-2.0, 2.0, inland) * (1.0 - smoothstep(5.0, 14.0, inland));
    vec3 Hflat = normalize(uMoonDir + V);
    float wetSpec = pow(max(Hflat.y, 0.0), 32.0) * 0.14;
    sandCol = mix(sandCol, vec3(0.022, 0.030, 0.040) + vec3(0.65, 0.78, 0.95) * wetSpec, wetMask * 0.75);
    col = mix(col, sandCol, beachMask);
  }

  float surf = 0.0;
  if (inland < 16.0) {
    float wavePhase = sin(inland * 0.34 - uTime * 1.15 + ripple.r * 3.5);
    float shoreFoam = exp(-pow((inland + 1.5) * 0.26, 2.0)) * (0.55 + 0.45 * ripple.g);
    float outerSurf = exp(-pow((inland + 13.0) * 0.15, 2.0)) * smoothstep(0.25, 0.85, wavePhase) * ripple.r;
    surf = clamp(shoreFoam + outerSurf * 0.65, 0.0, 1.0);
    col = mix(col, vec3(0.085, 0.105, 0.130), surf * (1.0 - smoothstep(2.0, 10.0, inland)));
  }

  float landAlpha = smoothstep(-2.5, 2.0, inland);
  float alpha = max(landAlpha, surf * smoothstep(-27.0, -6.0, inland));

  // --- 6. Sainte-Mere-Eglise fire at (+700, 9403) ---
  vec2 fd = g - vec2(700.0, 9403.0);
  float fd2 = dot(fd, fd);
  vec3 fireAdd = vec3(0.0);
  if (fd2 < 650.0 * 650.0) {
    float flick = 0.80 + 0.13 * sin(uTime * 6.7) * sin(uTime * 11.3 + 0.9) + 0.07 * sin(uTime * 17.3);
    float core = exp(-fd2 / (20.0 * 20.0));
    float inner = exp(-fd2 / (62.0 * 62.0));
    float wideGlow = exp(-fd2 / (220.0 * 220.0));
    float bounce = mix(0.65, 1.45, clamp(vil.x * 0.8 + vil.w * 0.5, 0.0, 1.0)) * (1.0 - hedgeMask * 0.45);
    col += vec3(0.20, 0.050, 0.007) * wideGlow * bounce * (0.90 + 0.10 * flick);
    fireAdd = (vec3(2.6, 0.90, 0.17) * core + vec3(0.85, 0.24, 0.03) * inner) * flick;
  }

  // One tiny distant burning aircraft point far to port
  vec2 wd = g - vec2(-1480.0, 4650.0);
  float wd2 = dot(wd, wd);
  if (wd2 < 120.0 * 120.0) {
    float wf = 0.78 + 0.22 * sin(uTime * 8.1 + 1.4) * sin(uTime * 13.7);
    fireAdd += (vec3(1.4, 0.42, 0.07) * exp(-wd2 / 140.0) + vec3(0.35, 0.09, 0.01) * exp(-wd2 / 2400.0)) * wf;
  }

  // --- 7. Distant horizon night haze ---
  float haze = smoothstep(950.0, 4400.0, t);
  col = mix(col, vec3(0.011, 0.016, 0.025), haze * 0.84);
  col += fireAdd * (1.0 - haze * 0.28);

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
  const groundMap = buildGroundMapTexture(THREE);

  const geo = new THREE.SphereGeometry(
    DOME_RADIUS, 32, 16, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52
  );

  const uniforms = {
    uTex: { value: tex },
    uMap: { value: groundMap.texture },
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
    mapCanvas: groundMap.canvas,
    mapPaintMs: groundMap.paintMs,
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
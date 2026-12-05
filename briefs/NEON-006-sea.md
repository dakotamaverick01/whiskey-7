<!-- The owner: open the raw link, select all, copy, paste into a NEW chat in Google AI Studio.
Copy Neon's whole reply (all parts) and paste it back to Claude: "Neon's reply to NEON-006". -->
# NEON-006 — Make the sea stop looking like a repeating pattern

You have no access to the project files; everything you need is below. Write the code, then
reply in the exact format at the end.

## The project
Whiskey 7 is a short, phone-first 3D web scene: riding inside the C-47 "Whiskey 7" with a stick
of paratroopers on the night of 5–6 June 1944, ~150 m over the English Channel. Plain JavaScript
ES modules + **Three.js r169** (CDN, no build step). It must run smoothly on an iPhone. You see
the sea through the open jump door and small windows.

## The problem
You wrote this sea earlier and it works, but on the phone **the water looks like a formulaic,
repeating pattern**: the tiling of the 256×256 wave texture is obvious.

## Your task
Keep the same look (very dark moonlit Channel, the moon's glitter path, Fresnel sky reflection)
but make the surface read as **natural open sea**:
1. Break the tiling: layers at non-integer scale ratios and different rotations, plus a large,
   slow **macro variation** (patches of rougher and calmer water, slightly different darkness)
   so no two areas look the same.
2. A sense of **wind and swell**: a long, slow swell direction, with smaller chop riding on it,
   and occasional faint whitecaps (very sparse, very dim).
3. The glitter path should break up into sparkles on the wave facets, not a smooth smear.
4. Distance: detail softens towards the horizon (no shimmering moiré at grazing angles).

## Allowed files
- `src/scene/outside.js`
- `src/scene/outside-shared.js`

(Their current contents are at the end. Don't change anything about clouds or the formation;
keep every export that other files import: `SPEED`, `SEA_Y`, `MOON_RAW`, `makeRng`,
`buildSeaTexture`, `buildCloudTexture`, and whatever else is exported now.)

## Facts (read-only)
- Module contract: `create(ctx)` returns `{ update(dt, t) }`. Another module (`outside-land.js`)
  draws land over the sea later in the story using its own mesh at radius 370; you don't need to
  do anything for it, just keep the sea mesh at radius 375.
- Every material keeps `fog: false`. Tone mapping ACESFilmic, sRGB output.

## Budget (phone)
- Same draw calls as now (the sea is **1 draw call**), no new meshes. Texture memory: at most
  one 512×512 (or two 256×256) generated in code. No image files, no reflections pass, no
  post-processing. Fragment shader: ≤ 6 texture lookups per pixel.
- Each file **under 15 KB**.

## Rules
- Touch only the two allowed files. Imports: `three` and relative paths only.

## Reply format
The complete contents of every file you changed, one code block each, with the path on the line
above it, then at most 5 lines of notes. No partial snippets. If you run out of room, stop at
the end of a file, write **CONTINUE NEXT**, and wait; the owner will say "continue".

## Current `src/scene/outside.js`
```js
// Night world outside Whiskey 7: Channel sea, broken moonlit clouds, and 8-ship C-47 formation.
// Written by Neon (NEON-002). Split into four files by Claude to keep each under 15 KB:
// outside.js (sea + entry), outside-clouds.js, outside-formation.js, outside-shared.js.
// Budget: 4 draw calls, ~5.9k triangles, 2 procedural 256x256 textures, zero per-frame allocations.
import { SPEED, SEA_Y, MOON_RAW, buildSeaTexture, buildCloudTexture } from './outside-shared.js';
import { buildClouds } from './outside-clouds.js';
import { buildFormation } from './outside-formation.js';

// 1. Sea: lower hemisphere (r=375 < sky r=400) with analytic ray-plane intersection at y=-150.
function buildSea(THREE, moonDir, seaTex) {
  const geo = new THREE.SphereGeometry(
    375, 48, 16, 0, Math.PI * 2, Math.PI * 0.485, Math.PI * 0.515
  );
  const uniforms = {
    uSeaTex: { value: seaTex },
    uMoonDir: { value: moonDir },
    uScroll1: { value: new THREE.Vector2() },
    uScroll2: { value: new THREE.Vector2() },
    uScroll3: { value: new THREE.Vector2() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uSeaTex;
      uniform vec3 uMoonDir;
      uniform vec2 uScroll1;
      uniform vec2 uScroll2;
      uniform vec2 uScroll3;
      varying vec3 vWorldPos;

      void main() {
        vec3 rd = normalize(vWorldPos - cameraPosition);
        if (rd.y >= -0.0015) discard;

        float alt = max(10.0, cameraPosition.y - ${SEA_Y.toFixed(1)});
        float tHit = alt / (-rd.y);
        vec2 p = cameraPosition.xz + rd.xz * tHit;

        vec2 uv1 = p / 68.0 - uScroll1;
        vec2 uv2 = vec2(0.848 * p.x - 0.530 * p.y, 0.530 * p.x + 0.848 * p.y) / 21.0 - uScroll2;
        vec2 uv3 = p / 310.0 - uScroll3;

        vec4 s1 = texture2D(uSeaTex, uv1);
        vec4 s2 = texture2D(uSeaTex, uv2);
        vec4 s3 = texture2D(uSeaTex, uv3);

        vec2 g1 = (s1.rg - 0.5) * 2.0;
        vec2 g2 = (s2.rg - 0.5) * 2.0;
        vec2 g2w = vec2(0.848 * g2.x + 0.530 * g2.y, -0.530 * g2.x + 0.848 * g2.y);
        float nearChop = 1.0 / (1.0 + tHit * 0.0016);
        vec2 slope = g1 * 0.14 + g2w * (0.24 * nearChop + 0.08);
        vec3 N = normalize(vec3(slope.x, 1.0, slope.y));

        vec3 V = -rd;
        vec3 H = normalize(uMoonDir + V);
        float ndh = max(dot(N, H), 0.0);
        float ndl = max(dot(N, uMoonDir), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 4.5);
        float azim = pow(max(dot(normalize(rd.xz), normalize(uMoonDir.xz)), 0.0), 6.0);
        float cloudShadow = mix(0.42, 1.0, smoothstep(0.24, 0.76, s3.b));

        float specSharp = pow(ndh, 190.0) * 1.45;
        float specBroad = pow(ndh, 24.0) * 0.24;

        vec3 waterBase = vec3(0.0025, 0.0055, 0.0115)
          + vec3(0.007, 0.013, 0.022) * ndl * (0.55 + 0.45 * s1.b);
        vec3 skyRefl = mix(vec3(0.015, 0.026, 0.046), vec3(0.046, 0.066, 0.096), azim * 0.75);
        vec3 col = mix(waterBase, skyRefl, fres * 0.72);
        col += vec3(0.78, 0.86, 0.98) * (specSharp + specBroad) * (0.35 + 0.65 * fres) * cloudShadow;

        float distHaze = 1.0 - exp(-tHit * 0.00048);
        vec3 hazeCol = mix(vec3(0.018, 0.029, 0.048), vec3(0.048, 0.066, 0.092), azim * 0.65);
        col = mix(col, hazeCol, distHaze * 0.65);

        float alpha = smoothstep(0.0015, 0.085, -rd.y);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -20;

  let dist = 0;
  return {
    mesh,
    update(dt, t) {
      dist += SPEED * dt;
      const wDrift = t * 2.2;
      uniforms.uScroll1.value.set((wDrift / 68) % 1, (dist / 68) % 1);
      uniforms.uScroll2.value.set(
        ((-0.53 * dist - wDrift * 0.6) / 21) % 1,
        ((0.848 * dist + wDrift * 0.4) / 21) % 1
      );
      uniforms.uScroll3.value.set((wDrift * 0.3 / 310) % 1, (dist / 310) % 1);
    },
  };
}

export function create(ctx) {
  const { THREE, scene } = ctx;
  const moonDir = new THREE.Vector3(MOON_RAW[0], MOON_RAW[1], MOON_RAW[2]).normalize();

  const seaTex = buildSeaTexture(THREE);
  const cloudTex = buildCloudTexture(THREE);

  const sea = buildSea(THREE, moonDir, seaTex);
  const clouds = buildClouds(THREE, moonDir, cloudTex);
  const formation = buildFormation(THREE, moonDir);

  scene.add(sea.mesh, clouds.mesh, formation.hullMesh, formation.lightMesh);

  return {
    update(dt, t) {
      const step = Math.min(Math.max(dt || 0, 0), 0.1);
      sea.update(step, t);
      clouds.update(step);
      formation.update(step, t);
    },
  };
}
```

## Current `src/scene/outside-shared.js`
```js
// Shared helpers for the outside world (NEON-002): random numbers, constants, the two textures.
export const SPEED = 65; // m/s toward -Z (world slides toward +Z)
export const SEA_Y = -150;
export const MOON_RAW = [-300, 130, -90];   // ~22° elevation (GROK-002); Claude

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 256x256 seamless periodic ocean wave texture: R=dH/du, G=dH/dv, B=height, A=chop.
export function buildSeaTexture(THREE) {
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  const rand = makeRng(19440606);
  const waves = [];
  for (let i = 0; i < 16; i++) {
    const tier = i < 5 ? 1 : i < 11 ? 2 : 3;
    const maxK = tier === 1 ? 3 : tier === 2 ? 7 : 15;
    let kx = Math.round((rand() * 2 - 1) * maxK);
    let kz = Math.round((rand() * 2 - 1) * maxK);
    if (kx === 0 && kz === 0) kx = 1;
    const kLen = Math.hypot(kx, kz);
    const amp = (tier === 1 ? 0.22 : tier === 2 ? 0.12 : 0.05) / Math.pow(kLen, 0.85);
    waves.push({ kx, kz, amp, ph: rand() * Math.PI * 2 });
  }
  const tau = Math.PI * 2;
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      let h = 0, dx = 0, dz = 0, chop = 0;
      for (let i = 0; i < waves.length; i++) {
        const w = waves[i];
        const a = tau * (w.kx * u + w.kz * v) + w.ph;
        const s = Math.sin(a);
        const c = Math.cos(a);
        h += s * w.amp;
        dx += c * w.amp * w.kx;
        dz += c * w.amp * w.kz;
        if (i >= 10) chop += s * w.amp;
      }
      const idx = (y * N + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 68)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dz * 68)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(128 + h * 195)));
      data[idx + 3] = Math.max(0, Math.min(255, Math.round(128 + chop * 360)));
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 256x256 wispy stratocumulus bank texture: R=density, G=thickness, BA=billow gradients.
export function buildCloudTexture(THREE) {
  const N = 256;
  const rand = makeRng(60644);
  const grid = new Float32Array(32 * 32);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();

  const vNoise = (x, y, period) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % period) + period) % period;
    const y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const a = grid[(y0 & 31) * 32 + (x0 & 31)];
    const b = grid[(y0 & 31) * 32 + (x1 & 31)];
    const c = grid[(y1 & 31) * 32 + (x0 & 31)];
    const d = grid[(y1 & 31) * 32 + (x1 & 31)];
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  };

  const fbm = (u, v) =>
    vNoise(u * 4, v * 4, 4) * 0.52 +
    vNoise(u * 8 + 3.1, v * 8 + 1.7, 8) * 0.27 +
    vNoise(u * 16 + 7.4, v * 16 + 5.2, 16) * 0.14 +
    vNoise(u * 32 + 11.3, v * 32 + 9.8, 32) * 0.07;

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  const dens = new Float32Array(N * N);
  const thick = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const v = y / (N - 1);
    const dy = (v - 0.5) * 2.0;
    for (let x = 0; x < N; x++) {
      const u = x / (N - 1);
      const dx = (u - 0.5) * 2.0;
      const w1 = fbm(u, v);
      const w2 = fbm(u + (w1 - 0.5) * 0.18, v + (w1 - 0.5) * 0.14);
      const r = Math.hypot(dx, dy * 1.08);
      const edge = smoothstep(0.98, 0.72, Math.max(Math.abs(dx), Math.abs(dy)));
      const shape = smoothstep(0.96, 0.22, r + (w1 - 0.5) * 0.56);
      const d = edge * shape * smoothstep(0.24, 0.78, w2 * 0.78 + shape * 0.36);
      const i = y * N + x;
      dens[i] = d;
      thick[i] = d * (0.45 + 0.55 * w2);
    }
  }

  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    const ym = Math.max(0, y - 3);
    const yp = Math.min(N - 1, y + 3);
    for (let x = 0; x < N; x++) {
      const xm = Math.max(0, x - 3);
      const xp = Math.min(N - 1, x + 3);
      const i = y * N + x;
      const gx = (thick[y * N + xp] - thick[y * N + xm]) * 2.6;
      const gy = (thick[yp * N + x] - thick[ym * N + x]) * 2.6;
      const idx = i * 4;
      data[idx] = Math.min(255, Math.round(dens[i] * 255));
      data[idx + 1] = Math.min(255, Math.round(thick[i] * 255));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(128 + gx * 127)));
      data[idx + 3] = Math.max(0, Math.min(255, Math.round(128 + gy * 127)));
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}


```

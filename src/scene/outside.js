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
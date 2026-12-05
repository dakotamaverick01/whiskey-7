// Night world outside Whiskey 7: Channel sea, broken moonlit clouds, and 8-ship C-47 formation.
// Written by Neon (NEON-002 / NEON-006). Split into four files to keep each under 15 KB:
// outside.js (sea + entry), outside-clouds.js, outside-formation.js, outside-shared.js.
// Budget: 4 draw calls, ~5.9k triangles, 1x512 sea + 1x256 cloud textures, 5 sea taps/px, zero per-frame allocs.
import { SPEED, SEA_Y, MOON_RAW, buildSeaTexture } from './outside-shared.js';
import { buildClouds } from './outside-clouds.js';
import { buildFormation } from './outside-formation.js';
import { buildWing } from './outside-wing.js';

// Non-integer scale ratios & distinct rotations prevent visible tiling across all distances.
const S1 = 137.0, C1 =  0.8988, N1 =  0.4384; //  26 deg: long Channel swell
const S2 =  53.0, C2 =  0.7986, N2 = -0.6018; // -37 deg: cross-swell / medium waves
const S3 =  19.3, C3 =  0.2756, N3 =  0.9613; //  74 deg: wind chop riding the swell
const S4 =   7.1, C4 = -0.4695, N4 = -0.8829; // -118 deg: fine facets for moon sparkles
const S5 = 610.0, C5 =  0.6157, N5 =  0.7880; //  52 deg: macro roughness & darkness patches

const wrap1 = (x) => ((x % 1) + 1) % 1;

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
    uScroll4: { value: new THREE.Vector2() },
    uScroll5: { value: new THREE.Vector2() },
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
      uniform vec2 uScroll4;
      uniform vec2 uScroll5;
      varying vec3 vWorldPos;

      vec2 rotUV(vec2 p, float c, float s, float invScale, vec2 scroll) {
        return vec2(c * p.x - s * p.y, s * p.x + c * p.y) * invScale - scroll;
      }

      vec2 rotGrad(vec2 rg, float c, float s) {
        vec2 g = (rg - 0.5) * 2.0;
        return vec2(c * g.x + s * g.y, -s * g.x + c * g.y);
      }

      void main() {
        vec3 rd = normalize(vWorldPos - cameraPosition);
        if (rd.y >= -0.0015) discard;

        float alt = max(10.0, cameraPosition.y - ${SEA_Y.toFixed(1)});
        float tHit = alt / (-rd.y);
        vec2 p = cameraPosition.xz + rd.xz * tHit;

        // 5 texture lookups total: 4 wave bands + 1 macro sea-state layer.
        vec4 s1 = texture2D(uSeaTex, rotUV(p, ${C1}, ${N1}, ${(1 / S1).toFixed(6)}, uScroll1));
        vec4 s2 = texture2D(uSeaTex, rotUV(p, ${C2}, ${N2}, ${(1 / S2).toFixed(6)}, uScroll2));
        vec4 s3 = texture2D(uSeaTex, rotUV(p, ${C3}, ${N3}, ${(1 / S3).toFixed(6)}, uScroll3));
        vec4 s4 = texture2D(uSeaTex, rotUV(p, ${C4}, ${N4}, ${(1 / S4).toFixed(6)}, uScroll4));
        vec4 s5 = texture2D(uSeaTex, rotUV(p, ${C5}, ${N5}, ${(1 / S5).toFixed(6)}, uScroll5));

        // Multi-scale uncorrelated macro variation (patches of rougher/calmer & darker/lighter sea).
        float macroRough = s5.a * 0.62 + s1.a * 0.28 + s2.a * 0.10;
        float roughPatch = mix(0.55, 1.38, smoothstep(0.20, 0.80, macroRough));
        float macroShade = s5.b * 0.52 + s5.a * 0.30 + s1.a * 0.18;
        float cloudShadow = mix(0.38, 1.0, smoothstep(0.24, 0.78, macroShade));

        // Distance & grazing-angle attenuation to keep the horizon smooth and moire-free.
        float grazing = smoothstep(0.002, 0.22, -rd.y);
        float f1 = exp(-tHit * 0.00012);
        float f2 = exp(-tHit * 0.00034);
        float f3 = exp(-tHit * 0.00095) * (0.12 + 0.88 * grazing);
        float f4 = exp(-tHit * 0.00240) * grazing;

        vec2 g1 = rotGrad(s1.rg, ${C1}, ${N1});
        vec2 g2 = rotGrad(s2.rg, ${C2}, ${N2});
        vec2 g3 = rotGrad(s3.rg, ${C3}, ${N3});
        vec2 g4 = rotGrad(s4.rg, ${C4}, ${N4});

        vec2 slope =
            g1 * (0.145 * f1)
          + g2 * (0.145 * f2 * mix(0.75, 1.20, roughPatch))
          + g3 * (0.185 * f3 * roughPatch)
          + g4 * (0.135 * f4 * roughPatch);
        vec3 N = normalize(vec3(slope.x, 1.0, slope.y));

        // Crisper micro-facet normal for broken-up moon sparkles.
        vec2 sSlope = slope + (g3 * 0.095 * f3 + g4 * 0.145 * f4) * roughPatch;
        vec3 Ns = normalize(vec3(sSlope.x, 1.0, sSlope.y));

        vec3 V = -rd;
        vec3 H = normalize(uMoonDir + V);
        float ndh = max(dot(N, H), 0.0);
        float ndhs = max(dot(Ns, H), 0.0);
        float ndl = max(dot(N, uMoonDir), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 4.5);
        float azim = pow(max(dot(normalize(rd.xz), normalize(uMoonDir.xz)), 0.0), 6.0);

        // Dark Channel base with subtle swell shading & macro darkness variation.
        float swellLift = 0.50 + 0.35 * s1.b + 0.15 * s2.b;
        float patchTone = mix(0.72, 1.22, s5.a);
        vec3 waterBase = (vec3(0.0024, 0.0054, 0.0112)
          + vec3(0.0068, 0.0128, 0.0218) * ndl * swellLift) * patchTone;

        vec3 skyRefl = mix(vec3(0.014, 0.025, 0.045), vec3(0.046, 0.066, 0.096), azim * 0.75);
        skyRefl *= mix(1.08, 0.90, smoothstep(0.30, 0.75, macroRough));
        vec3 col = mix(waterBase, skyRefl, fres * 0.72);

        // Glitter path: sharp facet sparkles near the aircraft, softening cleanly toward horizon.
        float distSoft = 1.0 - exp(-tHit * 0.00055);
        float sharpExp = mix(380.0, 72.0, distSoft);
        float midExp = mix(95.0, 26.0, distSoft);
        float facetBreak = 0.55 + 0.90 * smoothstep(0.46, 0.84, s3.b * 0.55 + s4.b * 0.45);
        float specPin = pow(ndhs, sharpExp) * mix(2.75, 0.32, distSoft) * facetBreak;
        float specMid = pow(ndh, midExp) * mix(0.52, 0.15, distSoft);
        float specSheen = pow(ndh, 24.0) * 0.072;
        col += vec3(0.80, 0.88, 1.0) * (specPin + specMid + specSheen)
          * (0.32 + 0.68 * fres) * cloudShadow;

        // Very sparse, very dim moonlit whitecaps where swell + chop crests converge in wind patches.
        float crest = s1.b * 0.38 + s2.b * 0.34 + s3.b * 0.28;
        float foam = smoothstep(0.71, 0.87, crest + (roughPatch - 1.0) * 0.14);
        foam *= smoothstep(0.42, 0.78, s4.b * 0.65 + s3.a * 0.35) * f3;
        vec3 foamCol = vec3(0.062, 0.082, 0.112)
          * (0.45 + 0.55 * cloudShadow) * (0.55 + 0.45 * azim);
        col = mix(col, max(col, foamCol), foam * 0.46);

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
      uniforms.uScroll1.value.set(wrap1((-N1 * dist) / S1), wrap1((C1 * dist + t * 5.2) / S1));
      uniforms.uScroll2.value.set(wrap1((-N2 * dist) / S2), wrap1((C2 * dist + t * 3.1) / S2));
      uniforms.uScroll3.value.set(wrap1((-N3 * dist) / S3), wrap1((C3 * dist + t * 1.8) / S3));
      uniforms.uScroll4.value.set(wrap1((-N4 * dist) / S4), wrap1((C4 * dist + t * 0.85) / S4));
      const wx = N1 * t * 1.9;
      const wz = dist + C1 * t * 1.9;
      uniforms.uScroll5.value.set(
        wrap1((C5 * wx - N5 * wz) / S5),
        wrap1((N5 * wx + C5 * wz) / S5)
      );
    },
  };
}

export function create(ctx) {
  const { THREE, scene } = ctx;
  const moonDir = new THREE.Vector3(MOON_RAW[0], MOON_RAW[1], MOON_RAW[2]).normalize();

  const seaTex = buildSeaTexture(THREE);

  const sea = buildSea(THREE, moonDir, seaTex);
  const clouds = buildClouds(THREE, moonDir);
  const formation = buildFormation(THREE, moonDir);
  const wing = buildWing(ctx);

  scene.add(sea.mesh, clouds.mesh, formation.hullMesh, formation.lightMesh);
  if (ctx.plane) ctx.plane.add(wing.group);

  clouds.update(0, 0, ctx);
  formation.setFade(1 - clouds.bank, clouds.spread);

  return {
    update(dt, t) {
      const step = Math.min(Math.max(dt || 0, 0), 0.1);
      sea.update(step, t);
      clouds.update(step, t, ctx);
      formation.setFade(1 - clouds.bank, clouds.spread);
      formation.update(step, t);
      wing.update(step, t);
    },
  };
}
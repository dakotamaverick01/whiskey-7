// Broken moonlit cloud banks drifting past (NEON-002).
import { makeRng, SPEED } from './outside-shared.js';

// 2. Broken moonlit cloud banks: 1 InstancedBufferGeometry draw call, wrapping along +Z.
export function buildClouds(THREE, moonDir, cloudTex) {
  const rand = makeRng(440605);
  const banks = [];

  const addBank = (bx, by, flat, wMin, wMax, hMin, hMax, opBase, altTint) => {
    const maxZ = Math.sqrt(Math.max(70 * 70, 342 * 342 - bx * bx - by * by));
    const bz = (rand() * 2 - 1) * maxZ;
    const speed = SPEED * (0.94 + rand() * 0.1);
    const wisps = [];
    for (let j = 0; j < 4; j++) {
      wisps.push({
        ox: (rand() - 0.5) * wMax * 0.55,
        oy: (rand() - 0.5) * (flat > 0.5 ? 6 : hMax * 0.32),
        oz: (rand() - 0.5) * wMax * 0.6,
        w: wMin + rand() * (wMax - wMin),
        h: hMin + rand() * (hMax - hMin),
        flat,
        op: opBase * (0.68 + rand() * 0.45),
        sx: (rand() - 0.5) * 0.22,
        sy: (rand() - 0.5) * 0.22,
        flip: rand() < 0.5 ? -1 : 1,
        tint: altTint,
      });
    }
    banks.push({ bx, by, bz, maxZ, speed, wisps });
  };

  // Lower broken stratus deck (below aircraft, gaps reveal moonlit sea)
  for (let i = 0; i < 12; i++) {
    const bx = -245 + (i / 11) * 440 + (rand() - 0.5) * 32;
    const by = -112 + rand() * 60;
    addBank(bx, by, 1.0, 68, 122, 46, 84, 0.36, 0.25);
  }
  // Mid-level port & starboard banks (clear of |x| < 38 cabin corridor)
  for (let i = 0; i < 10; i++) {
    const port = i < 7;
    const bx = port ? -(48 + rand() * 215) : (58 + rand() * 185);
    const by = -22 + rand() * 52;
    addBank(bx, by, 0.0, 62, 118, 18, 34, 0.34, 0.72);
  }
  // High wispy moonlit veil on port side
  for (let i = 0; i < 4; i++) {
    const bx = -(65 + rand() * 175);
    const by = 48 + rand() * 44;
    addBank(bx, by, 0.4, 85, 135, 24, 42, 0.24, 1.0);
  }

  const count = banks.length * 4;
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.attributes.position = base.attributes.position;
  geo.attributes.uv = base.attributes.uv;
  geo.instanceCount = count;

  const centers = new Float32Array(count * 3);
  const scales = new Float32Array(count * 4);
  const seeds = new Float32Array(count * 4);
  let k = 0;
  for (let i = 0; i < banks.length; i++) {
    const b = banks[i];
    for (let j = 0; j < b.wisps.length; j++, k++) {
      const w = b.wisps[j];
      centers[k * 3] = b.bx + w.ox;
      centers[k * 3 + 1] = b.by + w.oy;
      centers[k * 3 + 2] = b.bz + w.oz;
      scales[k * 4] = w.w;
      scales[k * 4 + 1] = w.h;
      scales[k * 4 + 2] = w.flat;
      scales[k * 4 + 3] = w.op;
      seeds[k * 4] = w.sx;
      seeds[k * 4 + 1] = w.sy;
      seeds[k * 4 + 2] = w.flip;
      seeds[k * 4 + 3] = w.tint;
    }
  }
  const centerAttr = new THREE.InstancedBufferAttribute(centers, 3);
  centerAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aCenter', centerAttr);
  geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 4));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCloudTex: { value: cloudTex },
      uMoonDir: { value: moonDir },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `
      attribute vec3 aCenter;
      attribute vec4 aScale;
      attribute vec4 aSeed;
      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vWorldPos;
      varying vec3 vRight;
      varying vec3 vUp;
      varying vec3 vNorm;
      varying float vOp;

      void main() {
        vec3 toCloud = normalize(aCenter - cameraPosition);
        vec3 rawR = cross(vec3(0.0, 1.0, 0.0), toCloud);
        float rLen = length(rawR);
        vec3 bRight = rLen > 0.001 ? rawR / rLen : vec3(1.0, 0.0, 0.0);
        vec3 bUp = normalize(cross(toCloud, bRight));
        vec3 bNorm = -toCloud;

        float flatAmt = aScale.z;
        vec3 right = normalize(mix(bRight, vec3(1.0, 0.0, 0.0), flatAmt));
        vec3 up = normalize(mix(bUp, vec3(0.0, 0.0, -1.0), flatAmt));
        vec3 norm = normalize(mix(bNorm, vec3(0.0, 1.0, 0.0), flatAmt));

        vec3 wp = aCenter + right * (position.x * aScale.x) + up * (position.y * aScale.y);
        vWorldPos = wp;
        vUv = uv;
        vSeed = aSeed;
        vRight = right;
        vUp = up;
        vNorm = norm;
        vOp = aScale.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uCloudTex;
      uniform vec3 uMoonDir;
      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vWorldPos;
      varying vec3 vRight;
      varying vec3 vUp;
      varying vec3 vNorm;
      varying float vOp;

      void main() {
        vec2 uv1 = vec2(vSeed.z < 0.0 ? 1.0 - vUv.x : vUv.x, vUv.y);
        vec4 c1 = texture2D(uCloudTex, uv1);
        vec2 uv2 = clamp((uv1 - 0.5) * 0.85 + 0.5 + vSeed.xy, 0.02, 0.98);
        vec4 c2 = texture2D(uCloudTex, uv2);

        float dens = c1.r * mix(0.68, 1.25, c2.g);
        if (dens < 0.01) discard;

        vec2 g = (c1.ba - 0.5) * 2.0;
        vec3 N = normalize(
          vRight * (-g.x * 0.9 * vSeed.z) +
          vUp * (-g.y * 0.9) +
          vNorm * 0.55 +
          vec3(0.0, 0.45, 0.0)
        );

        float ndl = smoothstep(0.18, 0.92, dot(N, uMoonDir) * 0.5 + 0.5);
        float vdm = max(dot(normalize(vWorldPos - cameraPosition), uMoonDir), 0.0);
        float silver = pow(vdm, 3.5) * (1.0 - c1.g * 0.72) * smoothstep(0.02, 0.35, dens);

        vec3 darkCol = vec3(0.007, 0.012, 0.024);
        vec3 litCol = mix(vec3(0.048, 0.068, 0.102), vec3(0.088, 0.118, 0.162), vSeed.w);
        vec3 col = mix(darkCol, litCol, ndl) + vec3(0.17, 0.22, 0.29) * silver;

        float rWorld = length(vWorldPos);
        float camDist = length(vWorldPos - cameraPosition);
        float farFade = smoothstep(358.0, 225.0, rWorld);
        float nearFade = smoothstep(20.0, 48.0, camDist);
        float haze = smoothstep(130.0, 340.0, rWorld);
        col = mix(col, vec3(0.028, 0.042, 0.068), haze * 0.55);

        float alpha = clamp(dens * vOp * farFade * nearFade, 0.0, 0.9);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return {
    mesh,
    update(dt) {
      let idx = 0;
      for (let i = 0; i < banks.length; i++) {
        const b = banks[i];
        b.bz += b.speed * dt;
        if (b.bz > b.maxZ) b.bz -= b.maxZ * 2;
        for (let j = 0; j < b.wisps.length; j++, idx++) {
          centers[idx * 3 + 2] = b.bz + b.wisps[j].oz;
        }
      }
      centerAttr.needsUpdate = true;
    },
  };
}


// Layered moonlit cloud banks & formation-altitude mist veil (NEON-017).
// 2 draw calls total: volumetric banks (renderOrder -10) + thin formation mist (renderOrder -4).
import { makeRng, SPEED } from './outside-shared.js';

const CLOUD_VS = `
  attribute vec3 aCenter;
  attribute vec4 aScale; // x=w, y=h, z=flatAmt, w=opacity
  attribute vec4 aSeed;  // x=tileX(0|0.5), y=tileY(0|0.5), z=flip(-1|1), w=rot
  attribute vec4 aStyle; // x=bankHeight(0..1), y=altTint(0..1), z=detailOffX, w=detailOffY
  varying vec2 vUv;
  varying vec4 vSeed;
  varying vec4 vStyle;
  varying vec3 vWorldPos;
  varying vec3 vRight;
  varying vec3 vUp;
  varying vec3 vNorm;
  varying float vOp;
  varying float vFlat;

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

    float ca = cos(aSeed.w);
    float sa = sin(aSeed.w);
    vec2 rPos = vec2(position.x * ca - position.y * sa, position.x * sa + position.y * ca);

    vec3 wp = aCenter + right * (rPos.x * aScale.x) + up * (rPos.y * aScale.y);
    vWorldPos = wp;
    vUv = uv;
    vSeed = aSeed;
    vStyle = aStyle;
    vRight = right;
    vUp = up;
    vNorm = norm;
    vOp = aScale.w;
    vFlat = flatAmt;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;

const CLOUD_FS = `
  uniform sampler2D uCloudTex;
  uniform vec3 uMoonDir;
  uniform float uDensityBoost;
  uniform float uIsMist;
  varying vec2 vUv;
  varying vec4 vSeed;
  varying vec4 vStyle;
  varying vec3 vWorldPos;
  varying vec3 vRight;
  varying vec3 vUp;
  varying vec3 vNorm;
  varying float vOp;
  varying float vFlat;

  void main() {
    vec2 localUv = vec2(vSeed.z < 0.0 ? 1.0 - vUv.x : vUv.x, vUv.y);
    // Sample assigned 2x2 atlas tile (clamped inside tile border to prevent bleed)
    vec2 tileBase = vSeed.xy;
    vec2 uv1 = tileBase + clamp(localUv, 0.02, 0.98) * 0.5;
    vec4 c1 = texture2D(uCloudTex, uv1);

    // Secondary detail tap from shifted tile coordinates breaks up any sprite uniformity
    vec2 detTile = vec2(0.5 - tileBase.x, tileBase.y);
    vec2 detUv = clamp((localUv - 0.5) * 0.82 + 0.5 + vStyle.zw, 0.04, 0.96);
    vec4 c2 = texture2D(uCloudTex, detTile + detUv * 0.5);

    float dens = c1.r * mix(0.74, 1.24, c2.g);
    if (dens < 0.008) discard;

    float thick = clamp(c1.g * 0.72 + c2.g * 0.28, 0.0, 1.0);
    vec2 g = (c1.ba - 0.5) * 2.0;
    vec2 pOff = (localUv - 0.5) * 2.0;

    // 3D lumpy volume normal: spherical puff dome + baked billow gradient + bank vertical bias
    vec3 N = normalize(
      vRight * ((-g.x * 1.15 + pOff.x * 0.45) * vSeed.z) +
      vUp    * (-g.y * 1.15 + pOff.y * 0.55) +
      vNorm  * 0.52 +
      vec3(0.0, mix(-0.35, 0.65, vStyle.x), 0.0)
    );

    vec3 viewDir = normalize(vWorldPos - cameraPosition);
    float moonDot = dot(N, uMoonDir);
    float ndl = smoothstep(0.12, 0.92, moonDot * 0.5 + 0.5);

    // Self-shadowing: darker heavy bellies on lower puffs, brighter crowns facing the moon
    float verticalShade = mix(0.18, 1.0, smoothstep(-0.55, 0.72, pOff.y * 0.62 + vStyle.x * 0.82));
    float directLight = ndl * mix(0.32, 1.0, verticalShade) * (1.0 - thick * 0.28);

    // Forward-scattering silver lining along moon-facing thin edges (Henyey-Greenstein style)
    float vdm = max(dot(viewDir, uMoonDir), 0.0);
    float hg = pow(vdm, 3.6) * 0.85 + pow(vdm, 11.0) * 0.65;
    float edgeMask = (1.0 - thick * 0.78) * smoothstep(0.02, 0.36, dens);
    float moonRim = smoothstep(0.28, 0.96, moonDot * 0.5 + 0.5) * edgeMask;
    float silver = (hg * edgeMask * 1.25 + moonRim * 0.62) * (0.35 + 0.65 * vStyle.x);

    // Moonlit palette: deep indigo-charcoal bellies, cool silver-blue lit crests
    vec3 bellyCol = mix(vec3(0.003, 0.006, 0.014), vec3(0.015, 0.024, 0.040), uIsMist);
    vec3 litCol = mix(vec3(0.062, 0.084, 0.122), vec3(0.132, 0.168, 0.222), vStyle.y);
    vec3 col = mix(bellyCol, litCol, directLight);
    col += vec3(0.28, 0.35, 0.46) * silver * mix(1.0, 0.85, uIsMist);

    // Distance & near-cabin fades (eliminates wrap pop and harsh cabin clipping)
    float rWorld = length(vWorldPos);
    float camDist = length(vWorldPos - cameraPosition);
    float farFade = smoothstep(352.0, 215.0, rWorld);
    float nearFade = uIsMist > 0.5
      ? smoothstep(9.0, 24.0, camDist)
      : smoothstep(22.0, 52.0, camDist);

    // Prevent grazing edge-on flicker on any tilted puffs
    float grazing = mix(1.0, smoothstep(0.08, 0.30, abs(dot(vNorm, viewDir))), vFlat);

    float haze = smoothstep(135.0, 345.0, rWorld);
    col = mix(col, vec3(0.024, 0.038, 0.062), haze * 0.48);

    float boost = mix(1.0, uDensityBoost, uIsMist);
    float alpha = clamp(dens * vOp * boost * farFade * nearFade * grazing, 0.0, 0.86);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function makeCloudLayer(THREE, puffs, uniforms, renderOrder) {
  const count = puffs.length;
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.attributes.position = base.attributes.position;
  geo.attributes.uv = base.attributes.uv;
  geo.instanceCount = count;

  const centers = new Float32Array(count * 3);
  const scales = new Float32Array(count * 4);
  const seeds = new Float32Array(count * 4);
  const styles = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const p = puffs[i];
    centers[i * 3] = p.x;
    centers[i * 3 + 1] = p.y;
    centers[i * 3 + 2] = p.z;
    scales[i * 4] = p.w;
    scales[i * 4 + 1] = p.h;
    scales[i * 4 + 2] = p.flat;
    scales[i * 4 + 3] = p.op;
    seeds[i * 4] = (p.tile & 1) * 0.5;
    seeds[i * 4 + 1] = (p.tile >> 1) * 0.5;
    seeds[i * 4 + 2] = p.flip;
    seeds[i * 4 + 3] = p.rot;
    styles[i * 4] = p.bh;
    styles[i * 4 + 1] = p.tint;
    styles[i * 4 + 2] = p.dx;
    styles[i * 4 + 3] = p.dy;
  }

  const centerAttr = new THREE.InstancedBufferAttribute(centers, 3);
  centerAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aCenter', centerAttr);
  geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 4));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(styles, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: CLOUD_VS,
    fragmentShader: CLOUD_FS,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  return { mesh, centers, centerAttr };
}

export function buildClouds(THREE, moonDir, cloudTex) {
  const rand = makeRng(440605);
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const isStory = params?.has('story') ?? false;
  const startT = isStory ? (Number(params.get('t')) || 0) : 0;

  const banks = [];
  const bankPuffs = [];

  // Each volumetric bank is 5 layered overlapping puffs: dark base, 2 mid-body billows, 2 lit crowns.
  const addBank = (bx, by, flat, wMin, wMax, hMin, hMax, opBase, altTint) => {
    const maxZ = Math.sqrt(Math.max(85 * 85, 338 * 338 - bx * bx - by * by));
    const bz0 = (rand() * 2 - 1) * maxZ;
    const speed = SPEED * (0.93 + rand() * 0.12);
    // Advance initial z by story startT so different story moments see distinct cloud banks
    const span = maxZ * 2;
    const bz = ((((bz0 + speed * startT) + maxZ) % span) + span) % span - maxZ;

    const layers = [
      { ox:  0.00, oy: -0.24, oz:  0.00, ws: 1.08, hs: 0.78, bh: 0.08, tile: 1, op: 1.00 },
      { ox: -0.32, oy: -0.02, oz: -0.22, ws: 0.88, hs: 0.90, bh: 0.45, tile: 0, op: 0.92 },
      { ox:  0.32, oy:  0.02, oz:  0.22, ws: 0.90, hs: 0.88, bh: 0.52, tile: 2, op: 0.92 },
      { ox: -0.14, oy:  0.26, oz:  0.14, ws: 0.78, hs: 0.84, bh: 0.88, tile: 0, op: 0.86 },
      { ox:  0.20, oy:  0.24, oz: -0.16, ws: 0.74, hs: 0.80, bh: 0.96, tile: 2, op: 0.82 },
    ];
    const bankW = wMin + rand() * (wMax - wMin);
    const bankH = hMin + rand() * (hMax - hMin);
    const startIdx = bankPuffs.length;
    const ozs = [];

    for (let j = 0; j < layers.length; j++) {
      const L = layers[j];
      const ox = (L.ox + (rand() - 0.5) * 0.18) * bankW * 0.60;
      const oy = (L.oy + (rand() - 0.5) * 0.12) * bankH * 0.65;
      const oz = (L.oz + (rand() - 0.5) * 0.20) * bankW * 0.60;
      ozs.push(oz);
      bankPuffs.push({
        x: bx + ox,
        y: by + oy,
        z: bz + oz,
        w: bankW * L.ws * (0.9 + rand() * 0.2),
        h: bankH * L.hs * (0.9 + rand() * 0.2),
        flat,
        op: opBase * L.op * (0.85 + rand() * 0.3),
        tile: (L.tile + (rand() < 0.35 ? 1 : 0)) & 3,
        flip: rand() < 0.5 ? -1 : 1,
        rot: (rand() - 0.5) * 0.20,
        bh: L.bh,
        tint: altTint,
        dx: (rand() - 0.5) * 0.18,
        dy: (rand() - 0.5) * 0.18,
      });
    }
    banks.push({ bz, maxZ, speed, startIdx, ozs });
  };

  // Lower broken stratus deck (volumetric billowing banks below aircraft, gaps show moonlit sea)
  for (let i = 0; i < 10; i++) {
    const bx = -225 + (i / 9) * 425 + (rand() - 0.5) * 30;
    const by = -90 + rand() * 44;
    addBank(bx, by, 0.0, 96, 148, 38, 62, 0.48, 0.42);
  }
  // Mid-level port & starboard cumulus banks framing the formation
  for (let i = 0; i < 9; i++) {
    const port = i < 6;
    const bx = port ? -(52 + rand() * 185) : (58 + rand() * 165);
    const by = -18 + rand() * 44;
    addBank(bx, by, 0.0, 78, 132, 32, 54, 0.46, 0.80);
  }
  // High moonlit stratocumulus veil on port side toward the moon
  for (let i = 0; i < 3; i++) {
    const bx = -(65 + rand() * 145);
    const by = 48 + rand() * 34;
    addBank(bx, by, 0.12, 96, 146, 32, 52, 0.34, 1.0);
  }

  // Thin formation-altitude mist layer: planes drift in and out of these soft wisps
  const mistBanks = [];
  const mistPuffs = [];
  for (let i = 0; i < 24; i++) {
    const bx = i < 16 ? -(16 + rand() * 120) : (24 + rand() * 115);
    const by = -14 + rand() * 28;
    const maxZ = Math.sqrt(Math.max(85 * 85, 315 * 315 - bx * bx - by * by));
    const bz0 = (rand() * 2 - 1) * maxZ;
    const speed = SPEED * (0.96 + rand() * 0.08);
    const span = maxZ * 2;
    const bz = ((((bz0 + speed * startT) + maxZ) % span) + span) % span - maxZ;

    mistPuffs.push({
      x: bx,
      y: by,
      z: bz,
      w: 72 + rand() * 62,
      h: 26 + rand() * 22,
      flat: 0.0,
      op: 0.16 + rand() * 0.14,
      tile: rand() < 0.65 ? 3 : 2,
      flip: rand() < 0.5 ? -1 : 1,
      rot: (rand() - 0.5) * 0.24,
      bh: 0.60 + rand() * 0.35,
      tint: 0.86,
      dx: (rand() - 0.5) * 0.22,
      dy: (rand() - 0.5) * 0.22,
    });
    mistBanks.push({ bz, maxZ, speed });
  }

  const bankUniforms = {
    uCloudTex: { value: cloudTex },
    uMoonDir: { value: moonDir },
    uDensityBoost: { value: 1.0 },
    uIsMist: { value: 0.0 },
  };
  const mistUniforms = {
    uCloudTex: { value: cloudTex },
    uMoonDir: { value: moonDir },
    uDensityBoost: { value: 1.0 },
    uIsMist: { value: 1.0 },
  };

  const bankLayer = makeCloudLayer(THREE, bankPuffs, bankUniforms, -10);
  const mistLayer = makeCloudLayer(THREE, mistPuffs, mistUniforms, -4);

  const group = new THREE.Group();
  group.name = 'clouds';
  group.add(bankLayer.mesh, mistLayer.mesh);

  let elapsed = 0;
  const smooth = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  return {
    mesh: group,
    update(dt) {
      elapsed += dt;
      for (let i = 0; i < banks.length; i++) {
        const b = banks[i];
        b.bz += b.speed * dt;
        if (b.bz > b.maxZ) b.bz -= b.maxZ * 2;
        const baseIdx = b.startIdx;
        for (let j = 0; j < b.ozs.length; j++) {
          bankLayer.centers[(baseIdx + j) * 3 + 2] = b.bz + b.ozs[j];
        }
      }
      bankLayer.centerAttr.needsUpdate = true;

      for (let i = 0; i < mistBanks.length; i++) {
        const m = mistBanks[i];
        m.bz += m.speed * dt;
        if (m.bz > m.maxZ) m.bz -= m.maxZ * 2;
        mistLayer.centers[i * 3 + 2] = m.bz;
      }
      mistLayer.centerAttr.needsUpdate = true;

      // In story mode, thicken the formation mist smoothly during the 1:43-2:02 cloud bank
      if (isStory) {
        const storyT = startT + elapsed;
        const inBank = smooth(94, 103, storyT) * (1.0 - smooth(118, 127, storyT));
        mistUniforms.uDensityBoost.value = 1.0 + inBank * 1.45;
      }
    },
  };
}

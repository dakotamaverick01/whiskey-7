// Far broken moonlit cloud deck + 1:45-2:04 fog bank (NEON-028).
// Budget: 1 draw call at cruise (deck), 1 inside bank (fog shell), 0 over land/flak.
import { makeRng, SPEED } from './outside-shared.js';

const DECK_Y = -120.0; // below aircraft, above sea (-150) for true parallax
const BANK_IN_0 = 105.0, BANK_IN_1 = 108.0;   // 1:45, in over 3 s
const BANK_OUT_0 = 120.0, BANK_OUT_1 = 124.0; // out over 4 s, clear by t=125
const DECK_END_0 = 116.0, DECK_END_1 = 127.0; // thins out & ends before coast (~128 s)

const wrap1 = (x) => ((x % 1) + 1) % 1;
const smooth = (e0, e1, x) => {
  const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return u * u * (3 - 2 * u);
};

// 256x256 seamless periodic cloud-deck noise:
// R = macro broken sheet fBm, G = medium billow detail, B/A = cloud-top height gradients (dH/du, dH/dv).
function buildDeckTexture(THREE) {
  const N = 256;
  const mask = N - 1;
  const total = N * N;
  const rand = makeRng(440606);

  const makeGrid = (sz) => {
    const g = new Float32Array(sz * sz);
    for (let i = 0; i < g.length; i++) g[i] = rand();
    return g;
  };
  const sample = (g, sz, u, v) => {
    const x = u * sz, y = v * sz;
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % sz) + sz) % sz, y0 = ((yi % sz) + sz) % sz;
    const x1 = (x0 + 1) % sz, y1 = (y0 + 1) % sz;
    const a = g[y0 * sz + x0], b = g[y0 * sz + x1];
    const c = g[y1 * sz + x0], d = g[y1 * sz + x1];
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  };

  const g4 = makeGrid(4), g8 = makeGrid(8), g16 = makeGrid(16), g32 = makeGrid(32);
  const w4 = makeGrid(4), w8 = makeGrid(8);
  const d8 = makeGrid(8), d16 = makeGrid(16), d32 = makeGrid(32);

  const macro = new Float32Array(total);
  const detail = new Float32Array(total);
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const wx = (sample(w4, 4, u, v) - 0.5) * 0.14 + (sample(w8, 8, u + 0.31, v + 0.17) - 0.5) * 0.06;
      const wy = (sample(w4, 4, u + 0.53, v + 0.29) - 0.5) * 0.14 + (sample(w8, 8, u + 0.11, v + 0.67) - 0.5) * 0.06;
      const mu = u + wx, mv = v + wy;
      const i = y * N + x;
      macro[i] =
        sample(g4, 4, mu, mv) * 0.50 +
        sample(g8, 8, mu + 0.19, mv + 0.43) * 0.30 +
        sample(g16, 16, mu + 0.61, mv + 0.23) * 0.14 +
        sample(g32, 32, mu + 0.37, mv + 0.71) * 0.06;
      detail[i] =
        sample(d8, 8, u + wy * 0.5, v - wx * 0.5) * 0.48 +
        sample(d16, 16, u + 0.41, v + 0.13) * 0.34 +
        sample(d32, 32, u + 0.73, v + 0.59) * 0.18;
    }
  }

  const data = new Uint8Array(total * 4);
  for (let y = 0; y < N; y++) {
    const ym = ((y - 2) & mask) * N, yp = ((y + 2) & mask) * N;
    const row = y * N;
    for (let x = 0; x < N; x++) {
      const i = row + x;
      const hL = macro[row + ((x - 2) & mask)] * 0.65 + detail[row + ((x - 2) & mask)] * 0.35;
      const hR = macro[row + ((x + 2) & mask)] * 0.65 + detail[row + ((x + 2) & mask)] * 0.35;
      const hD = macro[ym + x] * 0.65 + detail[ym + x] * 0.35;
      const hU = macro[yp + x] * 0.65 + detail[yp + x] * 0.35;
      const gx = (hR - hL) * 4.2;
      const gy = (hU - hD) * 4.2;
      const o = i * 4;
      data[o] = Math.max(0, Math.min(255, Math.round(macro[i] * 255)));
      data[o + 1] = Math.max(0, Math.min(255, Math.round(detail[i] * 255)));
      data[o + 2] = Math.max(0, Math.min(255, Math.round(128 + gx * 127)));
      data[o + 3] = Math.max(0, Math.min(255, Math.round(128 + gy * 127)));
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

// Non-integer scales & rotations prevent visible tiling across the whole horizon.
const S1 = 920.0, C1 = 0.9272, N1 = 0.3746;  //  22 deg: macro broken sheet
const S2 = 310.0, C2 = 0.7771, N2 = -0.6293; // -39 deg: medium stratocumulus tops

const DECK_VS = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const DECK_FS = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uMoonDir;
  uniform vec2 uScroll1;
  uniform vec2 uScroll2;
  uniform float uCoverage;
  varying vec3 vWorldPos;

  vec2 rotUV(vec2 p, float c, float s, float invS, vec2 sc) {
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y) * invS - sc;
  }

  vec2 rotGrad(vec2 ba, float c, float s) {
    vec2 g = (ba - 0.5) * 2.0;
    return vec2(c * g.x + s * g.y, -s * g.x + c * g.y);
  }

  void main() {
    vec3 rd = normalize(vWorldPos - cameraPosition);
    if (rd.y >= -0.002) discard;

    float alt = max(20.0, cameraPosition.y - ${DECK_Y.toFixed(1)});
    float tHit = alt / (-rd.y);
    vec2 p = cameraPosition.xz + rd.xz * tHit;

    // 2 texture taps total: macro broken sheet + medium flat-topped billow detail.
    vec4 t1 = texture2D(uTex, rotUV(p, ${C1}, ${N1}, ${(1 / S1).toFixed(7)}, uScroll1));
    vec4 t2 = texture2D(uTex, rotUV(p, ${C2}, ${N2}, ${(1 / S2).toFixed(7)}, uScroll2));

    // Irregular broken deck: ~35-45% open gaps at uCoverage=1, thinning smoothly to 0 before coast.
    float field = t1.r * 0.70 + t2.g * 0.30;
    float edgeSoft = mix(0.045, 0.11, 1.0 - exp(-tHit * 0.00050));
    float thresh = mix(0.92, 0.48, uCoverage);
    float dens = smoothstep(thresh - edgeSoft, thresh + 0.11, field);
    if (dens < 0.004) discard;

    // Flat-topped stratocumulus normal (gently undulating tops, steeper near broken rims).
    float farAtten = exp(-tHit * 0.00040);
    vec2 g1 = rotGrad(t1.ba, ${C1}, ${N1});
    vec2 g2 = rotGrad(t2.ba, ${C2}, ${N2});
    vec2 slope = (g1 * 0.52 + g2 * 0.34) * farAtten;
    vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

    float ndl = max(dot(N, uMoonDir), 0.0);
    float azim = pow(max(dot(normalize(rd.xz), normalize(uMoonDir.xz)), 0.0), 2.5);

    // Cold, dark moonlit night deck: never warmer or brighter than the moonlit sea below.
    float topMask = smoothstep(0.18, 0.82, dens);
    vec3 baseCol = vec3(0.006, 0.010, 0.019);
    vec3 litTop = vec3(0.032, 0.045, 0.068);
    float moonCatch = smoothstep(0.16, 0.64, ndl) * (0.40 + 0.60 * topMask) * (0.58 + 0.42 * azim);
    vec3 col = mix(baseCol, litTop, moonCatch);
    // Faint cold rim along moon-facing broken edges.
    float rim = (1.0 - topMask) * smoothstep(0.05, 0.48, dens) * smoothstep(0.20, 0.70, ndl);
    col += vec3(0.018, 0.025, 0.038) * rim * (0.5 + 0.5 * azim);

    // Blend cleanly into the dark night horizon haze (strictly below bloom threshold).
    float distHaze = 1.0 - exp(-tHit * 0.00046);
    vec3 hazeCol = mix(vec3(0.012, 0.020, 0.034), vec3(0.028, 0.040, 0.060), azim * 0.55);
    col = mix(col, hazeCol, distHaze * 0.70);

    float horizonFade = smoothstep(0.002, 0.065, -rd.y);
    float alpha = clamp(dens * 0.97 * horizonFade * smoothstep(0.0, 0.25, uCoverage), 0.0, 0.97);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const BANK_VS = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BANK_FS = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uMoonDir;
  uniform float uBank;
  uniform float uTime;
  varying vec3 vWorldPos;

  void main() {
    vec3 rd = normalize(vWorldPos - cameraPosition);

    // Seam-free slow drifting density across windows and door (drifting aft along +Z).
    vec2 uv1 = rd.zy * vec2(0.55, 0.85) + vec2(-uTime * 0.075, uTime * 0.014);
    vec2 uv2 = vec2(rd.x + rd.z * 0.65, rd.y - rd.z * 0.30) * 0.78 + vec2(-uTime * 0.125, -uTime * 0.018);
    float w1 = texture2D(uTex, uv1).r;
    float w2 = texture2D(uTex, uv2).g;
    float drift = w1 * 0.58 + w2 * 0.42;

    // Flat milky night-grey mist, strictly below the 0.30/0.34 bloom threshold.
    vec3 mistCol = vec3(0.048, 0.058, 0.074) * mix(0.76, 1.24, drift);

    // Dim, smeared moon glow through the cloud bank.
    float mDot = max(dot(rd, uMoonDir), 0.0);
    float moonSmear = pow(mDot, 6.0) * 0.045 + pow(mDot, 22.0) * 0.038;
    mistCol += vec3(0.085, 0.100, 0.125) * moonSmear;

    float alpha = clamp(uBank * (0.97 + 0.025 * drift), 0.0, 0.995);
    gl_FragColor = vec4(mistCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function buildClouds(THREE, moonDir) {
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const isStory = params?.has('story') ?? false;
  const isBench = params?.has('bench') ?? false;
  let storyT = isStory ? (Number(params.get('t')) || 0) : 0;

  const tex = buildDeckTexture(THREE);

  // 1. Far broken cloud deck: lower hemisphere dome (r=360 < land 370 < sea 375 < sky 400).
  const deckGeo = new THREE.SphereGeometry(
    360, 24, 10, 0, Math.PI * 2, Math.PI * 0.49, Math.PI * 0.51
  );
  const deckU = {
    uTex: { value: tex },
    uMoonDir: { value: moonDir },
    uScroll1: { value: new THREE.Vector2() },
    uScroll2: { value: new THREE.Vector2() },
    uCoverage: { value: 1.0 },
  };
  const deckMat = new THREE.ShaderMaterial({
    uniforms: deckU,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: DECK_VS,
    fragmentShader: DECK_FS,
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.frustumCulled = false;
  deckMesh.renderOrder = -10;

  // 2. Fog bank shell (r=22 m): outside cabin & Whiskey 7's wings (<=14.6 m), inside formation (>=54 m).
  const bankGeo = new THREE.SphereGeometry(22, 20, 12);
  const bankU = {
    uTex: { value: tex },
    uMoonDir: { value: moonDir },
    uBank: { value: 0.0 },
    uTime: { value: 0.0 },
  };
  const bankMat = new THREE.ShaderMaterial({
    uniforms: bankU,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: BANK_VS,
    fragmentShader: BANK_FS,
  });
  const bankMesh = new THREE.Mesh(bankGeo, bankMat);
  bankMesh.frustumCulled = false;
  bankMesh.renderOrder = -2;
  bankMesh.visible = false;

  const group = new THREE.Group();
  group.name = 'clouds';
  group.add(deckMesh, bankMesh);

  const camPos = new THREE.Vector3();
  let dist = storyT * SPEED;

  const api = {
    mesh: group,
    bank: 0,
    spread: 0,
    update(dt, t, ctx) {
      if (isStory && ctx?.started && !isBench) storyT += dt;
      dist += SPEED * dt;

      // Deck scrolls aft (+Z) at airspeed.
      deckU.uScroll1.value.set(wrap1((-N1 * dist) / S1), wrap1((C1 * dist) / S1));
      deckU.uScroll2.value.set(wrap1((-N2 * dist) / S2), wrap1((C2 * dist) / S2));

      let bank = 0;
      let cov = 1;
      let spread = 0;
      if (isStory) {
        bank = smooth(BANK_IN_0, BANK_IN_1, storyT) * (1 - smooth(BANK_OUT_0, BANK_OUT_1, storyT));
        cov = 1 - smooth(DECK_END_0, DECK_END_1, storyT);
        spread = smooth(BANK_IN_1 + 2, BANK_OUT_0, storyT);
      }

      api.bank = bank;
      api.spread = spread;

      deckU.uCoverage.value = cov;
      deckMesh.visible = cov > 0.002 && bank < 0.995;

      bankU.uBank.value = bank;
      bankU.uTime.value = (isStory ? storyT : t) || 0;
      bankMesh.visible = bank > 0.002;
      if (bankMesh.visible && ctx?.camera) {
        ctx.camera.getWorldPosition(camPos);
        bankMesh.position.copy(camPos);
      }
    },
  };

  return api;
}

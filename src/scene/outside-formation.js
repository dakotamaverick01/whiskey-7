// The formation (NEON-002): eight low-poly C-47s with formation lights and exhaust glow.
import { makeRng } from './outside-shared.js';

function mergeGeos(THREE, list) {
  const parts = [];
  let totalVerts = 0;
  for (let i = 0; i < list.length; i++) {
    const g = list[i].index ? list[i].toNonIndexed() : list[i];
    if (!g.attributes.normal) g.computeVertexNormals();
    parts.push(g);
    totalVerts += g.attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  let off = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].attributes.position.array;
    const n = parts[i].attributes.normal.array;
    pos.set(p, off);
    norm.set(n, off);
    off += p.length;
    if (parts[i] !== list[i]) parts[i].dispose();
    list[i].dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  return out;
}

// Lofts closed M-point rings with outward normals; caps both ends.
function makeLoftedSlab(THREE, rings) {
  const m = rings[0].length;
  const k = rings.length;
  const verts = [];
  const pushTri = (a, b, c) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  for (let s = 0; s < k - 1; s++) {
    const r0 = rings[s];
    const r1 = rings[s + 1];
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      pushTri(r0[i], r0[j], r1[j]);
      pushTri(r0[i], r1[j], r1[i]);
    }
  }
  const cap = (ring, reverse) => {
    const c = [0, 0, 0];
    for (let i = 0; i < m; i++) {
      c[0] += ring[i][0] / m;
      c[1] += ring[i][1] / m;
      c[2] += ring[i][2] / m;
    }
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      if (reverse) pushTri(c, ring[j], ring[i]);
      else pushTri(c, ring[i], ring[j]);
    }
  };
  cap(rings[0], true);
  cap(rings[k - 1], false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

// Low-poly C-47 Skytrain silhouette (~500 tris), nose at -Z, wingspan 29 m.
function buildC47Geometry(THREE) {
  const parts = [];

  // Fuselage (Lathe rotated along +Z, slightly oval cross-section)
  const fPts = [
    [0.01, -9.4], [0.56, -8.9], [0.95, -7.8], [1.18, -6.2],
    [1.26, -4.4], [1.26, 1.5], [1.05, 4.8], [0.66, 7.6],
    [0.24, 9.8], [0.01, 10.2],
  ].map(([r, z]) => new THREE.Vector2(r, z));
  const fus = new THREE.LatheGeometry(fPts, 10);
  fus.rotateX(Math.PI / 2);
  fus.scale(0.95, 1.08, 1.0);
  parts.push(fus);

  // Stepped cockpit windshield brow
  const brow = new THREE.BoxGeometry(1.48, 0.52, 1.85);
  brow.translate(0, 0.92, -6.15);
  parts.push(brow);

  // Swept tapered wings with dihedral (CCW from +X for outward normals)
  const wingSec = (x, y, zLead, zTrail, th) => {
    const zMid = zLead + (zTrail - zLead) * 0.36;
    const zAft = zLead + (zTrail - zLead) * 0.72;
    const zFore = zLead + (zTrail - zLead) * 0.14;
    return [
      [x, y + th, zMid],
      [x, y + th * 0.42, zAft],
      [x, y, zTrail],
      [x, y - th * 0.75, zMid],
      [x, y - th * 0.32, zFore],
      [x, y, zLead],
    ];
  };
  parts.push(makeLoftedSlab(THREE, [
    wingSec(-14.6, 0.62, 0.15, 0.85, 0.05),
    wingSec(-14.1, 0.56, -0.35, 1.22, 0.12),
    wingSec(-8.5, -0.04, -1.75, 1.3, 0.25),
    wingSec(-3.4, -0.56, -2.85, 1.35, 0.34),
    wingSec(3.4, -0.56, -2.85, 1.35, 0.34),
    wingSec(8.5, -0.04, -1.75, 1.3, 0.25),
    wingSec(14.1, 0.56, -0.35, 1.22, 0.12),
    wingSec(14.6, 0.62, 0.15, 0.85, 0.05),
  ]));

  // Twin radial engine nacelles
  const nPts = [
    [0.01, -4.5], [0.22, -4.2], [0.64, -4.15], [0.72, -3.7],
    [0.72, -2.2], [0.58, -0.8], [0.16, 0.7], [0.01, 0.9],
  ].map(([r, z]) => new THREE.Vector2(r, z));
  for (const side of [-1, 1]) {
    const nac = new THREE.LatheGeometry(nPts, 8);
    nac.rotateX(Math.PI / 2);
    nac.translate(side * 2.85, -0.42, 0);
    parts.push(nac);
  }

  // Vertical tail fin with dorsal fillet (CCW from +Y for outward normals)
  const finSec = (y, zLead, zTrail, hw) => {
    const zMid = zLead + (zTrail - zLead) * 0.38;
    return [
      [0, y, zTrail],
      [hw, y, zMid],
      [0, y, zLead],
      [-hw, y, zMid],
    ];
  };
  parts.push(makeLoftedSlab(THREE, [
    finSec(0.45, 5.6, 10.0, 0.24),
    finSec(1.5, 7.1, 10.1, 0.18),
    finSec(3.2, 8.0, 10.0, 0.12),
    finSec(4.15, 8.55, 9.75, 0.06),
  ]));

  // Horizontal tailplane
  parts.push(makeLoftedSlab(THREE, [
    wingSec(-4.2, 0.72, 8.55, 9.6, 0.06),
    wingSec(-2.4, 0.72, 8.05, 9.75, 0.11),
    wingSec(0, 0.72, 7.55, 9.85, 0.16),
    wingSec(2.4, 0.72, 8.05, 9.75, 0.11),
    wingSec(4.2, 0.72, 8.55, 9.6, 0.06),
  ]));

  return mergeGeos(THREE, parts);
}

// 3. Formation: 8 C-47s in loose "V of Vs" (1 draw call hulls + 1 draw call lights/exhausts).
export function buildFormation(THREE, moonDir) {
  // [x, y, z] relative to Whiskey 7 (flying toward -Z); 7 port, 1 starboard trail.
  // Whiskey 7 LED its serial (GROK-002), so nothing flies ahead of us. Nine-ship "V of Vs":
  // wingmen ~100 ft back and out, element leaders ~200 ft back and out, loosened ×1.3 for night.
  // [x, y, z] relative to Whiskey 7 (flying toward -Z). Slots adjusted by Claude.
  const slots = [
    [-40, -2, 40],    // our port wingman (right outside the jump door, aft)
    [40, 2, 40],      // our starboard wingman
    [-80, -5, 80],    // port element leader
    [-120, -8, 120],  // its port wingman
    [-40, -7, 120],   // its starboard wingman
    [80, -3, 80],     // starboard element leader
    [40, -5, 120],    // its port wingman
    [120, -6, 120],   // its starboard wingman
  ];

  const rand = makeRng(10182);
  const ships = slots.map(([x, y, z]) => ({
    x, y, z,
    py: rand() * 6.28, fy: 0.42 + rand() * 0.28, ay: 1.1 + rand() * 1.1,
    px: rand() * 6.28, fx: 0.28 + rand() * 0.22, ax: 1.0 + rand() * 1.1,
    pz: rand() * 6.28, fz: 0.24 + rand() * 0.18, az: 1.4 + rand() * 1.4,
    pr: rand() * 6.28, fr: 0.35 + rand() * 0.24, ar: 0.045 + rand() * 0.04,
  }));

  const hullGeo = buildC47Geometry(THREE);
  const hullMat = new THREE.ShaderMaterial({
    uniforms: { uMoonDir: { value: moonDir } },
    fog: false,
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vLocalPos = position;
        vec4 lp = vec4(position, 1.0);
        vec3 ln = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          ln = mat3(instanceMatrix) * ln;
        #endif
        vec4 wp = modelMatrix * lp;
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * ln);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uMoonDir;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(uMoonDir + V);
        float ndl = max(dot(N, uMoonDir), 0.0);
        float topMask = smoothstep(-0.15, 0.55, N.y);
        float sheen = pow(max(dot(N, H), 0.0), 22.0) * topMask;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * (0.25 + 0.75 * ndl);

        // Barely perceptible moonlight catch on rear-fuselage & wing invasion stripes
        float sFus = step(2.2, vLocalPos.z) * step(vLocalPos.z, 5.2) * step(abs(vLocalPos.x), 1.5);
        float sWng = step(4.2, abs(vLocalPos.x)) * step(abs(vLocalPos.x), 6.7);
        float band = max(
          sFus * step(0.5, fract((vLocalPos.z - 2.2) * 0.833)),
          sWng * step(0.5, fract((abs(vLocalPos.x) - 4.2)))
        );
        float alb = 1.0 + band * 0.6;

        vec3 col = vec3(0.0022, 0.0028, 0.0040);
        col += vec3(0.018, 0.025, 0.038) * ndl * alb * (0.35 + 0.65 * topMask);
        col += vec3(0.075, 0.095, 0.13) * sheen + vec3(0.022, 0.032, 0.048) * rim;

        float dist = length(vWorldPos - cameraPosition);
        float haze = 1.0 - exp(-dist * 0.0022);
        col = mix(col, vec3(0.018, 0.028, 0.045), haze * 0.55);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const hullMesh = new THREE.InstancedMesh(hullGeo, hullMat, ships.length);
  hullMesh.frustumCulled = false;

  // Local offsets per C-47: 7 dim blue dorsal/wing formation lights + 2 orange engine exhausts
  const lightSpecs = [
    [0, 1.48, -3.0, 0], [0, 1.48, 0.5, 0], [0, 1.36, 3.6, 0],
    [-6.0, 0.1, -0.4, 0], [-11.4, 0.56, 0.45, 0],
    [6.0, 0.1, -0.4, 0], [11.4, 0.56, 0.45, 0],
    [-2.85, -1.16, -2.15, 1], [2.85, -1.16, -2.15, 1],
  ];
  const lCount = ships.length * lightSpecs.length;
  const lBase = new THREE.PlaneGeometry(1, 1);
  const lGeo = new THREE.InstancedBufferGeometry();
  lGeo.index = lBase.index;
  lGeo.attributes.position = lBase.attributes.position;
  lGeo.attributes.uv = lBase.attributes.uv;
  lGeo.instanceCount = lCount;

  const lCenters = new Float32Array(lCount * 3);
  const lColors = new Float32Array(lCount * 3);
  const lMeta = new Float32Array(lCount * 3);
  for (let i = 0; i < ships.length; i++) {
    for (let j = 0; j < lightSpecs.length; j++) {
      const idx = i * lightSpecs.length + j;
      const isEx = lightSpecs[j][3] === 1;
      lColors[idx * 3] = isEx ? 1.2 : 0.09;
      lColors[idx * 3 + 1] = isEx ? 0.34 : 0.34;
      lColors[idx * 3 + 2] = isEx ? 0.05 : 1.05;
      lMeta[idx * 3] = isEx ? 0.92 : 0.44;
      lMeta[idx * 3 + 1] = isEx ? 1.0 : 0.0;
      lMeta[idx * 3 + 2] = rand() * 62.8;
    }
  }
  const lCenterAttr = new THREE.InstancedBufferAttribute(lCenters, 3);
  lCenterAttr.setUsage(THREE.DynamicDrawUsage);
  lGeo.setAttribute('aCenter', lCenterAttr);
  lGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(lColors, 3));
  lGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(lMeta, 3));

  const lUniforms = { uTime: { value: 0 } };
  const lMat = new THREE.ShaderMaterial({
    uniforms: lUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: `
      attribute vec3 aCenter;
      attribute vec3 aColor;
      attribute vec3 aMeta;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vMeta;
      varying float vDist;

      void main() {
        vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float dist = length(aCenter - cameraPosition);
        float sz = aMeta.x * (1.0 + dist * 0.011);
        vec3 wp = aCenter + camR * (position.x * sz) + camU * (position.y * sz);
        vUv = uv;
        vColor = aColor;
        vMeta = aMeta;
        vDist = dist;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vMeta;
      varying float vDist;

      void main() {
        float r = length(vUv - 0.5) * 2.0;
        if (r > 1.0) discard;
        float core = exp(-r * r * (vMeta.y > 0.5 ? 9.5 : 16.0));
        float halo = pow(max(1.0 - r, 0.0), 3.0) * 0.34;
        float flick = vMeta.y > 0.5
          ? (0.82 + 0.18 * sin(uTime * 19.0 + vMeta.z) * sin(uTime * 7.7 + vMeta.z * 1.9))
          : 1.0;
        float atten = 1.0 / (1.0 + vDist * 0.0026);
        vec3 col = vColor * (core + halo) * flick * atten;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const lightMesh = new THREE.Mesh(lGeo, lMat);
  lightMesh.frustumCulled = false;
  lightMesh.renderOrder = -5;

  const dummy = new THREE.Object3D();
  const tmp = new THREE.Vector3();

  const update = (dt, t) => {
    lUniforms.uTime.value = t;
    let li = 0;
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      const dy = Math.sin(t * s.fy + s.py) * s.ay + Math.sin(t * s.fy * 0.47 + s.px) * 0.45;
      const dx = Math.sin(t * s.fx + s.px) * s.ax;
      const dz = Math.sin(t * s.fz + s.pz) * s.az;
      const roll = Math.sin(t * s.fr + s.pr) * s.ar - Math.cos(t * s.fx + s.px) * 0.018;
      const pitch = Math.cos(t * s.fy + s.py) * 0.016;

      dummy.position.set(s.x + dx, s.y + dy, s.z + dz);
      dummy.rotation.set(pitch, 0, roll);
      dummy.updateMatrix();
      hullMesh.setMatrixAt(i, dummy.matrix);

      for (let j = 0; j < lightSpecs.length; j++, li++) {
        const ls = lightSpecs[j];
        tmp.set(ls[0], ls[1], ls[2]).applyMatrix4(dummy.matrix);
        lCenters[li * 3] = tmp.x;
        lCenters[li * 3 + 1] = tmp.y;
        lCenters[li * 3 + 2] = tmp.z;
      }
    }
    hullMesh.instanceMatrix.needsUpdate = true;
    lCenterAttr.needsUpdate = true;
  };
  update(0, 0);

  return { hullMesh, lightMesh, update };
}


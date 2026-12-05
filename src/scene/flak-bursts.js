// src/scene/flak-bursts.js — Flak bursts: 512x512 2x2 puff atlas, flash/fireball, billowing smoke & sparks
// 3 draw calls (smoke, flash/fireball/halo, sparks), zero per-frame allocations.

const { cos, exp, floor, hypot, max, min, pow, random, sin, PI } = Math;
const TAU = PI * 2, MAX_B = 28, PUFFS = 7, MAX_P = MAX_B * PUFFS;
const MAX_FLASH = MAX_B * 3, SPARKS_PER = 14, MAX_SPARKS = MAX_B * SPARKS_PER;

// 7 layered puff offsets per burst: [rx, ry, rz, sizeMult, alphaMult, tileIdx]
const PUFF_OFFSETS = [
  [ 0.00,  0.00,  0.00, 1.08, 0.92, 0],
  [ 0.54,  0.22,  0.20, 0.86, 0.72, 1],
  [-0.50,  0.26, -0.24, 0.84, 0.70, 2],
  [ 0.20, -0.44,  0.46, 0.80, 0.66, 3],
  [-0.32, -0.34, -0.48, 0.80, 0.64, 1],
  [ 0.28,  0.48, -0.30, 0.74, 0.60, 2],
  [-0.24, -0.10,  0.56, 0.76, 0.62, 3],
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + random() * (b - a);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const set4 = (a, i, x, y, z, w) => { i *= 4; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = w; };
const h2 = (x, y) => { const n = sin(x * 127.1 + y * 311.7) * 43758.5453; return n - floor(n); };
const vn = (x, y) => {
  const ix = floor(x), iy = floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), ux), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), ux), uy);
};
const fbm = (x, y) =>
  vn(x, y) * 0.54 + vn(x * 2.07 + 11.3, y * 2.07 + 7.1) * 0.28 +
  vn(x * 4.19 + 23.7, y * 4.19 + 19.4) * 0.13 + vn(x * 8.31 + 5.9, y * 8.31 + 31.2) * 0.05;

// 512x512 RGBA 2x2 atlas (4 distinct 256x256 puff shapes, soft zero-margin borders)
// R=fire/core mask, G=billowing smoke density, B=3D cloud relief, A=curl erosion mask
function makePuffAtlas(THREE) {
  const SIZE = 512, CELL = 256, data = new Uint8Array(SIZE * SIZE * 4);
  const seeds = [
    [3.1, 4.7, 2.35, 0.14, -0.06], [17.4, 9.2, 2.65, -0.12, 0.10],
    [29.8, 21.5, 2.50, 0.08, 0.14], [43.2, 13.8, 2.80, -0.10, -0.12],
  ];
  for (let tile = 0; tile < 4; tile++) {
    const tx = (tile & 1) * CELL, ty = (tile >> 1) * CELL;
    const [sx, sy, freq, ox, oy] = seeds[tile];
    for (let y = 0; y < CELL; y++) {
      const v = ((y + 0.5) / CELL) * 2 - 1;
      for (let x = 0; x < CELL; x++) {
        const u = ((x + 0.5) / CELL) * 2 - 1, r = hypot(u, v);
        if (r >= 0.96) continue; // zero-alpha margin prevents tile bleed & sprite squares
        const nx = u * freq + sx, ny = v * freq + sy;
        const n1 = fbm(nx, ny), n2 = fbm(nx + 0.16, ny - 0.18);
        const lobe = hypot(u - ox, v - oy) * 0.55 + r * 0.45;
        const edge = sstep(0.95, 0.62, r);
        const smoke = sstep(0.90, 0.18, lobe + (n1 - 0.5) * 0.48) * edge * (0.76 + 0.24 * n1);
        const fire = clamp((pow(max(0, 1 - r * 1.05), 1.85) * 0.62 + exp(-r * r * 10) * 0.38) * (0.52 + 0.72 * n1), 0, 1) * edge;
        const relief = clamp(0.42 + 0.30 * (0.5 - v * 0.5) + (n1 - n2) * 1.15 + (n1 - 0.45) * 0.32, 0, 1);
        const curl = clamp(n1 * 0.65 + (1 - r) * 0.35, 0, 1) * edge;
        const idx = ((ty + y) * SIZE + (tx + x)) * 4;
        data[idx] = (fire * 255) | 0; data[idx + 1] = (smoke * 255) | 0;
        data[idx + 2] = (relief * 255) | 0; data[idx + 3] = (curl * 255) | 0;
      }
    }
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
  return tex;
}

const TM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

const SMOKE_VS = `attribute vec4 aP,aS,aE;varying vec2 vU,vL;varying vec4 vS,vE;varying float vD;
void main(){vL=uv;float ti=floor(aE.x+0.5);vU=vec2(mod(ti,2.0),floor(ti*0.5))*0.5+uv*0.5;vS=aS;vE=aE;vD=length(aP.xyz);
float c=cos(aS.x),s=sin(aS.x);vec4 m=modelViewMatrix*vec4(aP.xyz,1.0);
m.xy+=vec2(position.x*c-position.y*s,position.x*s+position.y*c)*aP.w;gl_Position=projectionMatrix*m;}`;

const SMOKE_FS = `uniform sampler2D uT;varying vec2 vU,vL;varying vec4 vS,vE;varying float vD;
void main(){vec4 t=texture2D(uT,vU);float rad=length(vL-0.5)*2.0;float safe=smoothstep(0.98,0.78,rad);
float erode=smoothstep(vE.y,vE.y+0.42,t.g*0.78+t.a*0.32);
float a=t.g*erode*safe*vS.y*smoothstep(375.0,315.0,vD)*smoothstep(5.5,11.5,vD);if(a<0.004)discard;
vec3 soot=mix(vec3(0.003,0.003,0.004),vec3(0.028,0.026,0.026),t.b)*vS.w;
vec3 fCol=mix(vec3(3.6,1.05,0.12),vec3(1.25,0.14,0.02),vE.z);
gl_FragColor=vec4(soot+fCol*(vS.z*t.r*(0.45+0.95*t.r)),a);` + TM;

const FLASH_VS = `attribute vec4 aP,aC,aQ;varying vec2 vU,vL;varying vec4 vC;varying float vM,vD;
void main(){vL=uv;float ti=floor(aQ.y+0.5);vU=vec2(mod(ti,2.0),floor(ti*0.5))*0.5+uv*0.5;vC=aC;vM=aQ.z;vD=length(aP.xyz);
float c=cos(aQ.x),s=sin(aQ.x);vec4 m=modelViewMatrix*vec4(aP.xyz,1.0);
m.xy+=vec2(position.x*c-position.y*s,position.x*s+position.y*c)*aP.w;gl_Position=projectionMatrix*m;}`;

const FLASH_FS = `uniform sampler2D uT;varying vec2 vU,vL;varying vec4 vC;varying float vM,vD;
void main(){vec2 d=(vL-0.5)*2.0;float r2=dot(d,d);if(r2>=1.0)discard;float r=sqrt(r2);
float sk=smoothstep(378.0,325.0,vD)*smoothstep(4.0,9.0,vD);vec4 t=texture2D(uT,vU);float mask;
if(vM<0.5){mask=(exp(-r2*15.0)*0.72+pow(1.0-r,2.8)*0.42)*(0.82+0.28*t.r);}
else if(vM<1.5){mask=t.r*smoothstep(0.96,0.30,r)*(0.55+0.75*t.g);}
else{float s=1.0-r2;mask=s*s*s*0.65;}
vec3 col=vC.rgb*(vC.a*mask*sk);if(col.r+col.g+col.b<0.002)discard;gl_FragColor=vec4(col,1.0);` + TM;

const SPARK_VS = `attribute vec4 aP,aV,aC;varying vec2 vU;varying vec4 vC;varying float vD;
void main(){vU=uv;vC=aC;vD=length(aP.xyz);vec4 m=modelViewMatrix*vec4(aP.xyz,1.0);
vec3 v=(modelViewMatrix*vec4(aV.xyz,0.0)).xyz;float l=length(v.xy);
vec2 aL=l>0.001?v.xy/l:vec2(0.0,1.0),aW=vec2(aL.y,-aL.x);
float w=aP.w,h=max(w*1.4,aV.w*clamp(l/(length(v)+0.001),0.22,1.0));
m.xy+=aW*(position.x*w)+aL*(position.y*h);gl_Position=projectionMatrix*m;}`;

const SPARK_FS = `varying vec2 vU;varying vec4 vC;varying float vD;
void main(){float dx=(vU.x-0.5)*2.0,along=vU.y;
float tip=smoothstep(0.35,0.92,along)*smoothstep(1.0,0.86,along);
float tail=pow(clamp(along,0.0,1.0),1.7)*smoothstep(1.0,0.84,along);
float core=exp(-dx*dx*18.0)*(0.35*tail+0.95*tip)*smoothstep(370.0,310.0,vD);
vec3 col=mix(vC.rgb,vec3(5.5,3.8,1.4),tip*0.55)*(vC.a*core);
if(col.r+col.g+col.b<0.002)discard;gl_FragColor=vec4(col,1.0);` + TM;

function makeQuadLayer(THREE, attrs, maxN, vs, fs, uniforms, order, additive) {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  const a = {};
  for (const k of attrs) {
    const at = new THREE.InstancedBufferAttribute(new Float32Array(maxN * 4), 4);
    at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); a[k] = at;
  }
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: vs, fragmentShader: fs, transparent: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.FrontSide, depthWrite: false, depthTest: true, fog: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = order;
  return { mesh, geo: g, mat, a };
}

export function createBursts(THREE, root, AIR) {
  const uT = { uT: { value: makePuffAtlas(THREE) } };
  const smoke = makeQuadLayer(THREE, ['aP', 'aS', 'aE'], MAX_P, SMOKE_VS, SMOKE_FS, uT, -2, false);
  const flash = makeQuadLayer(THREE, ['aP', 'aC', 'aQ'], MAX_FLASH, FLASH_VS, FLASH_FS, uT, -1, true);
  const spark = makeQuadLayer(THREE, ['aP', 'aV', 'aC'], MAX_SPARKS, SPARK_VS, SPARK_FS, {}, -1, true);
  root.add(smoke.mesh, flash.mesh, spark.mesh);

  const bursts = Array.from({ length: MAX_B }, () => ({
    on: 0, a: 0, l: 4.5, x: 0, y: 0, z: 0, s: 1, r: 10, r0: 0, yw: 0, tile: 0, far: 0,
  }));
  const sparks = Array.from({ length: MAX_SPARKS }, () => ({
    on: 0, a: 0, l: 0.7, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0.4, ln: 2.0, s: 1,
  }));
  let spIdx = 0;
  const flush = (l, n) => { l.geo.instanceCount = n; if (n > 0) for (const k in l.a) l.a[k].needsUpdate = true; };

  function spawnSparks(x, y, z, s, dist) {
    if (dist > 195) return;
    const count = dist < 65 ? SPARKS_PER : 8;
    const sc = clamp(dist / 55, 0.55, 1.55);
    for (let i = 0; i < count; i++) {
      const sp = sparks[spIdx]; spIdx = (spIdx + 1) % MAX_SPARKS;
      const th = rand(0, TAU), ph = rand(-0.75, 0.85), cp = cos(ph);
      const spd = rand(24, 68) * (0.75 + s * 0.35);
      sp.on = 1; sp.a = 0; sp.l = rand(0.38, 1.05);
      sp.x = x + rand(-1.2, 1.2); sp.y = y + rand(-1.2, 1.2); sp.z = z + rand(-1.2, 1.2);
      sp.vx = cos(th) * cp * spd; sp.vy = sin(ph) * spd + rand(2, 10); sp.vz = sin(th) * cp * spd;
      sp.w = rand(0.45, 0.82) * sc; sp.ln = rand(2.8, 5.8) * sc; sp.s = rand(1.1, 1.7) * (0.75 + s * 0.45);
    }
  }

  function spawn(strength, amb) {
    let b = bursts[0], old = -1;
    for (const c of bursts) { if (!c.on) { b = c; break; } if (c.a > old) { old = c.a; b = c; } }
    const s = clamp(Number.isFinite(strength) ? strength : 1, 0.35, 1.8);
    const isFar = amb && random() < 0.38;
    const d = isFar ? rand(185, 305)
      : amb ? rand(42, 185)
        : clamp(lerp(105, 22, pow(clamp((s - 0.4) / 1.2, 0, 1), 0.85)) * rand(0.88, 1.14), 19, 138);
    const sd = random() < (!amb && s >= 1.05 ? 0.80 : 0.65) ? -1 : 1;
    let x = sd * max(amb ? 24 : 18, d * rand(amb ? 0.62 : 0.72, 0.95));
    let y = isFar ? rand(-62, 42) : amb ? rand(-58, 72) : (s >= 1.05 ? rand(-8, 12) : rand(-24, 34));
    let z = amb ? rand(-145, 92) : clamp(18 - d * rand(-0.42, 0.45), -110, 72);
    const r0 = hypot(x, y, z);
    if (r0 > 330) { const sc = 330 / r0; x *= sc; y *= sc; z *= sc; }

    b.on = 1; b.a = 0; b.l = isFar ? rand(2.6, 4.0) : rand(4.2, 6.2);
    b.x = x; b.y = y; b.z = z; b.s = s; b.far = isFar ? 1 : 0;
    b.r = isFar ? rand(3.6, 6.2) : lerp(6.5, 13.0, clamp((s - 0.35) / 1.3, 0, 1)) * rand(0.86, 1.18);
    b.r0 = rand(0, TAU); b.yw = rand(0, TAU); b.tile = floor(random() * 4);
    spawnSparks(x, y, z, s, r0);
  }

  function update(dt, mF) {
    const sP = smoke.a.aP.array, sS = smoke.a.aS.array, sE = smoke.a.aE.array;
    const fP = flash.a.aP.array, fC = flash.a.aC.array, fQ = flash.a.aQ.array;
    let sN = 0, fN = 0;

    for (const b of bursts) {
      if (!b.on) continue;
      if ((b.a += dt) >= b.l || (b.z += AIR * dt) > 375) { b.on = 0; continue; }
      const { x, y, z, r, a, l } = b, u = a / l;
      const cl = sstep(60, 20, hypot(x, y, z));

      if (a < 0.72) {
        const atk = sstep(0, 0.014, a) * mF, pw = (0.85 + b.s * 0.70) * (1 + cl * 1.15);
        const coreI = atk * exp(-a * 24.0);
        if (coreI > 0.01 && fN < MAX_FLASH) {
          set4(fP, fN, x, y, z, b.far ? r * (1.8 + a * 6.0) : r * (1.15 + a * 4.8));
          set4(fC, fN, 9.5, 6.6, 2.8, coreI * pw); set4(fQ, fN++, b.r0, b.tile, 0, 0);
        }
        const fbI = atk * exp(-a * 6.2);
        if (fbI > 0.012 && fN < MAX_FLASH) {
          const cool = clamp(a / 0.55, 0, 1);
          set4(fP, fN, x, y, z, r * (1.15 + sstep(0, 0.42, a) * 1.45));
          set4(fC, fN, lerp(5.4, 1.35, cool), lerp(3.0, 0.16, pow(cool, 0.65)), lerp(0.95, 0.02, pow(cool, 0.45)), fbI * pw * 0.92);
          set4(fQ, fN++, b.r0 + 1.4 + a * 0.55, (b.tile + 1) & 3, 1, 0);
        }
        const haloI = atk * exp(-a * 9.5);
        if (!b.far && haloI > 0.01 && fN < MAX_FLASH) {
          set4(fP, fN, x, y, z, min(r * (2.6 + cl * 1.4 + a * 6.5), 42));
          set4(fC, fN, 2.4, 0.88, 0.22, haloI * pw * 0.52); set4(fQ, fN++, 0, b.tile, 2, 0);
        }
      }

      const smA = sstep(0.025, 0.18, a) * (1 - sstep(0.58, 1.0, u)) * mF;
      if (smA > 0.005) {
        const grow = (0.38 + 0.62 * sstep(0, 0.36, a)) * (1 + u * 0.78);
        const hot = exp(-a * 5.2) * (0.85 + b.s * 0.55), cool = clamp(a / 0.62, 0, 1);
        const erosion = sstep(0.45, 1.0, u) * 0.62, dr = r * (grow * 0.48 + a * 0.06);
        const cy = cos(b.yw), sy = sin(b.yw), count = b.far ? 2 : PUFFS;
        for (let j = 0; j < count && sN < MAX_P; j++) {
          const [rx, ry, rz, szM, alM, tOff] = PUFF_OFFSETS[j];
          const trail = j > 0 ? a * (0.65 + (j & 3) * 0.35) : 0;
          set4(sP, sN, x + (rx * cy - rz * sy) * dr, y + ry * dr + a * 0.9, z + (rx * sy + rz * cy) * dr + trail, min(r * szM * grow * 1.28, 28));
          set4(sS, sN, b.r0 + j * 1.25 + (j & 1 ? -0.15 : 0.13) * a, smA * alM, j ? hot * 0.58 : hot, 0.88 + j * 0.04);
          set4(sE, sN++, (b.tile + tOff) & 3, erosion, cool, 0);
        }
      }
    }

    const kP = spark.a.aP.array, kV = spark.a.aV.array, kC = spark.a.aC.array;
    const spDrag = exp(-2.4 * dt);
    let kN = 0;
    for (const sp of sparks) {
      if (!sp.on) continue;
      if ((sp.a += dt) >= sp.l) { sp.on = 0; continue; }
      sp.vx *= spDrag; sp.vy = sp.vy * spDrag - 18.0 * dt; sp.vz *= spDrag;
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += (sp.vz + AIR) * dt;
      if (sp.x * sp.x + sp.y * sp.y + sp.z * sp.z > 370 * 370) { sp.on = 0; continue; }
      const u = sp.a / sp.l, inten = (1 - u * u) * sp.s * mF;
      if (inten < 0.015 || kN >= MAX_SPARKS) continue;
      set4(kP, kN, sp.x, sp.y, sp.z, sp.w * (1 - u * 0.35));
      set4(kV, kN, sp.vx, sp.vy, sp.vz + AIR * 0.72, sp.ln * (1 - u * 0.45));
      set4(kC, kN++, lerp(5.2, 2.2, u), lerp(2.8, 0.35, pow(u, 0.7)), lerp(0.85, 0.04, pow(u, 0.45)), inten);
    }

    flush(smoke, sN); flush(flash, fN); flush(spark, kN);
  }

  function clear() {
    for (const b of bursts) b.on = 0;
    for (const sp of sparks) sp.on = 0;
    flush(smoke, 0); flush(flash, 0); flush(spark, 0);
  }

  return { spawn, update, clear, bursts };
}

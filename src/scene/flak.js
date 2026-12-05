// src/scene/flak.js — Exterior anti-aircraft flak bursts, tracers & searchlights
// World-space (ctx.scene): 3 draw calls, 912 max tris, 1 procedural 128x128 texture.

const { abs, cos, exp, floor, hypot, max, min, pow, random, sin, PI } = Math;
const AIR = 65, GY = -150, TAU = PI * 2, MAX_B = 24, PUFFS = 5, MAX_P = MAX_B * PUFFS;
const BEAMS = 4, MAX_TR = 160, EMIT = 5, MAX_ADD = MAX_B * 3 + BEAMS * 2 + MAX_TR;
const ROS = [0,0,0,1.12,.86,.58,.18,.24,.88,.68,-.54,.24,-.28,.86,.66,.22,-.44,.5,.82,.64,-.3,-.34,-.54,.82,.64];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + random() * (b - a);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const set4 = (a, i, x, y, z, w) => { i *= 4; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = w; };
const h2 = (x, y) => { const n = sin(x * 127.1 + y * 311.7) * 43758.5453; return n - floor(n); };
const vn = (x, y) => {
  const ix = floor(x), iy = floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), ux), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), ux), uy);
};

// Single 128x128 RGBA texture: R=glow, G=ragged smoke mask, B=cloud relief, A=wide halo
function makeTex(THREE) {
  const N = 128, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    const v = ((y + .5) / N) * 2 - 1;
    for (let x = 0; x < N; x++) {
      const u = ((x + .5) / N) * 2 - 1, r = hypot(u, v);
      if (r >= 1) continue;
      const i = (y * N + x) * 4, n = vn(u * 2.6 + 4.2, v * 2.6 + 3.8) * .66 + vn(u * 6.2 + 13.7, v * 6.2 + 7.1) * .34;
      d[i] = (clamp(pow(1 - r, 2.2) * .62 + exp(-r * r * 14) * .38 * (1 - r), 0, 1) * 255) | 0;
      d[i + 1] = (sstep(.92, .22, r + (n - .5) * .44) * sstep(1, .8, r) * (.74 + .26 * n) * 255) | 0;
      d[i + 2] = (clamp(.45 + .32 * (.5 - v * .5) + .38 * (n - .45), 0, 1) * 255) | 0;
      d[i + 3] = ((1 - r * r) * (1 - r * r) * 255) | 0;
    }
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return t;
}

const TM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const SMOKE_VS = `attribute vec4 aP,aS;varying vec2 vU;varying vec4 vS;varying float vD;
void main(){vU=uv;vS=aS;vD=length(aP.xyz);float c=cos(aS.x),s=sin(aS.x);
vec4 m=modelViewMatrix*vec4(aP.xyz,1.0);m.xy+=vec2(position.x*c-position.y*s,position.x*s+position.y*c)*aP.w;
gl_Position=projectionMatrix*m;}`;
const SMOKE_FS = `uniform sampler2D uT;varying vec2 vU;varying vec4 vS;varying float vD;
void main(){vec4 t=texture2D(uT,vU);float a=t.g*vS.y*smoothstep(375.0,320.0,vD);if(a<0.004)discard;
vec3 c=mix(vec3(0.055,0.048,0.042),vec3(0.145,0.128,0.114),t.b)*vS.w+vec3(2.4,0.72,0.15)*vS.z*(0.4+0.85*t.r);
gl_FragColor=vec4(c,a);` + TM;
// aQ.w>=0: glow (mode=w, rot=x); aQ.w<0: velocity-aligned tracer (vel=xyz, len=-w)
const ADD_VS = `attribute vec4 aP,aC,aQ;varying vec2 vU;varying vec4 vC;varying float vM,vD;
void main(){vU=uv;vC=aC;vD=length(aP.xyz);vec4 m=modelViewMatrix*vec4(aP.xyz,1.0);
if(aQ.w>=0.0){vM=aQ.w;float c=cos(aQ.x),s=sin(aQ.x);m.xy+=vec2(position.x*c-position.y*s,position.x*s+position.y*c)*aP.w;}
else{vM=-1.0;vec3 v=(modelViewMatrix*vec4(aQ.xyz,0.0)).xyz;float l=length(v.xy);
vec2 aL=l>0.001?v.xy/l:vec2(0.0,1.0),aW=vec2(-aL.y,aL.x);float w=aP.w,h=max(w,-aQ.w*clamp(l/(length(v)+0.001),0.25,1.0));
m.xy+=aW*(position.x*w)+aL*(position.y*h);}gl_Position=projectionMatrix*m;}`;
const ADD_FS = `uniform sampler2D uT;varying vec2 vU;varying vec4 vC;varying float vM,vD;
void main(){vec4 t=texture2D(uT,vU);float sk=smoothstep(378.0,325.0,vD);vec3 h;
if(vM<0.0){float hd=smoothstep(0.28,0.78,vU.y);h=mix(vC.rgb,vec3(3.8,2.2,0.75),hd*t.r*0.65)*(vC.a*t.r*sk*(0.45+0.55*hd));}
else{h=vC.rgb*(vC.a*(vM<0.5?t.r:(vM<1.5?t.g*(0.45+0.55*t.r):t.a))*sk);}
if(h.r+h.g+h.b<0.002)discard;gl_FragColor=vec4(h,1.0);` + TM;
const BEAM_VS = `attribute vec4 aB,aD,aM;varying float vH;varying vec3 vN,vV,vW,vM;
void main(){vH=position.y;vM=aM.xyz;vec3 u=normalize(aD.xyz),r=normalize(cross(abs(u.x)<0.9?vec3(1.0,0.0,0.0):vec3(0.0,0.0,1.0),u)),f=cross(u,r);
vec3 w=aB.xyz+r*(position.x*aB.w)+u*(position.y*aD.w)+f*(position.z*aB.w);vW=w;vec2 rd=normalize(position.xz);
vec3 n=normalize(vec3(rd.x*aD.w,-0.94*aB.w,rd.y*aD.w));vec4 m=modelViewMatrix*vec4(w,1.0);
vN=normalize(mat3(viewMatrix*modelMatrix)*normalize(r*n.x+u*n.y+f*n.z));vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`;
const BEAM_FS = `uniform float uT;varying float vH;varying vec3 vN,vV,vW,vM;
void main(){float nv=abs(dot(normalize(vN),normalize(vV)));
float i=pow(clamp(nv,0.0,1.0),2.15)*smoothstep(0.0,0.06,vH)*smoothstep(1.0,0.22,vH)*smoothstep(375.0,315.0,length(vW))
*smoothstep(3.5,9.5,length(vec3(vW.x,vW.y-1.0,max(abs(vW.z)-5.5,0.0))))*(0.88+0.12*sin(vH*17.0-uT*0.45+vM.y))*vM.x*0.75*(1.0-0.5*pow(nv,6.0));if(i<0.002)discard;
gl_FragColor=vec4(mix(vec3(0.42,0.66,1.08),vec3(0.9,0.95,1.12),pow(nv,2.2))*(1.0+vM.z*0.55)*i,1.0);` + TM;

function makeLayer(THREE, g, ks, n, vs, fs, u, ord, add, dbl) {
  if (!g) {
    g = new THREE.InstancedBufferGeometry();
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0,0,1,0,1,1,0,1]), 2));
  }
  const a = {};
  for (const k of ks) {
    const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); a[k] = at;
  }
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: vs, fragmentShader: fs, transparent: true,
    blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: dbl ? THREE.DoubleSide : THREE.FrontSide, depthWrite: false, depthTest: true, fog: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = ord;
  return { mesh, geo: g, mat, a };
}

export function create(ctx) {
  const { THREE } = ctx;
  const root = new THREE.Group();
  root.name = 'flakFx'; root.visible = false;
  ctx.scene.add(root);

  const uT = { uT: { value: makeTex(THREE) } };
  const smoke = makeLayer(THREE, null, ['aP', 'aS'], MAX_P, SMOKE_VS, SMOKE_FS, uT, -2, false, false);
  const add = makeLayer(THREE, null, ['aP', 'aC', 'aQ'], MAX_ADD, ADD_VS, ADD_FS, uT, -1, true, false);
  const cyl = new THREE.CylinderGeometry(1, .06, 1, 24, 1, true); cyl.translate(0, .5, 0);
  const bGeo = new THREE.InstancedBufferGeometry();
  bGeo.setIndex(cyl.getIndex()); bGeo.setAttribute('position', cyl.getAttribute('position'));
  const beam = makeLayer(THREE, bGeo, ['aB', 'aD', 'aM'], BEAMS, BEAM_VS, BEAM_FS, { uT: { value: 0 } }, -3, true, true);
  root.add(beam.mesh, smoke.mesh, add.mesh);

  let active = false, ever = false, mF = 0, aF = 0, nextB = .5, nextP = 4, trI = 0;
  const pool = (n, fn) => Array.from({ length: n }, fn);
  const bursts = pool(MAX_B, () => ({ on:0,a:0,l:4,x:0,y:0,z:0,s:1,r:10,r0:0,yw:0 }));
  const tracers = pool(MAX_TR, () => ({ on:0,a:0,l:2,x:0,y:0,z:0,vx:0,vy:0,vz:0,w:1,ln:3 }));
  const emits = pool(EMIT, (_, i) => ({ cd:.2+i*.55,n:0,t:0,iv:.11,gx:-90,gz:-120,vx:0,vy:155,vz:0 }));
  const beams = [[-1,50,85,-110],[-1,130,185,-15],[1,60,105,-175],[-1,95,145,95]].map(([sd,x0,x1,z0], i) => ({
    sd,x0,x1,bx:sd*rand(x0,x1),bz:z0,r:rand(24,34),a:rand(.17,.23),
    f1:rand(.16,.27),f2:rand(.11,.22),p1:i*1.7+rand(0,2),p2:i*2.3+rand(0,2),pT:0,pD:1,pDir:1,
  }));
  const flush = (l, n) => { l.geo.instanceCount = n; if (n > 0) for (const k in l.a) l.a[k].needsUpdate = true; };

  function spawnBurst(strength, amb) {
    let b = bursts[0], old = -1;
    for (const c of bursts) { if (!c.on) { b = c; break; } if (c.a > old) { old = c.a; b = c; } }
    const s = clamp(Number.isFinite(strength) ? strength : 1, .35, 1.8);
    const d = amb ? rand(42, 205) : clamp(lerp(112, 22, pow(clamp((s-.4)/1.2, 0, 1), .85)) * rand(.88, 1.14), 19, 145);
    const sd = random() < (!amb && s >= 1.05 ? .86 : .72) ? -1 : 1;
    let x = sd * max(amb ? 24 : 17.5, d * rand(amb ? .62 : .74, .96));
    let y = amb ? rand(-72, 108) : (s >= 1.05 ? rand(-6, 13) : rand(-32, 46));
    let z = amb ? rand(-165, 28) : clamp(3.3 - d * rand(.14, .56), -135, 10);
    const r0 = hypot(x, y, z);
    if (r0 > 330) { const sc = 330 / r0; x *= sc; y *= sc; z *= sc; }
    b.on=1; b.a=0; b.l=rand(3.6,5.4); b.x=x; b.y=y; b.z=z; b.s=s;
    b.r=lerp(6.2,12.5,clamp((s-.35)/1.3,0,1))*rand(.85,1.18); b.r0=rand(0,TAU); b.yw=rand(0,TAU);
  }

  function stepAll(dt, t) {
    const sP = smoke.a.aP.array, sS = smoke.a.aS.array, aP = add.a.aP.array, aC = add.a.aC.array, aQ = add.a.aQ.array;
    let sN = 0, aN = 0;
    const put = (x, y, z, sz, r, g, b, i, m = 2, p0 = 0, p1 = 0, p2 = 0) => {
      if (aN < MAX_ADD) { set4(aP, aN, x, y, z, sz); set4(aC, aN, r, g, b, i); set4(aQ, aN++, p0, p1, p2, m); }
    };

    // Searchlights: slow sweeps + occasional close pass washing windows
    beam.mat.uniforms.uT.value = t;
    if (active && (nextP -= dt) <= 0) {
      let best = null, sc0 = 1e9;
      for (const b of beams) if (b.pT <= 0 && b.bz >= -165 && b.bz <= 35) {
        const sc = abs(b.bz + 55) + (b.sd < 0 ? 0 : 40); if (sc < sc0) { sc0 = sc; best = b; }
      }
      if (best) { best.pD = rand(2.4, 3.3); best.pT = best.pD; best.pDir = random() < .5 ? 1 : -1; }
      nextP = rand(7.5, 13.5);
    }
    const bB = beam.a.aB.array, bD = beam.a.aD.array, bM = beam.a.aM.array;
    for (let i = 0; i < BEAMS; i++) {
      const b = beams[i];
      if ((b.bz += AIR * .72 * dt) > 225) { b.bz = -225; b.bx = b.sd * rand(b.x0, b.x1); b.r = rand(24, 34); b.pT = 0; }
      let tx = b.bx*.5 + sin(t*b.f1 + b.p1)*78, ty = 135, tz = b.bz*.5 + cos(t*b.f2 + b.p2)*75;
      if (b.pT > 0) {
        b.pT = max(0, b.pT - dt);
        const u = 1 - b.pT/b.pD, bl = pow(sin(u*PI), 1.15), sw = (u*2 - 1)*b.pDir;
        tx = lerp(tx, b.sd*12.5, bl); ty = lerp(ty, 1.8 + sw*26, bl); tz = lerp(tz, 2 + sw*52, bl);
      }
      const vx = tx - b.bx, vy = ty - GY, vz = tz - b.bz, vl = hypot(vx, vy, vz) || 1;
      const dx = vx/vl, dy = vy/vl, dz = vz/vl, ef = sstep(-225,-165,b.bz)*sstep(225,165,b.bz), cA = b.a*ef*aF;
      const tP = clamp(-b.bx*dx + (1.1-GY)*dy + (1.5-b.bz)*dz, 0, 320);
      const px = b.bx+dx*tP, py = GY+dy*tP, pz = b.bz+dz*tP, w = sstep(34, 10, hypot(px, py-1.1, pz-1.5))*ef*aF;
      set4(bB, i, b.bx, GY, b.bz, b.r); set4(bD, i, dx, dy, dz, 320); set4(bM, i, cA, b.p1, w, 0);
      if (cA > .004) put(b.bx, GY+3, b.bz, 28, .55, .78, 1.15, cA*1.25);
      if (w > .006) {
        const wy = py-1.1, wz = pz-1.5, wd = hypot(px, wy, wz) || 1, sf = max(wd, 11.5);
        put((px/wd)*sf, 1.1+(wy/wd)*sf*.5, 1.5+(wz/wd)*sf, 26+w*22, .62, .84, 1.2, w*.16); // Claude: was .58, clipped windows to white
      }
    }
    flush(beam, BEAMS);

    // Flak bursts: orange-white flash + dark grey-brown smoke drifting +Z
    for (const b of bursts) {
      if (!b.on) continue;
      if ((b.a += dt) >= b.l || (b.z += AIR*dt) > 375) { b.on = 0; continue; }
      const { x, y, z, r, a } = b, u = a/b.l, cl = sstep(55, 20, hypot(x, y, z));
      if (a < .45) {
        const atk = sstep(0, .015, a)*mF, pw = (.75 + b.s*.65)*(1 + cl*1.35);
        const c = atk*exp(-a*22), f = atk*exp(-a*11.5), h = atk*exp(-a*8.2);
        if (c > .01) put(x, y, z, r*(1.1+a*4.5), 5.4, 3.5, 1.65, c*pw, 0, b.r0);
        if (f > .01) put(x, y, z, r*(1.8+a*8), 3.3, 1.15, .24, f*pw*.9, 1, b.r0+1.9+a*.4);
        if (h > .008) put(x, y, z, r*(3.1+cl*2.2+a*10), 1.9, .78, .22, h*pw*.55);
      }
      const smA = sstep(.02, .16, a)*(1 - sstep(.55, 1, u))*mF;
      if (smA > .005) {
        const ex = (.42 + .58*sstep(0, .35, a))*(1 + u*.68), hot = exp(-a*6.8)*(.7 + b.s*.55);
        const dr = r*(ex + a*.2), cy = cos(b.yw), sy = sin(b.yw);
        for (let j = 0; j < PUFFS && sN < MAX_P; j++) {
          const o = j*5, rx = ROS[o], ry = ROS[o+1], rz = ROS[o+2];
          set4(sP, sN, x+(rx*cy-rz*sy)*dr, y+ry*dr+a*1.15, z+(rx*sy+rz*cy)*dr, r*ROS[o+3]*ex*1.15);
          set4(sS, sN++, b.r0+j*1.1+(j&1?-.14:.12)*a, smA*ROS[o+4], j?hot*.55:hot, .9+j*.06);
        }
      }
    }

    // Tracers: glowing red-orange streams rising in shallow curving arcs (82% port)
    for (const e of emits) {
      if (e.n > 0) {
        e.gz += AIR*dt;
        if ((e.t -= dt) <= 0) {
          if (active) {
            const tr = tracers[trI], far = clamp(abs(e.gx)/110, .7, 1.65);
            trI = (trI + 1) % MAX_TR; tr.on=1; tr.a=0; tr.l=rand(1.75,2.55);
            tr.x=e.gx+rand(-1.5,1.5); tr.y=GY+1; tr.z=e.gz+rand(-1.5,1.5);
            tr.vx=e.vx+rand(-4.5,4.5); tr.vy=e.vy+rand(-6,6); tr.vz=e.vz+rand(-4.5,4.5);
            tr.w=rand(.9,1.35)*far; tr.ln=rand(3,4.8)*far;
          }
          e.t += e.iv; if (--e.n <= 0) e.cd = rand(1.3, 3.8);
        }
      } else if (active && (e.cd -= dt) <= 0) {
        const sd = random() < .82 ? -1 : 1, ax = rand(42, 205);
        e.gx=sd*ax; e.gz=rand(-185,-35); e.n=floor(rand(6,12)); e.iv=rand(.085,.135);
        e.t=0; e.vy=rand(135,182); e.vx=-sd*rand(-20,min(26,max(0,(ax-24)*.65))); e.vz=rand(-22,22);
      }
    }
    const drag = exp(-.18*dt);
    for (const tr of tracers) {
      if (!tr.on) continue;
      if ((tr.a += dt) >= tr.l) { tr.on = 0; continue; }
      tr.vx *= drag; tr.vy = tr.vy*drag - 26*dt; tr.vz *= drag;
      const vz = tr.vz + AIR; tr.x += tr.vx*dt; tr.y += tr.vy*dt; tr.z += vz*dt;
      if (tr.y < GY - 5 || tr.x*tr.x + tr.y*tr.y + tr.z*tr.z > 375*375) { tr.on = 0; continue; }
      const u = tr.a/tr.l, i = sstep(0, .08, u)*(1 - sstep(.32, 1, u))*aF;
      if (i >= .005) put(tr.x, tr.y, tr.z, tr.w, 2.85, .68, .13, i, -tr.ln, tr.vx, tr.vy, vz);
    }
    flush(smoke, sN); flush(add, aN);
  }

  ctx.flakFx = {
    setActive(on) { if (on) { ever = active = true; mF = 1; root.visible = true; } else active = false; },
    burst(strength = 1) { if (ever && (active || mF > .02)) { root.visible = true; spawnBurst(strength, false); } },
  };

  return {
    update(dt, t) {
      if (!root.visible) return;
      const step = clamp(dt, 0, .1);
      if (active) {
        mF = 1; aF = min(1, aF + step/1.2);
        if ((nextB -= step) <= 0) { spawnBurst(rand(.42, .98), true); nextB = random() < .25 ? rand(.18, .38) : rand(.6, 1.55); }
      } else {
        mF = max(0, mF - step/3); aF = max(0, aF - step/3);
        if (mF <= 0 && aF <= 0) {
          for (const b of bursts) b.on = 0; for (const tr of tracers) tr.on = 0; for (const e of emits) e.n = 0;
          flush(smoke, 0); flush(add, 0); root.visible = false; return;
        }
      }
      stepAll(step, t);
    },
  };
}
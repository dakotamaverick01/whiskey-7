// Far broken moonlit cloud deck + 1:45-2:04 fog bank + close window wisps (NEON-060).
// Budget: 1-2 draw calls at cruise, 2 in bank (fog shell + wisps), 0 over land/flak.
import { makeRng, SPEED } from './outside-shared.js';

const DECK_Y = -120.0;
const BANK_IN_0 = 105.0, BANK_IN_1 = 108.0;
const BANK_OUT_0 = 120.0, BANK_OUT_1 = 124.0;
const DECK_END_0 = 116.0, DECK_END_1 = 127.0;

const wrap1 = (x) => ((x % 1) + 1) % 1;
const smooth = (e0, e1, x) => {
  const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return u * u * (3 - 2 * u);
};
const TM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

// 256x256 seamless periodic cloud noise: R=macro fBm, G=medium billows, BA=height gradients.
function buildDeckTexture(THREE) {
  const N = 256, mask = N - 1, total = N * N, rand = makeRng(440606);
  const mkG = (sz) => { const g = new Float32Array(sz * sz); for (let i = 0; i < g.length; i++) g[i] = rand(); return g; };
  const smp = (g, sz, u, v) => {
    const x = u * sz, y = v * sz, xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % sz) + sz) % sz, y0 = ((yi % sz) + sz) % sz, x1 = (x0 + 1) % sz, y1 = (y0 + 1) % sz;
    return (g[y0 * sz + x0] + (g[y0 * sz + x1] - g[y0 * sz + x0]) * ux) * (1 - uy)
         + (g[y1 * sz + x0] + (g[y1 * sz + x1] - g[y1 * sz + x0]) * ux) * uy;
  };
  const g4 = mkG(4), g8 = mkG(8), g16 = mkG(16), g32 = mkG(32);
  const w4 = mkG(4), w8 = mkG(8), d8 = mkG(8), d16 = mkG(16), d32 = mkG(32);
  const macro = new Float32Array(total), detail = new Float32Array(total);
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N, i = y * N + x;
      const wx = (smp(w4, 4, u, v) - 0.5) * 0.16 + (smp(w8, 8, u + 0.31, v + 0.17) - 0.5) * 0.07;
      const wy = (smp(w4, 4, u + 0.53, v + 0.29) - 0.5) * 0.16 + (smp(w8, 8, u + 0.11, v + 0.67) - 0.5) * 0.07;
      const mu = u + wx, mv = v + wy;
      macro[i] = smp(g4, 4, mu, mv) * 0.48 + smp(g8, 8, mu + 0.19, mv + 0.43) * 0.30
               + smp(g16, 16, mu + 0.61, mv + 0.23) * 0.15 + smp(g32, 32, mu + 0.37, mv + 0.71) * 0.07;
      detail[i] = smp(d8, 8, u + wy * 0.55, v - wx * 0.55) * 0.46
                + smp(d16, 16, u + 0.41, v + 0.13) * 0.34 + smp(d32, 32, u + 0.73, v + 0.59) * 0.20;
    }
  }
  const data = new Uint8Array(total * 4);
  for (let y = 0; y < N; y++) {
    const ym = ((y - 2) & mask) * N, yp = ((y + 2) & mask) * N, row = y * N;
    for (let x = 0; x < N; x++) {
      const i = row + x, o = i * 4;
      const hL = macro[row + ((x - 2) & mask)] * 0.62 + detail[row + ((x - 2) & mask)] * 0.38;
      const hR = macro[row + ((x + 2) & mask)] * 0.62 + detail[row + ((x + 2) & mask)] * 0.38;
      const hD = macro[ym + x] * 0.62 + detail[ym + x] * 0.38;
      const hU = macro[yp + x] * 0.62 + detail[yp + x] * 0.38;
      data[o] = Math.max(0, Math.min(255, Math.round(macro[i] * 255)));
      data[o + 1] = Math.max(0, Math.min(255, Math.round(detail[i] * 255)));
      data[o + 2] = Math.max(0, Math.min(255, Math.round(128 + (hR - hL) * 4.6 * 127)));
      data[o + 3] = Math.max(0, Math.min(255, Math.round(128 + (hU - hD) * 4.6 * 127)));
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Three incommensurate scales & angles break up all visible repetition.
const S0 = 2380.0, C0 = 0.5446, N0 = 0.8387; //  57 deg: domain warp & regional clearings
const S1 = 890.0, C1 = 0.9336, N1 = 0.3584;  //  21 deg: macro broken sheet
const S2 = 275.0, C2 = 0.7547, N2 = -0.6561; // -41 deg: medium cumulus billows

const WORLD_VS = `varying vec3 vWP;
void main(){vec4 wp=modelMatrix*vec4(position,1.0);vWP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`;

const DECK_FS = `uniform sampler2D uTex;uniform vec3 uMoonDir;
uniform vec2 uScroll0,uScroll1,uScroll2;uniform float uCoverage;varying vec3 vWP;
vec2 rUV(vec2 p,float c,float s,float invS,vec2 sc){return vec2(c*p.x-s*p.y,s*p.x+c*p.y)*invS-sc;}
vec2 rG(vec2 ba,float c,float s){vec2 g=(ba-.5)*2.0;return vec2(c*g.x+s*g.y,-s*g.x+c*g.y);}
void main(){
vec3 rd=normalize(vWP-cameraPosition);if(rd.y>=-.002)discard;
float alt=max(20.0,cameraPosition.y-(${DECK_Y.toFixed(1)})),tHit=alt/(-rd.y);
vec2 p=cameraPosition.xz+rd.xz*tHit;
vec4 t0=texture2D(uTex,rUV(p,${C0},${N0},${(1 / S0).toFixed(7)},uScroll0));
vec2 warp=(t0.ba-.5)*195.0,pw=p+warp;
vec4 t1=texture2D(uTex,rUV(pw,${C1},${N1},${(1 / S1).toFixed(7)},uScroll1));
vec4 t2=texture2D(uTex,rUV(pw-warp*.45,${C2},${N2},${(1 / S2).toFixed(7)},uScroll2));
float mMod=(t0.r-.5)*.24,field=t1.r*.58+t2.g*.30+t1.g*.12+mMod;
float eS=mix(.055,.13,1.0-exp(-tHit*.00048)),th=mix(.93,.49,uCoverage);
float dens=smoothstep(th-eS,th+.14,field);if(dens<.004)discard;
// Directional height sample toward moon for real cloud-top self-shadowing depth.
vec2 ms=uMoonDir.xz*44.0;
float fM=texture2D(uTex,rUV(pw+ms,${C1},${N1},${(1 / S1).toFixed(7)},uScroll1)).r*.65
        +texture2D(uTex,rUV(pw+ms*.65,${C2},${N2},${(1 / S2).toFixed(7)},uScroll2)).g*.35+mMod;
float selfS=smoothstep(-.18,.22,field-fM);
float fAt=exp(-tHit*.00038);
vec2 sl=(rG(t1.ba,${C1},${N1})*.62+rG(t2.ba,${C2},${N2})*.42)*fAt;
vec3 N=normalize(vec3(-sl.x,1.0,-sl.y));
float ndl=max(dot(N,uMoonDir),0.0),az=pow(max(dot(normalize(rd.xz),normalize(uMoonDir.xz)),0.0),2.2);
float topM=smoothstep(.16,.86,dens);
float mC=smoothstep(.10,.68,ndl)*(.35+.65*selfS)*(.50+.50*az);
vec3 col=mix(vec3(.004,.007,.014),vec3(.015,.023,.038),topM*(.45+.55*selfS));
col=mix(col,vec3(.046,.064,.094),mC*(.35+.65*topM));
float rim=(1.0-topM)*smoothstep(.04,.52,dens)*smoothstep(.18,.72,ndl);
col+=vec3(.026,.036,.054)*rim*(.45+.55*az);
float dH=1.0-exp(-tHit*.00044);
col=mix(col,mix(vec3(.011,.018,.031),vec3(.028,.040,.060),az*.55),dH*.72);
float a=clamp(dens*.96*smoothstep(.002,.068,-rd.y)*smoothstep(0.0,.25,uCoverage),0.0,.96);
gl_FragColor=vec4(col,a);` + TM;

const BANK_FS = `uniform sampler2D uTex;uniform vec3 uMoonDir;uniform float uBank,uTime;varying vec3 vWP;
void main(){
vec3 rd=normalize(vWP-cameraPosition);
vec2 uv1=rd.zy*vec2(.55,.85)+vec2(-uTime*.075,uTime*.014);
vec2 uv2=vec2(rd.x+rd.z*.65,rd.y-rd.z*.30)*.78+vec2(-uTime*.125,-uTime*.018);
float dr=texture2D(uTex,uv1).r*.58+texture2D(uTex,uv2).g*.42;
vec3 col=vec3(.048,.058,.074)*mix(.76,1.24,dr);
float mD=max(dot(rd,uMoonDir),0.0);
col+=vec3(.085,.100,.125)*(pow(mD,6.0)*.045+pow(mD,22.0)*.038);
float exL=pow(max(dot(rd,normalize(vec3(-.55,-.05,-.83))),0.0),10.0);
float exR=pow(max(dot(rd,normalize(vec3( .55,-.05,-.83))),0.0),10.0);
col+=vec3(.042,.018,.006)*(exL+exR)*(.7+.6*dr);
gl_FragColor=vec4(col,clamp(uBank*(.97+.025*dr),0.0,.995));` + TM;

const WISP_VS = `attribute vec4 aPS,aSh;varying vec2 vU;varying vec3 vWP;varying float vA,vS;
void main(){
vU=uv;vA=aPS.w;vS=aSh.z;
if(vA<.003){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}
vec3 cR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
float ca=cos(aSh.w),sa=sin(aSh.w);
vec2 lp=vec2(position.x*aSh.x,position.y*aSh.y),rp=vec2(lp.x*ca-lp.y*sa,lp.x*sa+lp.y*ca);
vec3 wp=aPS.xyz+cR*rp.x+cU*rp.y;vWP=wp;vA*=smoothstep(5.0,9.0,length(aPS.xyz-cameraPosition));
gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.0);}`;

const WISP_FS = `uniform sampler2D uTex;uniform vec3 uMoonDir;uniform float uTime;
varying vec2 vU;varying vec3 vWP;varying float vA,vS;
void main(){
vec2 d=(vU-.5)*2.0;float r2=dot(d,d);if(r2>=1.0)discard;float r=sqrt(r2);
float n1=texture2D(uTex,vU*vec2(.75,1.15)+vec2(vS*.37,vS*.61)).r;
float n2=texture2D(uTex,vU*vec2(1.45,1.85)+vec2(vS*.83-uTime*.08,vS*.29)).g;
float a=smoothstep(.96,.22,r)*smoothstep(.24,.78,n1*.62+n2*.38+(1.0-r)*.32)*vA;
if(a<.004)discard;
vec3 vd=normalize(vWP-cameraPosition);
float mG=.55+.45*max(dot(vd,uMoonDir),0.0);
vec3 col=vec3(.135,.165,.215)*mG*(.74+.40*vU.y)*(.76+.48*n2);
float dL=length(vWP-vec3(-2.3,.3,-4.6)),dR=length(vWP-vec3(2.3,.3,-4.6));
float exP=exp(-dL*dL*.020)+exp(-dR*dR*.020);
col+=vec3(.36,.14,.042)*exP*(.86+.14*sin(uTime*22.0+vS*10.0));
gl_FragColor=vec4(col,a);` + TM;

export function buildClouds(THREE, moonDir) {
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const isStory = params?.has('story') ?? false;
  const isBench = params?.has('bench') ?? false;
  let storyT = isStory ? (Number(params.get('t')) || 0) : 0;

  const tex = buildDeckTexture(THREE);

  const deckGeo = new THREE.SphereGeometry(360, 24, 10, 0, Math.PI * 2, Math.PI * 0.49, Math.PI * 0.51);
  const deckU = {
    uTex: { value: tex }, uMoonDir: { value: moonDir },
    uScroll0: { value: new THREE.Vector2() },
    uScroll1: { value: new THREE.Vector2() },
    uScroll2: { value: new THREE.Vector2() },
    uCoverage: { value: 1.0 },
  };
  const deckMesh = new THREE.Mesh(deckGeo, new THREE.ShaderMaterial({
    uniforms: deckU, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: WORLD_VS, fragmentShader: DECK_FS,
  }));
  deckMesh.frustumCulled = false;
  deckMesh.renderOrder = -10;

  const bankGeo = new THREE.SphereGeometry(22, 20, 12);
  const bankU = { uTex: { value: tex }, uMoonDir: { value: moonDir }, uBank: { value: 0 }, uTime: { value: 0 } };
  const bankMesh = new THREE.Mesh(bankGeo, new THREE.ShaderMaterial({
    uniforms: bankU, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: WORLD_VS, fragmentShader: BANK_FS,
  }));
  bankMesh.frustumCulled = false;
  bankMesh.renderOrder = -2;
  bankMesh.visible = false;

  // Close window wisps: 10 instanced soft billboards rushing past outside both cabin sides.
  const WISP_N = 10, wRand = makeRng(6061944);
  const wB = new THREE.PlaneGeometry(1, 1), wGeo = new THREE.InstancedBufferGeometry();
  wGeo.index = wB.index; wGeo.attributes.position = wB.attributes.position; wGeo.attributes.uv = wB.attributes.uv;
  wGeo.instanceCount = WISP_N;
  const wPos = new Float32Array(WISP_N * 4), wShp = new Float32Array(WISP_N * 4);
  const wisps = Array.from({ length: WISP_N }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    wShp[i * 4] = 6.5 + wRand() * 5.0;
    wShp[i * 4 + 1] = 3.0 + wRand() * 2.6;
    wShp[i * 4 + 2] = wRand() * 10.0;
    wShp[i * 4 + 3] = (wRand() - 0.5) * 0.45;
    return {
      x: side * (5.5 + wRand() * 3.6),   // was 2.8+: at the open door a 6-11 m billboard filled the view (the owner: flicker) y: 0.2 + wRand() * 2.0,
      phase: i / WISP_N + wRand() * 0.08, speed: SPEED * (0.88 + wRand() * 0.24),
      cruiseSlot: i < 2,
    };
  });
  const wPosAttr = new THREE.InstancedBufferAttribute(wPos, 4);
  wPosAttr.setUsage(THREE.DynamicDrawUsage);
  wGeo.setAttribute('aPS', wPosAttr);
  wGeo.setAttribute('aSh', new THREE.InstancedBufferAttribute(wShp, 4));
  const wispU = { uTex: { value: tex }, uMoonDir: { value: moonDir }, uTime: { value: 0 } };
  const wispMesh = new THREE.Mesh(wGeo, new THREE.ShaderMaterial({
    uniforms: wispU, transparent: true, depthWrite: false, fog: false,
    vertexShader: WISP_VS, fragmentShader: WISP_FS,
  }));
  wispMesh.frustumCulled = false;
  wispMesh.renderOrder = -1;

  const group = new THREE.Group();
  group.name = 'clouds';
  group.add(deckMesh, bankMesh, wispMesh);

  const camPos = new THREE.Vector3();
  let dist = storyT * SPEED;

  const api = {
    mesh: group, bank: 0, spread: 0,
    update(dt, t, ctx) {
      if (isStory && ctx?.started && !isBench) storyT += dt;
      dist += SPEED * dt;

      deckU.uScroll0.value.set(wrap1((-N0 * dist) / S0), wrap1((C0 * dist) / S0));
      deckU.uScroll1.value.set(wrap1((-N1 * dist) / S1), wrap1((C1 * dist) / S1));
      deckU.uScroll2.value.set(wrap1((-N2 * dist) / S2), wrap1((C2 * dist) / S2));

      let bank = 0, cov = 1, spread = 0, wispCloud = 0, overLand = false;
      if (isStory) {
        bank = smooth(BANK_IN_0, BANK_IN_1, storyT) * (1 - smooth(BANK_OUT_0, BANK_OUT_1, storyT));
        cov = 1 - smooth(DECK_END_0, DECK_END_1, storyT);
        spread = smooth(BANK_IN_1 + 2, BANK_OUT_0, storyT);
        wispCloud = smooth(103.0, 105.5, storyT) * (1 - smooth(125.0, DECK_END_1, storyT));
        overLand = storyT >= DECK_END_1;
      }

      api.bank = bank; api.spread = spread;
      deckU.uCoverage.value = cov;
      deckMesh.visible = cov > 0.002 && bank < 0.995;

      const simT = (isStory ? storyT : t) || 0;
      bankU.uBank.value = bank; bankU.uTime.value = simT;
      bankMesh.visible = bank > 0.002;
      if (bankMesh.visible && ctx?.camera) {
        ctx.camera.getWorldPosition(camPos);
        bankMesh.position.copy(camPos);
      }

      wispU.uTime.value = simT;
      let anyWisp = false;
      if (!overLand) {
        for (let i = 0; i < WISP_N; i++) {
          const w = wisps[i], k = i * 4;
          if (wispCloud > 0.01) {
            const cyc = (simT * (w.speed / 60.0) + w.phase) % 1.0;
            const env = smooth(0.0, 0.14, cyc) * (1.0 - smooth(0.84, 1.0, cyc));
            const alpha = env * wispCloud * (bank > 0.5 ? 0.44 : 0.62);
            wPos[k] = w.x; wPos[k + 1] = w.y + Math.sin(simT * 0.7 + i) * 0.4;
            wPos[k + 2] = -34.0 + cyc * 60.0; wPos[k + 3] = alpha;
            if (alpha > 0.005) anyWisp = true;
          } else if (w.cruiseSlot) {
            const cyc = ((simT + w.phase * 12.0) % 12.0) / 12.0;
            if (cyc < 0.095) {
              const u = cyc / 0.095;
              wPos[k] = w.x; wPos[k + 1] = w.y; wPos[k + 2] = -34.0 + u * 60.0;
              wPos[k + 3] = smooth(0.0, 0.18, u) * (1.0 - smooth(0.82, 1.0, u)) * 0.28 * cov;
              anyWisp = true;
            } else wPos[k + 3] = 0;
          } else wPos[k + 3] = 0;
        }
        wPosAttr.needsUpdate = true;
      }
      wispMesh.visible = anyWisp && !overLand;
    },
  };
  return api;
}

// Whiskey 7's own wing, engine nacelles, spinning propeller discs and exhaust flames (NEON-016).
// Added to ctx.plane so it rolls and bucks with the cabin. Budget: 3 draw calls, ~4.5k tris, 1x512 tex.
import { MOON_RAW } from './outside-shared.js';

const NAC_X = 2.9, NAC_Y = -0.18, PROP_Z = -5.70, PROP_R = 1.75;
const EX_X = 2.26, EX_Y = 0.30, EX_Z = -4.56;

// Wing planform: center under cabin floor (|x| <= 3.4, chord 4.3 m, top at y = -0.10),
// swept tapered outer wing with ~5.5 deg dihedral and rounded tips (span ~29.1 m).
function wingSec(x) {
  const ax = Math.abs(x);
  if (ax <= 3.4) return { y: -0.46, zl: -4.55, zt: -0.25, tr: 0.145 };
  if (ax <= 14.05) {
    const u = (ax - 3.4) / 10.65;
    return { y: -0.46 + (ax - 3.4) * 0.096, zl: -4.55 + u * 2.70, zt: -0.25 + u * 0.20, tr: 0.145 - u * 0.03 };
  }
  const u = Math.min(1, (ax - 14.05) / 0.50), k = Math.sqrt(Math.max(0.01, 1 - u * u));
  return { y: -0.46 + (ax - 3.4) * 0.096, zl: -0.95 - 0.90 * k, zt: -0.95 + 0.90 * k, tr: 0.115 * (0.25 + 0.75 * k) };
}

function airfoilRing(x) {
  const { y, zl, zt, tr } = wingSec(x), c = zt - zl, n = 12, r = [];
  const pt = (u, s) => [x, y + (0.024 * Math.sin(Math.PI * u) + s * 5 * tr * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1015 * u * u * u * u)) * c, zl + u * c];
  for (let i = 0; i <= n; i++) r.push(pt(0.5 * (1 - Math.cos((Math.PI * i) / n)), 1));
  for (let i = n - 1; i >= 1; i--) r.push(pt(0.5 * (1 - Math.cos((Math.PI * i) / n)), -1));
  return r;
}

function mkGeo(THREE, pos, idx, extra) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (extra) for (const [k, v, n] of extra) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  g.setIndex(idx);
  return g;
}

function buildLoftedWing(THREE) {
  const xs = [-14.55, -14.48, -14.32, -14.05, -12.8, -10.6, -8.4, -6.6, -4.3, -3.4, -2.9, -1.2, 0,
    1.2, 2.9, 3.4, 4.3, 6.6, 8.4, 10.6, 12.8, 14.05, 14.32, 14.48, 14.55];
  const rings = xs.map(airfoilRing), m = rings[0].length, k = rings.length, pos = [], idx = [];
  for (let s = 0; s < k; s++) for (let i = 0; i < m; i++) pos.push(...rings[s][i]);
  for (let s = 0; s < k - 1; s++) for (let i = 0; i < m; i++) {
    const j = (i + 1) % m, a = s * m + i, b = s * m + j, c = a + m, d = b + m;
    idx.push(a, c, b, b, c, d);
  }
  for (const end of [0, k - 1]) {
    const ci = pos.length / 3, base = end * m;
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < m; i++) { cx += rings[end][i][0]; cy += rings[end][i][1]; cz += rings[end][i][2]; }
    pos.push(cx / m, cy / m, cz / m);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; idx.push(...(end ? [ci, base + j, base + i] : [ci, base + i, base + j])); }
  }
  const geo = mkGeo(THREE, pos, idx);
  geo.computeVertexNormals();
  if (geo.attributes.normal.getY(Math.floor(k / 2) * m + 6) < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    geo.setIndex(idx); geo.computeVertexNormals();
  }
  return geo;
}

function mergeParts(THREE, items) {
  const parts = []; let total = 0;
  for (const { geo, part } of items) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    parts.push({ g, orig: geo, part }); total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), norm = new Float32Array(total * 3), pa = new Float32Array(total);
  let off = 0;
  for (const { g, orig, part } of parts) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, off * 3); norm.set(g.attributes.normal.array, off * 3);
    pa.fill(part, off, off + c); off += c;
    if (g !== orig) g.dispose(); orig.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('aPart', new THREE.BufferAttribute(pa, 1));
  return out;
}

function buildAirframe(THREE) {
  const items = [{ geo: buildLoftedWing(THREE), part: 0 }];
  const v2 = (a) => a.map(([r, z]) => new THREE.Vector2(r, z));
  const nacPts = v2([[0.01, -5.34], [0.46, -5.34], [0.48, -5.50], [0.58, -5.56], [0.68, -5.50], [0.72, -5.32],
    [0.72, -4.74], [0.745, -4.68], [0.715, -4.44], [0.65, -4.40], [0.64, -3.90], [0.58, -3.00],
    [0.46, -2.05], [0.27, -1.25], [0.06, -0.75], [0.01, -0.65]]);
  const hubPts = v2([[0.01, -5.94], [0.09, -5.91], [0.16, -5.82], [0.19, -5.68], [0.18, -5.34], [0.01, -5.34]]);
  for (const s of [-1, 1]) {
    for (const [geo, part, x, y, z] of [
      [new THREE.LatheGeometry(nacPts, 28), 1, s * NAC_X, NAC_Y, 0],
      [new THREE.LatheGeometry(hubPts, 16), 2, s * NAC_X, NAC_Y, 0],
      [new THREE.CylinderGeometry(0.068, 0.08, 0.34, 10), 2, s * EX_X, EX_Y, EX_Z - 0.14],
    ]) { geo.rotateX(Math.PI / 2); geo.translate(x, y, z); items.push({ geo, part }); }
  }
  return mergeParts(THREE, items);
}

// 512x512 soft spinning three-blade propeller disc texture.
function buildPropTex(THREE) {
  const N = 512, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    const dy = (y / (N - 1)) * 2 - 1;
    for (let x = 0; x < N; x++) {
      const dx = (x / (N - 1)) * 2 - 1, r = Math.hypot(dx, dy), i = (y * N + x) * 4;
      if (r >= 0.995 || r <= 0.08) continue;
      const ang = Math.atan2(dy, dx), lobe = 0.5 + 0.5 * Math.cos(3 * ang + r * 0.55);
      const str = Math.pow(lobe, 2.1) * 0.8 + Math.pow(0.5 + 0.5 * Math.cos(6 * ang - r * 0.4), 3) * 0.2;
      const rng = 0.88 + 0.12 * Math.sin(r * 42);
      const env = Math.min(1, Math.max(0, (r - 0.09) / 0.1)) * Math.min(1, Math.max(0, (0.985 - r) / 0.06));
      const tip = r > 0.88 && r < 0.965 ? Math.sin(((r - 0.88) / 0.085) * Math.PI) : 0;
      const a = (0.16 + 0.34 * str) * rng * env * (1 - 0.28 * r * r) + tip * 0.22 * env;
      d[i] = Math.min(255, Math.round((0.55 + 0.45 * str) * rng * 255));
      d[i + 1] = Math.min(255, Math.round(tip * 255));
      d[i + 2] = Math.min(255, Math.round(str * 255));
      d[i + 3] = Math.min(255, Math.round(Math.min(1, a) * 255));
    }
  }
  const tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
  return tex;
}

function buildPropGeo(THREE) {
  const pos = [], uv = [], sa = [], idx = [];
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1, b = s * 4;
    for (const [ux, uy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(side * NAC_X + ux * PROP_R, NAC_Y + uy * PROP_R, PROP_Z); uv.push(ux, uy); sa.push(side);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return mkGeo(THREE, pos, idx, [['uv', uv, 2], ['aSide', sa, 1]]);
}

function buildFlameGeo(THREE) {
  const pos = [], uv = [], sa = [], idx = [], hw = 0.095, len = 0.58, segs = 4;
  let vb = 0;
  for (const side of [-1, 1]) for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    const dx = Math.cos(a) * hw, dy = Math.sin(a) * hw;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, z = EX_Z + u * len;
      pos.push(side * EX_X - dx, EX_Y - dy, z, side * EX_X + dx, EX_Y + dy, z);
      uv.push(u, -1, u, 1); sa.push(side, side);
    }
    for (let i = 0; i < segs; i++) { const a0 = vb + i * 2; idx.push(a0, a0 + 2, a0 + 1, a0 + 1, a0 + 2, a0 + 3); }
    vb += (segs + 1) * 2;
  }
  return mkGeo(THREE, pos, idx, [['uv', uv, 2], ['aSide', sa, 1]]);
}

export function buildWing(ctx) {
  const { THREE } = ctx, group = new THREE.Group();
  group.name = 'our-wing';
  const moonDir = new THREE.Vector3(...MOON_RAW).normalize(), tmpM = new THREE.Vector3();

  // 1. Wing + nacelles + prop hubs (1 draw call).
  const airU = { uMoonDir: { value: moonDir }, uExGlow: { value: new THREE.Vector2(1, 1) }, uIntensity: { value: 1 } };
  const airMat = new THREE.ShaderMaterial({
    uniforms: airU, fog: false,
    vertexShader: `attribute float aPart; varying vec3 vLP,vLN,vWP,vWN; varying float vPart;
void main(){vLP=position;vLN=normalize(normal);vPart=aPart;vec4 wp=modelMatrix*vec4(position,1.0);
vWP=wp.xyz;vWN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `uniform vec3 uMoonDir; uniform vec2 uExGlow; uniform float uIntensity;
varying vec3 vLP,vLN,vWP,vWN; varying float vPart;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
vec3 N=normalize(vWN),V=normalize(cameraPosition-vWP),H=normalize(uMoonDir+V);
float ax=abs(vLP.x),z=vLP.z,top=smoothstep(-0.15,0.35,vLN.y),uO=clamp((ax-3.4)/10.65,0.,1.);
float uC=clamp((z-mix(-4.55,-1.85,uO))/max(0.4,mix(4.3,1.8,uO)),0.,1.);
vec3 alb=mix(vec3(0.072,0.080,0.092),vec3(0.058,0.066,0.044),top);
float dark=1.,rSpec=24.,sScale=0.08;
if(vPart<0.5){
 if(ax>=4.30&&ax<=6.60){
  float w=1.-mod(floor((ax-4.30)/0.46),2.),wr=0.94+0.06*h21(floor(vLP.xz*18.));
  alb=mix(alb,mix(vec3(0.012,0.014,0.016),vec3(0.38,0.40,0.38)*wr,w),smoothstep(4.30,4.32,ax)*smoothstep(6.60,6.58,ax));
 }
 float rib=1.-smoothstep(0.012,0.028,abs(fract(ax*0.85)-0.5));
 float sp=(1.-smoothstep(0.008,0.02,abs(uC-0.28)))+(1.-smoothstep(0.008,0.02,abs(uC-0.54)));
 float isF=step(ax,7.2)*step(3.5,ax),isA=step(7.2,ax)*step(ax,13.6);
 float hg=(isF+isA)*(1.-smoothstep(0.006,0.018,abs(uC-mix(0.76,0.74,isA))));
 float bk=(1.-smoothstep(0.02,0.05,abs(ax-7.2))*smoothstep(0.02,0.05,abs(ax-13.6)))*step(0.72,uC);
 dark-=rib*0.14+sp*0.16+hg*0.36+bk*0.34;
 float ld=smoothstep(0.32,0.,uC); sScale=0.06+0.14*ld; rSpec=mix(18.,34.,ld);
}else if(vPart<1.5){
 alb=mix(vec3(0.050,0.056,0.058),vec3(0.062,0.070,0.052),top);
 float rg=(1.-smoothstep(0.015,0.04,abs(z+4.68)))*0.32+(1.-smoothstep(0.015,0.04,abs(z+5.32)))*0.20;
 float an=atan(vLP.y-(${NAC_Y.toFixed(2)}),ax-${NAC_X.toFixed(2)});
 float sl=step(-4.69,z)*step(z,-4.40)*(1.-smoothstep(0.06,0.14,abs(fract(an*2.55)-0.5)));
 dark-=rg+sl*0.28; sScale=0.16*smoothstep(-2.4,-5.4,z)+0.06; rSpec=28.;
}else{alb=vec3(0.036,0.040,0.045);sScale=0.22;rSpec=40.;}
alb*=clamp(dark,0.42,1.);
float ndl=max(0.,(dot(N,uMoonDir)+0.22)/1.22),sh=pow(max(dot(N,H),0.),rSpec)*(0.35+0.65*top);
float rim=pow(1.-max(dot(N,V),0.),3.2)*(0.25+0.75*ndl);
vec3 col=alb*(mix(vec3(0.008,0.012,0.020),vec3(0.040,0.054,0.076),top)+vec3(0.56,0.68,0.88)*ndl*0.62);
col+=vec3(0.18,0.23,0.32)*sh*sScale+vec3(0.045,0.062,0.090)*rim;
float sgn=vLP.x<0.?-1.:1.,gK=vLP.x<0.?uExGlow.x:uExGlow.y;
vec3 toE=vec3(sgn*${EX_X.toFixed(2)},${EX_Y.toFixed(2)},${(EX_Z + 0.35).toFixed(2)})-vLP;
float dE=length(toE),att=smoothstep(3.8,0.15,dE)/(1.+dE*dE*1.15);
float fac=max(0.,dot(vLN,normalize(toE))*0.72+0.28)*smoothstep(-5.0,-4.2,z);
col+=(alb*2.2+vec3(0.065,0.024,0.006))*vec3(1.55,0.52,0.09)*att*fac*gK*(0.70+0.25*min(uIntensity,3.5));
col=mix(col,vec3(0.016,0.024,0.040),(1.-exp(-length(vWP-cameraPosition)*0.008))*0.35);
gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });

  // 2. Spinning propeller discs (1 draw call, 1x512 procedural texture).
  const propU = { uTex: { value: buildPropTex(THREE) }, uAngle: { value: new THREE.Vector2(0, 1.9) }, uExGlow: airU.uExGlow, uThrob: { value: 1 } };
  const propMat = new THREE.ShaderMaterial({
    uniforms: propU, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: `attribute float aSide; varying vec2 vUv; varying float vSide;
void main(){vUv=uv;vSide=aSide;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D uTex; uniform vec2 uAngle,uExGlow; uniform float uThrob;
varying vec2 vUv; varying float vSide;
void main(){
float a=vSide<0.?uAngle.x:uAngle.y,c=cos(a),s=sin(a);
vec4 t=texture2D(uTex,vec2(c*vUv.x-s*vUv.y,s*vUv.x+c*vUv.y)*0.5+0.5);
if(t.a<0.005)discard;
vec3 col=mix(vec3(0.20,0.23,0.28)*(0.65+0.55*t.r),vec3(0.34,0.29,0.14),t.g*0.65);
float inb=clamp(-vUv.x*vSide*0.6+0.4,0.,1.)*clamp(-vUv.y*0.5+0.5,0.,1.);
col+=vec3(0.22,0.08,0.01)*inb*(vSide<0.?uExGlow.x:uExGlow.y)*0.4;
gl_FragColor=vec4(col,t.a*uThrob);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });

  // 3. Flickering blue-orange exhaust flames (1 draw call, additive, blooms under Grade 1).
  const flameU = { uTime: { value: 0 }, uIntensity: { value: 1 }, uExGlow: airU.uExGlow };
  const flameMat = new THREE.ShaderMaterial({
    uniforms: flameU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `attribute float aSide; uniform float uTime,uIntensity; uniform vec2 uExGlow;
varying vec2 vUv; varying float vSide;
void main(){vUv=uv;vSide=aSide;vec3 p=position;
float u=uv.x,ph=aSide<0.?0.:4.7,g=aSide<0.?uExGlow.x:uExGlow.y,rg=clamp((uIntensity-1.)*0.35,0.,1.);
p.z+=(0.85+0.35*g+0.45*rg)*u*0.35; float fl=u*u*(0.025+0.055*rg);
p.y+=sin(uTime*54.+u*9.+ph)*fl; p.x+=cos(uTime*47.+u*7.5+ph)*fl*0.7;
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uTime,uIntensity; uniform vec2 uExGlow;
varying vec2 vUv; varying float vSide;
void main(){
float u=vUv.x,v=abs(vUv.y),ph=vSide<0.?0.:13.7,g=vSide<0.?uExGlow.x:uExGlow.y,rg=clamp((uIntensity-1.)*0.35,0.,1.);
float w=sin(u*14.-uTime*48.+ph)*0.5+sin(u*27.-uTime*73.+ph*1.7)*0.5;
float rad=smoothstep(mix(0.72,0.14,pow(u,0.75))*(1.+w*(0.18+0.26*rg)),0.,v);
float ax=smoothstep(0.,0.06,u)*smoothstep(1.,0.15,u+w*(0.10+0.16*rg));
float d=rad*ax; if(d<0.01)discard;
vec3 col=mix(vec3(0.55,1.05,2.30),vec3(1.25,0.70,0.30),smoothstep(0.22,0.60,u));
col=mix(col,vec3(0.9,0.45,0.12),smoothstep(0.55,0.95,u));
float core=1.+1.05*exp(-u*6.0)*smoothstep(0.45,0.,v);
gl_FragColor=vec4(col*d*core*(0.55+0.30*g),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const addM = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; group.add(o); };
  addM(buildAirframe(THREE), airMat);
  addM(buildPropGeo(THREE), propMat);
  addM(buildFlameGeo(THREE), flameMat);

  let angL = 0, angR = 1.9;
  return {
    group,
    update(dt, t) {
      const ml = ctx.lighting?.moon;
      if (ml?.position && ml?.target?.position) {
        tmpM.subVectors(ml.position, ml.target.position);
        if (tmpM.lengthSq() > 1e-4) moonDir.copy(tmpM).normalize();
      }
      const k = ctx.motion ? ctx.motion.intensity : 1, spd = 26 * (0.95 + 0.08 * Math.min(k, 3.5));
      angL = (angL + dt * spd) % 6.283185; angR = (angR - dt * spd * 1.03) % 6.283185;
      propU.uAngle.value.set(angL, angR);
      propU.uThrob.value = 1 + 0.06 * Math.sin(t * 21) * Math.min(k, 3.5);
      const rg = 0;
      const fL = 0.78 + 0.22 * Math.sin(t * 37.3) * Math.sin(t * 13.1 + 0.9) + rg * 0.34 * Math.sin(t * 61.7 + 2.1);
      const fR = 0.78 + 0.22 * Math.sin(t * 41.1 + 2.3) * Math.sin(t * 14.7 + 3.4) + rg * 0.34 * Math.sin(t * 58.3 + 0.5);
      airU.uExGlow.value.set(Math.max(0.25, fL), Math.max(0.25, fR));
      airU.uIntensity.value = flameU.uIntensity.value = 1;   // the owner 10 Dec: flak-sized flames read as an engine fire; exhaust stays cruise-sized
      flameU.uTime.value = t;
    },
  };
}

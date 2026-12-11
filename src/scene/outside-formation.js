// Formation (NEON-060): 8 moonlit C-47s trailing Whiskey 7 in a loose 9-ship "V of Vs",
// with invasion stripes, OD/Neutral-Grey paint, flak lighting, prop discs, formation lights & exhausts.
// Budget: 3 draw calls (hullMesh + child propMesh + lightMesh), ~38.6k tris, 0 textures.
import { makeRng } from './outside-shared.js';
import { buildC47Geometry } from './outside-formation-ship.js';

const { cos, sin, max } = Math;
const TM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

const HULL_VS = `varying vec3 vLP,vWP,vWN,vLN;varying vec2 vM;
void main(){
vLP=position;vLN=normal;vM=uv;vec4 lp=vec4(position,1.0);vec3 ln=normal;
#ifdef USE_INSTANCING
lp=instanceMatrix*lp;ln=mat3(instanceMatrix)*ln;
#endif
vec4 wp=modelMatrix*lp;vWP=wp.xyz;vWN=normalize(mat3(modelMatrix)*ln);
gl_Position=projectionMatrix*viewMatrix*wp;}`;

const HULL_FS = `uniform vec3 uMoonDir,uFlakCol,uFlakDir;uniform float uFade,uTime;
varying vec3 vLP,vWP,vWN,vLN;varying vec2 vM;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// 5-band D-Day invasion stripes: 3 white + 2 black (W-B-W-B-W), u in [0,1].
float stripeW(float u,float w){
float idx=u*5.0,f=fract(idx),b=floor(idx);
float e=1.0-mod(b,2.0),ne=1.0-mod(b+1.0,2.0),pe=1.0-mod(b-1.0,2.0);
float r=clamp(mix(mix(pe,e,smoothstep(0.0,w,f)),ne,smoothstep(1.0-w,1.0,f)),0.0,1.0);
return mix(r,.6,smoothstep(.25,.5,w));}
void main(){
vec3 N=normalize(vWN),LN=normalize(vLN),V=normalize(cameraPosition-vWP),H=normalize(uMoonDir+V);
float ndl=max(dot(N,uMoonDir),0.0),ndv=max(dot(N,V),0.0),ndh=max(dot(N,H),0.0);
float topM=smoothstep(-.18,.50,N.y),skyB=.44+.56*clamp(N.y*.5+.5,0.0,1.0),id=vM.x,ao=vM.y;
// Subtle panel grid + per-panel tone jitter.
vec2 pc=abs(vLP.x)>1.35?vec2(vLP.x*.72,vLP.z*.85):vec2(vLP.z*.68,vLP.y*1.15);
vec2 pf=fract(pc);
// Anti-shimmer (the owner 10 Dec): fade sub-pixel panel detail, hash noise and stripe edges by screen footprint.
float pxw=fwidth(pc.x)+fwidth(pc.y),dAA=1.0-smoothstep(.12,.45,pxw);
float pVar=mix(1.0,(.90+.20*h2(floor(pc)))*(.93+.07*smoothstep(0.0,.045,pf.x)*smoothstep(0.0,.045,pf.y)),dAA);
// USAAF Olive Drab 41 top + Neutral Grey 43 belly & wing undersides.
float wv=.07*sin(vLP.z*1.4)+.04*sin(vLP.x*2.1);
float bF=smoothstep(.02+wv,-.34+wv,vLP.y)*step(abs(vLP.x),1.32);
float bW=smoothstep(.08,-.24,LN.y)*step(1.28,abs(vLP.x));
float bT=smoothstep(.08,-.24,LN.y)*step(6.8,vLP.z)*step(.45,abs(vLP.x));
vec3 paint=mix(vec3(.062,.072,.048),vec3(.118,.128,.142),max(bF,max(bW,bT)))*pVar;
// D-Day invasion stripes (~60 cm each = 3.0 m total) on rear fuselage & inner wings.
float iF=smoothstep(2.00,2.08,vLP.z)*(1.0-smoothstep(5.00,5.08,vLP.z))*step(abs(vLP.x),1.32)*step(vLP.y,1.36);
float iW=smoothstep(3.60,3.68,abs(vLP.x))*(1.0-smoothstep(6.60,6.68,abs(vLP.x)))*step(vLP.z,1.45)*step(-3.15,vLP.z);
float sM=max(iF,iW)*step(id,.5);
float uS=iF>iW?clamp((vLP.z-2.04)/3.0,0.0,.999):clamp((abs(vLP.x)-3.64)/3.0,0.0,.999);
float gr=.88+.12*mix(.5,h2(floor(vLP.xz*2.5)),dAA)-.06*smoothstep(-2.0,.8,vLP.z)*iW;
vec3 alb=mix(paint,mix(vec3(.010,.012,.015),vec3(.56,.54,.49)*gr,stripeW(uS,clamp(fwidth(uS)*5.0*1.5,.05,.5))),sM);
if(id>.5&&id<1.5) alb=vec3(.012,.020,.032);
else if(id>=1.5&&id<2.5) alb=vec3(.015,.017,.021);
else if(id>=2.5) alb=vec3(.010,.016,.026);
// Moonlight + night sky + subtle underbelly bounce.
vec3 col=alb*(vec3(.018,.026,.042)*skyB*3.8+vec3(.74,.84,1.0)*(.34+.66*topM)*ndl*1.05
+vec3(.028,.038,.056)*smoothstep(.15,-.75,N.y))*ao;
// Warm flak-burst illumination (belly + burst-facing side + specular flash).
float fNdl=max(dot(N,uFlakDir),0.0),fUnd=.35+.65*smoothstep(.35,-.65,N.y);
col+=alb*uFlakCol*(.28*fUnd+.92*fNdl)*ao;
col+=uFlakCol*pow(max(dot(N,normalize(uFlakDir+V)),0.0),28.0)*.24*ao;
// Specular & Fresnel rim.
float gls=step(.5,id)*(1.0-step(1.5,id))+step(2.5,id)*.65;
float spB=pow(ndh,14.0)*.22*topM*(1.0-sM*.28);
float spT=pow(ndh,mix(46.0,mix(40.0,120.0,dAA),gls))*mix(.38*topM,.98,gls)*mix(.35,1.0,dAA);
col+=vec3(.72,.84,1.0)*(spB+spT)*(.28+.72*ndl)*ao;
float fres=pow(1.0-ndv,2.4),mS=.36+.64*smoothstep(-.25,.80,dot(N,uMoonDir));
col+=vec3(.105,.140,.195)*fres*mS*(.48+.52*skyB);
// Nacelle exhaust glow onto cowls & wing underside.
float exFl=.93+.07*sin(uTime*7.0+vWP.x*.3);
float dL=length(vLP-vec3(-2.58,-1.08,-2.60)),dR=length(vLP-vec3(2.58,-1.08,-2.60));
col+=vec3(.38,.13,.035)*exFl*(exp(-dL*dL*1.25)+exp(-dR*dR*1.25))*smoothstep(.35,-.65,N.y);
col=mix(col,vec3(.022,.034,.054),(1.0-exp(-length(vWP-cameraPosition)*.0022))*.48);
gl_FragColor=vec4(min(col,vec3(.27)),uFade);` + TM;   // under the bloom threshold (~0.30): half-res bloom made the ships shimmer (the owner 11 Dec, post=0 fixed it)

const PROP_VS = `varying vec2 vU;varying float vP;
void main(){vU=uv;vP=float(gl_InstanceID)*1.93;vec4 lp=vec4(position,1.0);
#ifdef USE_INSTANCING
lp=instanceMatrix*lp;
#endif
gl_Position=projectionMatrix*viewMatrix*modelMatrix*lp;}`;

const PROP_FS = `uniform float uTime,uFade;uniform vec3 uFlakCol;varying vec2 vU;varying float vP;
void main(){
vec2 p=(vU-.5)*2.0;float r=length(p);if(r>.99||r<.11)discard;
float ang=atan(p.y,p.x)+vP,bl=.5+.12*cos(3.0*ang+r*.45);   // static: spinning blades strobed at ~13 Hz (the owner: shimmer)
float env=smoothstep(.11,.22,r)*smoothstep(.99,.90,r);
float tip=smoothstep(.86,.92,r)*(1.0-smoothstep(.93,.98,r));
float a=((.11+.20*bl)*env+tip*.14)*uFade;if(a<.008)discard;
vec3 col=mix(vec3(.055,.072,.098),vec3(.24,.21,.11),tip*.72)*(.75+.55*bl)+uFlakCol*(.14+.18*bl)*env;
gl_FragColor=vec4(min(col,vec3(.27)),a);` + TM;

const LIGHT_VS = `attribute vec3 aCenter,aColor,aMeta;varying vec2 vU;varying vec3 vC,vM;varying float vD;
void main(){
vec3 cR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
float d=length(aCenter-cameraPosition),sz=aMeta.x*(.95+d*.0088);
vU=uv;vC=aColor;vM=aMeta;vD=d;
gl_Position=projectionMatrix*viewMatrix*vec4(aCenter+cR*(position.x*sz)+cU*(position.y*sz),1.0);}`;

const LIGHT_FS = `uniform float uTime,uFade;varying vec2 vU;varying vec3 vC,vM;varying float vD;
void main(){
float r=length(vU-.5)*2.0;if(r>1.0)discard;
bool ex=vM.y>.5;
float core=exp(-r*r*(ex?15.0:22.0)),halo=pow(max(1.0-r,0.0),3.2)*(ex?.28:.20),fl=1.0;
vec3 t=vC;
if(ex){fl=.95+.05*sin(uTime*6.0+vM.z)*sin(uTime*2.3+vM.z*1.7);t=mix(vC,vec3(2.2,2.5,4.0),exp(-r*r*36.0)*.55);}
else t=mix(vC,vec3(1.5,2.2,4.2),core*.45);
gl_FragColor=vec4(min(t*(core*.72+halo*1.1)*fl*uFade/(1.0+vD*.0020),vec3(.29)),1.0);   // was core*1.35: tiny HDR points sparkled in the half-res bloom` + TM;

export function buildFormation(THREE, moonDir) {
  // All 8 C-47s stay behind Whiskey 7 (z > 0) in a loose 9-ship "V of Vs" (GROK-002).
  const slots = [
    [-30, -1.2, 32], [32, 1.4, 34], [-70, -6.5, 86], [-112, -9.0, 126],
    [-34, -8.2, 122], [78, -3.5, 84], [42, -5.5, 124], [118, -6.5, 126],
  ];
  const rand = makeRng(10182);
  const ships = slots.map(([x, y, z]) => ({
    x, y, z,
    py: rand() * 6.28, fy: 0.24 + rand() * 0.16, ay: 1.3 + rand() * 1.1,
    px: rand() * 6.28, fx: 0.17 + rand() * 0.13, ax: 1.6 + rand() * 1.4,
    pz: rand() * 6.28, fz: 0.14 + rand() * 0.11, az: 2.0 + rand() * 1.8,
    pr: rand() * 6.28, fr: 0.26 + rand() * 0.18, ar: 0.048 + rand() * 0.036,
    p2: rand() * 6.28, f2: 0.58 + rand() * 0.34,
  }));

  const hullGeo = buildC47Geometry(THREE);
  const hullU = {
    uMoonDir: { value: moonDir },
    uFlakCol: { value: new THREE.Vector3(0, 0, 0) },
    uFlakDir: { value: new THREE.Vector3(-0.3, -0.7, 0.6).normalize() },
    uFade: { value: 1 },
    uTime: { value: 0 },
  };
  const hullMat = new THREE.ShaderMaterial({
    uniforms: hullU, fog: false, vertexShader: HULL_VS, fragmentShader: HULL_FS,
  });
  const hullMesh = new THREE.InstancedMesh(hullGeo, hullMat, ships.length);
  hullMesh.frustumCulled = false;

  // Translucent spinning propeller discs (16 quads, 1 draw call, child of hullMesh).
  const propGeo = new THREE.PlaneGeometry(3.5, 3.5);
  const propU = { uTime: { value: 0 }, uFade: { value: 1 }, uFlakCol: hullU.uFlakCol };
  const propMat = new THREE.ShaderMaterial({
    uniforms: propU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    fog: false, vertexShader: PROP_VS, fragmentShader: PROP_FS,
  });
  const propMesh = new THREE.InstancedMesh(propGeo, propMat, ships.length * 2);
  propMesh.frustumCulled = false;
  propMesh.renderOrder = -6;
  hullMesh.add(propMesh);

  // 7 dim blue dorsal/wingtip formation lights + 2 orange-blue engine exhausts per C-47.
  const lSpecs = [
    [0, 1.44, -2.8, 0], [0, 1.42, 0.8, 0], [0, 1.24, 3.85, 0],
    [-6.4, -0.18, -0.5, 0], [-14.2, 0.42, 0.25, 0],
    [6.4, -0.18, -0.5, 0], [14.2, 0.42, 0.25, 0],
    [-2.58, -1.10, -2.60, 1], [2.58, -1.10, -2.60, 1],
  ];
  const lN = ships.length * lSpecs.length;
  const lB = new THREE.PlaneGeometry(1, 1);
  const lGeo = new THREE.InstancedBufferGeometry();
  lGeo.index = lB.index;
  lGeo.attributes.position = lB.attributes.position;
  lGeo.attributes.uv = lB.attributes.uv;
  lGeo.instanceCount = lN;
  const lC = new Float32Array(lN * 3), lCol = new Float32Array(lN * 3), lM = new Float32Array(lN * 3);
  for (let i = 0; i < ships.length; i++) {
    for (let j = 0; j < lSpecs.length; j++) {
      const k = (i * lSpecs.length + j) * 3, ex = lSpecs[j][3] === 1;
      lCol[k] = ex ? 3.9 : 0.56; lCol[k + 1] = ex ? 1.45 : 1.48; lCol[k + 2] = ex ? 0.42 : 4.2;
      lM[k] = ex ? 0.76 : 0.44; lM[k + 1] = ex ? 1 : 0; lM[k + 2] = rand() * 62.8;
    }
  }
  const lCAttr = new THREE.InstancedBufferAttribute(lC, 3);
  lCAttr.setUsage(THREE.DynamicDrawUsage);
  lGeo.setAttribute('aCenter', lCAttr);
  lGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(lCol, 3));
  lGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(lM, 3));

  const lU = { uTime: { value: 0 }, uFade: { value: 1 } };
  const lMat = new THREE.ShaderMaterial({
    uniforms: lU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    fog: false, vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS,
  });
  const lightMesh = new THREE.Mesh(lGeo, lMat);
  lightMesh.frustumCulled = false;
  lightMesh.renderOrder = -5;

  let spread = 0;
  const setFade = (vis, sp = 0) => {
    hullU.uFade.value = propU.uFade.value = lU.uFade.value = vis;
    hullMat.transparent = vis < 0.999;
    hullMesh.visible = lightMesh.visible = vis > 0.002;
    spread = sp;
  };

  let sceneLight = null, flakGroup = null, probed = false;
  const probeScene = () => {
    const sc = hullMesh.parent;
    if (!sc || probed) return;
    probed = true;
    for (const c of sc.children) {
      if (!sceneLight && c.isDirectionalLight) sceneLight = c;
      if (!flakGroup && c.name === 'flakFx') flakGroup = c;
    }
  };

  const dummy = new THREE.Object3D(), propMat4 = new THREE.Matrix4(), tmp = new THREE.Vector3();
  const propOffL = new THREE.Matrix4().makeTranslation(-2.82, -0.52, -4.82);
  const propOffR = new THREE.Matrix4().makeTranslation(2.82, -0.52, -4.82);

  const update = (dt, t) => {
    if (!hullMesh.visible) return;
    probeScene();
    hullU.uTime.value = propU.uTime.value = lU.uTime.value = t;

    let fInt = 0;
    if (sceneLight && sceneLight.color.r > sceneLight.color.b * 1.12) {
      fInt = max(0, (sceneLight.color.r - sceneLight.color.b) * sceneLight.intensity * 0.55);
    }
    if (flakGroup?.visible) {
      const pulse = 0.5 + 0.5 * sin(t * 7.3) * cos(t * 3.1 + 0.8);
      const pop = max(0, sin(t * 2.4 + 0.4)) ** 4;
      fInt = max(fInt, 0.34 + 0.36 * pulse + 0.65 * pop);
      hullU.uFlakDir.value.set(sin(t * 0.9) * 0.55, -0.72, 0.42 + cos(t * 0.7) * 0.3).normalize();
    }
    hullU.uFlakCol.value.set(1.25 * fInt, 0.52 * fInt, 0.14 * fInt);

    const sx = 1 + spread * 0.22, sy = 1 + spread * 0.35, sz = 1 + spread * 0.14;
    let li = 0;
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      const dy = sin(t * s.fy + s.py) * s.ay + sin(t * s.f2 + s.p2) * 0.52;
      const dx = sin(t * s.fx + s.px) * s.ax + cos(t * s.f2 * 0.63 + s.py) * 0.48;
      const dz = sin(t * s.fz + s.pz) * s.az;
      const roll = sin(t * s.fr + s.pr) * s.ar - cos(t * s.fx + s.px) * 0.024;
      const pitch = cos(t * s.fy + s.py) * 0.018 + sin(t * s.f2 + s.p2) * 0.006;
      const yaw = sin(t * s.fx * 0.8 + s.pz) * 0.016;
      dummy.position.set(s.x * sx + dx, s.y * sy + dy, s.z * sz + dz);
      dummy.rotation.set(pitch, yaw, roll);
      dummy.updateMatrix();
      hullMesh.setMatrixAt(i, dummy.matrix);

      propMat4.multiplyMatrices(dummy.matrix, propOffL);
      propMesh.setMatrixAt(i * 2, propMat4);
      propMat4.multiplyMatrices(dummy.matrix, propOffR);
      propMesh.setMatrixAt(i * 2 + 1, propMat4);

      for (let j = 0; j < lSpecs.length; j++, li++) {
        const ls = lSpecs[j];
        tmp.set(ls[0], ls[1], ls[2]).applyMatrix4(dummy.matrix);
        lC[li * 3] = tmp.x; lC[li * 3 + 1] = tmp.y; lC[li * 3 + 2] = tmp.z;
      }
    }
    hullMesh.instanceMatrix.needsUpdate = true;
    propMesh.instanceMatrix.needsUpdate = true;
    lCAttr.needsUpdate = true;
  };
  update(0, 0);

  return { hullMesh, lightMesh, setFade, update };
}

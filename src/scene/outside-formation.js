// The formation (NEON-017): 8 moonlit C-47s (~4.4k tris/ship) trailing Whiskey 7
// in a loose 9-ship "V of Vs", with blooming formation lights and engine exhausts.
import { makeRng } from './outside-shared.js';

const { PI, cos, sin, sqrt, max } = Math;

function mergeParts(THREE, list) {
  let nV = 0;
  const parts = list.map(([geo, mat, ao]) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    nV += g.attributes.position.count;
    return [g, geo, mat, ao];
  });
  const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), uv = new Float32Array(nV * 2);
  let o = 0;
  for (const [g, orig, mat, ao] of parts) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.position.count;
    pos.set(p, o * 3); nrm.set(n, o * 3);
    for (let i = 0; i < c; i++) { const k = (o + i) * 2; uv[k] = mat; uv[k + 1] = ao; }
    o += c;
    if (g !== orig) g.dispose();
    orig.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

function makeLoft(THREE, rings, cap0 = true, cap1 = true) {
  const k = rings.length, m = rings[0].length, v = [], idx = [];
  for (let s = 0; s < k; s++) for (let i = 0; i < m; i++) v.push(...rings[s][i]);
  for (let s = 0; s < k - 1; s++) {
    const r0 = s * m, r1 = r0 + m;
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; idx.push(r0 + i, r0 + j, r1 + j, r0 + i, r1 + j, r1 + i); }
  }
  const cap = (ri, rev) => {
    const r = rings[ri], c = [0, 0, 0];
    for (let i = 0; i < m; i++) { c[0] += r[i][0] / m; c[1] += r[i][1] / m; c[2] += r[i][2] / m; }
    const ci = v.length / 3; v.push(...c);
    const b = v.length / 3;
    for (let i = 0; i < m; i++) v.push(...r[i]);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; idx.push(ci, b + (rev ? j : i), b + (rev ? i : j)); }
  };
  if (cap0) cap(0, true);
  if (cap1) cap(k - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const naca = (u) => 2.969 * sqrt(max(u, 0)) - 1.26 * u - 3.516 * u * u + 2.843 * u * u * u - 1.015 * u * u * u * u;
const mirror = (a) => [...a.slice(1).reverse().map(([x, ...r]) => [-x, ...r]), ...a];

function wingRing(x, y, zL, zT, th, cb = 0.22) {
  const ch = zT - zL, pts = [], h = 11;
  for (let i = 0; i < h; i++) { const u = 0.5 * (1 - cos((i / (h - 1)) * PI)); pts.push([x, y + cb * th * 4 * u * (1 - u) + th * naca(u) * 0.55, zL + u * ch]); }
  for (let i = h - 2; i >= 1; i--) { const u = 0.5 * (1 - cos((i / (h - 1)) * PI)); pts.push([x, y + cb * th * 4 * u * (1 - u) - th * naca(u) * 0.4675, zL + u * ch]); }
  return pts;
}

function finRing(y, zL, zT, hw) {
  const ch = zT - zL, pts = [], h = 9;
  for (let i = 0; i < h; i++) { const u = 0.5 * (1 - cos((1 - i / (h - 1)) * PI)); pts.push([hw * naca(u) * 0.55, y, zL + u * ch]); }
  for (let i = h - 2; i >= 1; i--) { const u = 0.5 * (1 - cos((1 - i / (h - 1)) * PI)); pts.push([-hw * naca(u) * 0.55, y, zL + u * ch]); }
  return pts;
}

// High-detail Douglas C-47 Skytrain (~4.4k tris), nose at -Z, wingspan 29 m.
function buildC47Geometry(THREE) {
  const P = [], add = (g, m, a) => P.push([g, m, a]);
  const box = (w, h, d, rx, ry, rz, x, y, z, m, a) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz);
    g.translate(x, y, z); add(g, m, a);
  };
  const cyl = (r, h, seg, rx, rz, x, y, z, m, a) => {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz);
    g.translate(x, y, z); add(g, m, a);
  };

  // Fuselage (rounded nose, stepped cockpit brow, tapered tail cone)
  const fSt = [
    [-9.65,.04,-.34,-.44,0],[-9.45,.34,-.06,-.68,0],[-9.05,.62,.22,-.92,.05],[-8.45,.86,.46,-1.08,.08],
    [-7.75,1.02,.60,-1.16,.10],[-7.15,1.08,.66,-1.20,.12],[-6.65,1.13,1.16,-1.22,.14],[-6.00,1.17,1.32,-1.23,.15],
    [-5.00,1.19,1.34,-1.24,.16],[-3.20,1.20,1.34,-1.24,.16],[-1.00,1.20,1.34,-1.24,.16],[1.40,1.17,1.32,-1.22,.15],
    [3.20,1.05,1.24,-1.08,.12],[4.90,.88,1.12,-.86,.08],[6.50,.68,.98,-.58,.04],[8.00,.46,.84,-.26,0],
    [9.20,.26,.72,.04,0],[9.95,.10,.62,.24,0],[10.22,.02,.54,.42,0],
  ];
  add(makeLoft(THREE, fSt.map(([z, rx, yT, yB, fl]) => {
    const yc = (yT + yB) * 0.5, ry = (yT - yB) * 0.5, ring = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * PI * 2, sa = sin(a);
      ring.push([cos(a) * rx, yc + sa * ry + (sa < 0 && fl > 0 ? sa * sa * ry * fl : 0), z]);
    }
    return ring;
  })), 0, 1);

  // Stepped V-windshield glazing, side cockpit panes, astrodome & cabin windows
  for (const s of [-1, 1]) {
    box(0.68, 0.46, 0.06, -0.34, s * -0.44, 0, s * 0.34, 0.94, -6.78, 1, 1);
    box(0.06, 0.38, 0.92, 0, 0, s * 0.14, s * 0.98, 0.93, -6.22, 1, 0.95);
    for (let i = 0; i < 7; i++) box(0.05, 0.30, 0.40, 0, 0, 0, s * 1.18, 0.32, -4.1 + i * 0.95, 3, 0.9);
  }
  box(0.07, 0.52, 0.16, -0.34, 0, 0, 0, 0.94, -6.96, 2, 0.85);
  const dome = new THREE.SphereGeometry(0.24, 10, 6, 0, PI * 2, 0, PI * 0.55);
  dome.translate(0, 1.30, -5.05); add(dome, 1, 1);

  // Wings with flat center section, 6 deg outer dihedral & rounded tips
  const wHalf = [
    [0,-.78,-3.10,1.38,.44],[1.6,-.78,-3.10,1.38,.44],[3.4,-.78,-3.05,1.38,.42],[5.2,-.59,-2.62,1.36,.36],
    [7.4,-.36,-2.08,1.33,.30],[9.8,-.11,-1.48,1.28,.24],[12.0,.12,-.92,1.20,.18],[13.4,.27,-.52,1.10,.14],
    [14.1,.34,-.22,.96,.10],[14.48,.38,.08,.72,.05],[14.62,.40,.28,.52,.02],
  ];
  add(makeLoft(THREE, mirror(wHalf).map(([x, y, zl, zt, th]) => wingRing(x, y, zl, zt, th, 0.22))), 0, 0.96);

  // Twin R-1830 nacelles, cowl faces, scoops, half-retracted tires & 3-blade props
  const nPr = [[-4.65,.50],[-4.55,.64],[-4.35,.72],[-3.80,.74],[-3.25,.73],[-2.50,.70],[-1.50,.63],[-.50,.52],[.30,.34],[.75,.12],[.92,.02]];
  for (const s of [-1, 1]) {
    const cx = s * 2.82, cy = -0.54;
    add(makeLoft(THREE, nPr.map(([z, r]) => Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * PI * 2; return [cx + cos(a) * r, cy + sin(a) * r * 1.02, z];
    })), false, true), 0, 0.92);
    cyl(0.50, 0.24, 14, PI / 2, 0, cx, cy, -4.46, 2, 0.35);
    box(0.26, 0.18, 0.85, 0, 0, 0, cx, cy + 0.76, -3.72, 0, 0.85);
    box(0.32, 0.22, 0.72, 0, 0, 0, cx, cy - 0.76, -3.55, 2, 0.65);
    cyl(0.46, 0.28, 12, 0, PI / 2, cx, cy - 0.56, -2.35, 2, 0.45);
    cyl(0.085, 0.48, 8, PI / 2 + 0.18, 0, cx - s * 0.28, cy - 0.66, -2.65, 2, 0.6);
    const hub = new THREE.SphereGeometry(0.18, 8, 6); hub.scale(1, 1, 1.35); hub.translate(cx, cy, -4.78); add(hub, 2, 0.9);
    for (let b = 0; b < 3; b++) {
      const bl = new THREE.BoxGeometry(0.14, 1.62, 0.03);
      bl.translate(0, 0.86, 0); bl.rotateY(0.28); bl.rotateZ((s < 0 ? 0.3 : 0.9) + (b * PI * 2) / 3); bl.translate(cx, cy, -4.78);
      add(bl, 2, 0.75);
    }
  }

  // Tall rounded vertical fin + dorsal fillet, horizontal tailplane & tailwheel
  const fV = [[.52,4.15,10.10,.26],[.95,5.10,10.18,.23],[1.45,6.25,10.22,.20],[2.05,7.15,10.20,.17],[2.70,7.65,10.12,.15],[3.35,8.02,9.98,.12],[3.82,8.28,9.78,.09],[4.12,8.50,9.52,.06],[4.28,8.72,9.24,.03]];
  add(makeLoft(THREE, fV.map(([y, zl, zt, hw]) => finRing(y, zl, zt, hw))), 0, 1);
  const tH = [[0,.62,7.35,9.88,.22],[1.1,.62,7.62,9.85,.19],[2.4,.62,7.98,9.76,.15],[3.5,.62,8.32,9.62,.11],[4.15,.62,8.58,9.46,.07],[4.45,.62,8.80,9.22,.03]];
  add(makeLoft(THREE, mirror(tH).map(([x, y, zl, zt, th]) => wingRing(x, y, zl, zt, th, 0))), 0, 0.96);
  cyl(0.18, 0.12, 8, 0, PI / 2, 0, -0.34, 8.25, 2, 0.5);

  return mergeParts(THREE, P);
}

export function buildFormation(THREE, moonDir) {
  // All 8 C-47s stay behind Whiskey 7 (z > 0) in a loose 9-ship "V of Vs".
  const slots = [
    [-38, -1.8, 39], [40, 1.8, 41], [-70, -6.5, 86], [-112, -9.0, 126],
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
  const hullMat = new THREE.ShaderMaterial({
    uniforms: { uMoonDir: { value: moonDir } }, fog: false,
    vertexShader: `
      varying vec3 vLP,vWP,vWN; varying vec2 vM;
      void main(){
        vLP=position; vM=uv; vec4 lp=vec4(position,1.0); vec3 ln=normal;
        #ifdef USE_INSTANCING
          lp=instanceMatrix*lp; ln=mat3(instanceMatrix)*ln;
        #endif
        vec4 wp=modelMatrix*lp; vWP=wp.xyz; vWN=normalize(mat3(modelMatrix)*ln);
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader: `
      uniform vec3 uMoonDir; varying vec3 vLP,vWP,vWN; varying vec2 vM;
      float band5(float u){
        float b=fract(u*2.5), w=smoothstep(.03,.08,b)*(1.0-smoothstep(.42,.47,b));
        return mix(-1.0,1.0,max(w*step(u,.82),smoothstep(.79,.82,u)));
      }
      void main(){
        vec3 N=normalize(vWN), V=normalize(cameraPosition-vWP), H=normalize(uMoonDir+V);
        float ndl=max(dot(N,uMoonDir),0.0), ndv=max(dot(N,V),0.0), ndh=max(dot(N,H),0.0);
        float topM=smoothstep(-.18,.50,N.y), skyB=.42+.58*clamp(N.y*.5+.5,0.0,1.0), id=vM.x, ao=vM.y;
        float pV=.94+.06*sin(vLP.z*4.2)*sin(vLP.x*3.8);
        float iF=smoothstep(2.15,2.25,vLP.z)*(1.0-smoothstep(4.45,4.55,vLP.z))*step(abs(vLP.x),1.35)*step(vLP.y,1.45);
        float iW=smoothstep(4.05,4.15,abs(vLP.x))*(1.0-smoothstep(6.35,6.45,abs(vLP.x)))*step(vLP.z,1.5)*step(-3.2,vLP.z);
        float sM=max(iF,iW)*step(id,.5);
        float isW=iF>iW?step(0.0,band5(clamp((vLP.z-2.2)/2.3,0.0,1.0))):step(0.0,band5(clamp((abs(vLP.x)-4.1)/2.3,0.0,1.0)));
        vec3 alb=mix(vec3(.048,.056,.040)*pV,mix(vec3(.011,.013,.016),vec3(.26,.27,.29),isW),sM);
        if(id>.5&&id<1.5) alb=vec3(.018,.028,.040);
        else if(id>=1.5&&id<2.5) alb=vec3(.014,.016,.020);
        else if(id>=2.5) alb=vec3(.012,.018,.028);
        vec3 col=alb*(vec3(.016,.024,.038)*skyB*3.8+vec3(.70,.80,.96)*(.30+.70*topM)*ndl*.96)*ao;
        float gls=step(.5,id)*(1.0-step(1.5,id))+step(2.5,id)*.65;
        float spB=pow(ndh,14.0)*.20*topM*(1.0-sM*.22);
        float spT=pow(ndh,mix(46.0,110.0,gls))*mix(.36*topM,.92,gls);
        col+=vec3(.70,.82,1.0)*(spB+spT)*(.28+.72*ndl)*ao;
        float fres=pow(1.0-ndv,2.5), mS=.34+.66*smoothstep(-.25,.80,dot(N,uMoonDir));
        col+=vec3(.095,.128,.175)*fres*mS*(.48+.52*skyB);
        float dL=length(vLP-vec3(-2.62,-1.06,-2.55)), dR=length(vLP-vec3(2.62,-1.06,-2.55));
        col+=vec3(.30,.10,.03)*(exp(-dL*dL*1.4)+exp(-dR*dR*1.4))*smoothstep(.2,-.6,N.y);
        col=mix(col,vec3(.022,.034,.054),(1.0-exp(-length(vWP-cameraPosition)*.0024))*.50);
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  const hullMesh = new THREE.InstancedMesh(hullGeo, hullMat, ships.length);
  hullMesh.frustumCulled = false;

  // 7 dim blue dorsal/wing formation lights + 2 orange-blue engine exhausts per C-47
  const lSpecs = [
    [0,1.44,-2.8,0],[0,1.42,.8,0],[0,1.24,3.85,0],[-6.4,-.18,-.5,0],[-12.2,.36,.15,0],
    [6.4,-.18,-.5,0],[12.2,.36,.15,0],[-2.58,-1.1,-2.55,1],[2.58,-1.1,-2.55,1],
  ];
  const lN = ships.length * lSpecs.length, lB = new THREE.PlaneGeometry(1, 1), lGeo = new THREE.InstancedBufferGeometry();
  lGeo.index = lB.index; lGeo.attributes.position = lB.attributes.position; lGeo.attributes.uv = lB.attributes.uv; lGeo.instanceCount = lN;
  const lC = new Float32Array(lN * 3), lCol = new Float32Array(lN * 3), lM = new Float32Array(lN * 3);
  for (let i = 0; i < ships.length; i++) for (let j = 0; j < lSpecs.length; j++) {
    const k = (i * lSpecs.length + j) * 3, ex = lSpecs[j][3] === 1;
    lCol[k] = ex ? 3.8 : 0.62; lCol[k + 1] = ex ? 1.42 : 1.55; lCol[k + 2] = ex ? 0.42 : 4.2;
    lM[k] = ex ? 0.74 : 0.46; lM[k + 1] = ex ? 1 : 0; lM[k + 2] = rand() * 62.8;
  }
  const lCAttr = new THREE.InstancedBufferAttribute(lC, 3);
  lCAttr.setUsage(THREE.DynamicDrawUsage);
  lGeo.setAttribute('aCenter', lCAttr);
  lGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(lCol, 3));
  lGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(lM, 3));

  const lU = { uTime: { value: 0 } };
  const lMat = new THREE.ShaderMaterial({
    uniforms: lU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `
      attribute vec3 aCenter,aColor,aMeta; varying vec2 vU; varying vec3 vC,vM; varying float vD;
      void main(){
        vec3 cR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), cU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        float d=length(aCenter-cameraPosition), sz=aMeta.x*(.95+d*.0088);
        vU=uv; vC=aColor; vM=aMeta; vD=d;
        gl_Position=projectionMatrix*viewMatrix*vec4(aCenter+cR*(position.x*sz)+cU*(position.y*sz),1.0);
      }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vU; varying vec3 vC,vM; varying float vD;
      void main(){
        float r=length(vU-.5)*2.0; if(r>1.0) discard;
        bool ex=vM.y>.5;
        float core=exp(-r*r*(ex?15.0:22.0)), halo=pow(max(1.0-r,0.0),3.2)*(ex?.26:.20), fl=1.0;
        vec3 t=vC;
        if(ex){ fl=.84+.16*sin(uTime*21.0+vM.z)*sin(uTime*8.3+vM.z*1.7); t=mix(vC,vec3(2.2,2.5,4.0),exp(-r*r*36.0)*.55); }
        else t=mix(vC,vec3(1.5,2.2,4.2),core*.45);
        gl_FragColor=vec4(t*(core*1.35+halo)*fl/(1.0+vD*.0020),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  const lightMesh = new THREE.Mesh(lGeo, lMat);
  lightMesh.frustumCulled = false; lightMesh.renderOrder = -5;

  const dummy = new THREE.Object3D(), tmp = new THREE.Vector3();
  const update = (dt, t) => {
    lU.uTime.value = t;
    let li = 0;
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      const dy = sin(t * s.fy + s.py) * s.ay + sin(t * s.f2 + s.p2) * 0.52;
      const dx = sin(t * s.fx + s.px) * s.ax + cos(t * s.f2 * 0.63 + s.py) * 0.48;
      const dz = sin(t * s.fz + s.pz) * s.az;
      const roll = sin(t * s.fr + s.pr) * s.ar - cos(t * s.fx + s.px) * 0.024;
      const pitch = cos(t * s.fy + s.py) * 0.018 + sin(t * s.f2 + s.p2) * 0.006;
      const yaw = sin(t * s.fx * 0.8 + s.pz) * 0.016;
      dummy.position.set(s.x + dx, s.y + dy, s.z + dz);
      dummy.rotation.set(pitch, yaw, roll);
      dummy.updateMatrix();
      hullMesh.setMatrixAt(i, dummy.matrix);
      for (let j = 0; j < lSpecs.length; j++, li++) {
        const ls = lSpecs[j]; tmp.set(ls[0], ls[1], ls[2]).applyMatrix4(dummy.matrix);
        lC[li * 3] = tmp.x; lC[li * 3 + 1] = tmp.y; lC[li * 3 + 2] = tmp.z;
      }
    }
    hullMesh.instanceMatrix.needsUpdate = true;
    lCAttr.needsUpdate = true;
  };
  update(0, 0);

  return { hullMesh, lightMesh, update };
}

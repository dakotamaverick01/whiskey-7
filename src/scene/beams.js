// Volumetric moonlight & flak shafts through cabin windows and the open jump door (NEON-015).
// One InstancedMesh (1 draw call; 2 instances per opening: moon + searchlight, r33), additive, no depth writes, aligned to ctx.lighting.moon every frame.
import * as THREE from 'three';
import { DOOR, WIN, windowList, wallX } from './cabin-shape.js';
import { SL } from '../core/sldebug.js';
import { searchShaftDir, SHAFT_LEN } from './light-dirs.js';

function makeHazeTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);

  let seed = 19440606;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // Soft tileable hazy wisps (drawn with 3x3 wrap so seams never show).
  for (let i = 0; i < 42; i++) {
    const cx = rand() * size, cy = rand() * size;
    const r = 24 + rand() * 52;
    const a = 0.05 + rand() * 0.09;
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        const x = cx + ox, y = cy + oy;
        if (x + r < 0 || x - r > size || y + r < 0 || y - r > size) continue;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // Very fine floating dust motes.
  for (let i = 0; i < 110; i++) {
    const x = rand() * size, y = rand() * size;
    const r = 0.7 + rand() * 1.4;
    g.fillStyle = `rgba(255,255,255,${(0.08 + rand() * 0.14).toFixed(3)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

const SL_BEAMS = !/[?&]slbeams=0/.test(location.search);   // searchlight window shafts (on; r27 showed they're part of the good sweep)
export function create(ctx) {
  // Openings: all 14 cabin windows + 1 wider shaft for the open port jump door.
  const openings = windowList().map(([side, z]) => ({
    side,
    pos: new THREE.Vector3(side * (wallX(WIN.y) - 0.02), WIN.y, z),
    w: WIN.w * 1.04,
    h: WIN.h * 1.04,
    gain: 1.0,
  }));
  const doorY = (DOOR.y0 + DOOR.y1) * 0.5;
  openings.push({
    side: -1,
    pos: new THREE.Vector3(-(wallX(doorY) - 0.03), doorY, (DOOR.z0 + DOOR.z1) * 0.5),
    w: (DOOR.z1 - DOOR.z0) * 0.94,
    h: (DOOR.y1 - DOOR.y0) * 0.88,
    gain: 0.72,
  });

  // Tapered open shaft along +Z (z = 0 at opening, z = 1 at far end; narrower at window, spreads inward).
  const geo = new THREE.CylinderGeometry(0.72, 0.48, 1.0, 12, 1, true);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, 0.5);

  // r33: instances 0..N-1 = moon shafts, N..2N-1 = searchlight shafts, so a sweep never steals a window's moon shaft.
  const N = openings.length;
  const fades = new Float32Array(N * 2);
  const fadeAttr = new THREE.InstancedBufferAttribute(fades, 1);
  geo.setAttribute('aFade', fadeAttr);
  const searches = new Float32Array(N * 2);
  const searchAttr = new THREE.InstancedBufferAttribute(searches, 1);
  geo.setAttribute('aSearch', searchAttr);

  const hazeTex = makeHazeTexture();
  const uniforms = {
    uColor: { value: new THREE.Color(0x86a8dc) },
    uStrength: { value: 0.09 },
    uTime: { value: 0 },
    uHaze: { value: hazeTex },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    fog: false,
    vertexShader: /* glsl */ `
      attribute float aFade;
      attribute float aSearch;
      varying vec2 vUv;
      varying float vAlong;
      varying float vFade;
      varying float vSearch;
      varying vec3 vNorm;
      varying vec3 vViewDir;
      varying float vViewDist;
      void main() {
        vUv = uv;
        vAlong = position.z;
        vFade = aFade;
        vSearch = aSearch;
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        // Exact inverse-transpose normal for rotation + non-uniform scale (op.w, op.h, len).
        mat3 im = mat3(instanceMatrix);
        vec3 nObj = vec3(
          normal.x / max(1e-4, dot(im[0], im[0])),
          normal.y / max(1e-4, dot(im[1], im[1])),
          normal.z / max(1e-4, dot(im[2], im[2]))
        );
        vNorm = normalize(mat3(modelViewMatrix) * (im * nObj));
        vViewDir = normalize(-mvPos.xyz);
        vViewDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uTime;
      uniform sampler2D uHaze;
      varying vec2 vUv;
      varying float vAlong;
      varying float vFade;
      varying float vSearch;
      varying vec3 vNorm;
      varying vec3 vViewDir;
      varying float vViewDist;
      void main() {
        float s = clamp(vSearch, 0.0, 1.0);
        float str = mix(uStrength, 0.26, s);
        if (vFade <= 0.001 || str <= 0.001) discard;
        // Soft Fresnel so shafts read as air; slightly tighter & crisper for the sweeping searchlight.
        float ndv = max(0.0, dot(normalize(vNorm), normalize(vViewDir)));
        float edge = pow(ndv, mix(3.0, 2.2, s));
        float along = smoothstep(0.0, mix(0.14, 0.08, s), vAlong) * pow(max(0.0, 1.0 - vAlong), mix(1.5, 1.25, s));
        float camFade = smoothstep(0.35, 1.05, vViewDist);

        // Two slowly drifting haze/dust layers so the shaft reads as air, not glass.
        float h1 = texture2D(uHaze, vec2(vUv.x * 1.4 + uTime * 0.011, vAlong * 1.15 - uTime * 0.032)).r;
        float h2 = texture2D(uHaze, vec2(vUv.x * 2.3 - uTime * 0.015, vAlong * 1.85 - uTime * 0.021)).r;
        float haze = 0.62 + 1.05 * (h1 * 0.6 + h2 * 0.4);

        vec3 col = mix(uColor, vec3(0.62, 0.80, 1.12), s);
        float a = edge * along * camFade * haze * vFade * str;
        gl_FragColor = vec4(col * a, 1.0);
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, N * 2);
  mesh.name = 'lightBeams';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  ctx.plane.add(mesh);

  // Pre-allocated scratch math (zero per-frame allocations).
  const vMoon = new THREE.Vector3();
  const vTarget = new THREE.Vector3();
  const vDirW = new THREE.Vector3();
  const vDirL = new THREE.Vector3();
  const sDirL = new THREE.Vector3();
  const slDirL = new THREE.Vector3();
  const qInv = new THREE.Quaternion();
  const xAxis = new THREE.Vector3();
  const yAxis = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const rot = new THREE.Matrix4();
  const slRot = new THREE.Matrix4();
  const scale = new THREE.Matrix4();
  const mat4 = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  let dirInit = false;

  function basisFromDir(dir, out) {
    xAxis.crossVectors(up, dir);
    if (xAxis.lengthSq() < 1e-5) xAxis.set(0, 0, 1);
    else xAxis.normalize();
    yAxis.crossVectors(dir, xAxis).normalize();
    out.makeBasis(xAxis, yAxis, dir);
  }

  return {
    update(dt, t) {
      const moon = ctx.lighting?.moon;
      if (!moon) return;
      uniforms.uTime.value = t;
      uniforms.uColor.value.copy(moon.color);

      moon.getWorldPosition(vMoon);
      moon.target.getWorldPosition(vTarget);
      vDirW.subVectors(vTarget, vMoon).normalize();
      ctx.plane.getWorldQuaternion(qInv).invert();
      vDirL.copy(vDirW).applyQuaternion(qInv).normalize();

      // Ease light direction over ~1 s so side switches never snap across the cabin.
      if (!dirInit) {
        sDirL.copy(vDirL);
        dirInit = true;
      } else {
        sDirL.lerp(vDirL, 1 - Math.exp(-Math.min(dt, 0.1) * 3.0));
        if (sDirL.lengthSq() < 1e-4) sDirL.set(0, -1, 0);
        else sDirL.normalize();
      }
      basisFromDir(sDirL, rot);

      // Calm moonlight (~4.4) stays faint and atmospheric; flak flashes flare clearly when aligned.
      const inten = moon.intensity;
      const align = Math.max(0, sDirL.dot(vDirL));
      const calm = inten > 0.1 ? Math.max(0.04, Math.min(1, inten / 4.4) * 0.09) : 0;
      const flare = Math.max(0, (inten - 4.4) / 2.2) * 0.56 * align;
      uniforms.uStrength.value = Math.min(0.74, calm + flare);

      const sl = ctx.lighting?.searchlight;
      const slOn = SL_BEAMS && SL.shafts && !!(sl && sl.active && sl.strength > 0.01);
      if (slOn) {
        searchShaftDir(slDirL, sl.side, sl.dir || 1);
        basisFromDir(slDirL, slRot);
      }

      for (let i = 0; i < N; i++) {
        const op = openings[i];
        const hit = slOn && op.side === sl.side
          ? THREE.MathUtils.smoothstep(Math.abs(op.pos.z - sl.z), 0.95, 0.0) * sl.strength
          : 0;

        // Searchlight shaft (its own instance, on top of the moon shaft).
        const j = N + i;
        if (hit > 0.01) {
          searches[j] = hit;
          fades[j] = Math.min(1.15, hit * Math.max(0.85, op.gain));
          scale.makeScale(op.w * 0.92, op.h * 0.92, SHAFT_LEN);
          mat4.copy(slRot).multiply(scale);
          mat4.setPosition(op.pos);
          mesh.setMatrixAt(j, mat4);
        } else {
          searches[j] = 0;
          fades[j] = 0;
          mesh.setMatrixAt(j, hidden);
        }

        // Moon shaft: always follows the moon, whatever the searchlight does.
        searches[i] = 0;
        const inward = sDirL.x * (-op.side);
        const fade = THREE.MathUtils.smoothstep(inward, 0.02, 0.45) * op.gain;
        fades[i] = fade;
        if (fade <= 0.001) {
          mesh.setMatrixAt(i, hidden);
          continue;
        }
        const dFloor = sDirL.y < -0.05 ? (op.pos.y + 0.05) / (-sDirL.y) : 2.5;
        const dWall = (Math.abs(op.pos.x) + 0.90) / Math.max(0.15, inward);
        const len = Math.max(0.45, Math.min(2.35, dFloor, dWall));

        scale.makeScale(op.w, op.h, len);
        mat4.copy(rot).multiply(scale);
        mat4.setPosition(op.pos);
        mesh.setMatrixAt(i, mat4);
      }
      mesh.instanceMatrix.needsUpdate = true;
      fadeAttr.needsUpdate = true;
      searchAttr.needsUpdate = true;
    },
  };
}

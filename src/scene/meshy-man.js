// Figures bake-off (session 28): The owner's Meshy men on the w7_rig skeleton, textured (2K atlas: man + T-5 main).
// Bodies: meshy1 = Man 1 (private), meshy2 = sergeant, meshy3 = lieutenant (session 29).
// Loaded instead of a palette rig when the face is 'meshyN' (?crew&meshy, ?animlab&face=meshy2).
// Keeps its own textured material (userData.w7Keep). Each man gets a painted variant (the owner, 10 Dec: more face
// variety): skin tone, grime, stubble and burnt-cork camo (clean / streak / full = the CAST face). The skin mask is
// the blue channel of the rough map (glTF "metal", unused: metalness is 0); patterns use the bind-pose position.
// Lab: &paint=clean|streak|full&skin=0..4 picks a variant.
// Helmet band (the owner, 10 Dec): the cream net/band on the helmet glowed under the lamp; darkened in the atlases
// (tools/meshy/helmet_band.py), not here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const DRACO_CDN = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/';
const TINT = new THREE.Color(0.78, 0.76, 0.72);   // Meshy albedo is studio-bright; pull it into the cabin
// Skin multipliers on the painted face/hands: fair, ruddy, olive, tanned, weathered
const SKINS = [[1.04, 1.0, 0.98], [1.06, 0.92, 0.88], [0.94, 0.92, 0.80], [0.84, 0.74, 0.64], [0.74, 0.64, 0.55]];
const PAINT = { clean: 0, streak: 1, full: 2 };

const cached = new Map();   // body id -> Promise<gltf>
const variants = new Map();

export function isMeshyFace(face) { return /^meshy[123]$/.test(face); }

function hash(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; }

const GLSL_NOISE = `
varying vec3 vBody;
uniform vec3 uSkin; uniform float uGrime, uStubble, uPaint, uSeed, uAng, uFreq;
float w7h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float w7n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(w7h(i), w7h(i + vec2(1, 0)), f.x), mix(w7h(i + vec2(0, 1)), w7h(i + vec2(1, 1)), f.x), f.y); }`;

const GLSL_PAINT = `
#include <map_fragment>
{
  float sk = texture2D(roughnessMap, vRoughnessMapUv).b;
  float skin = smoothstep(0.3, 0.45, sk), face = smoothstep(0.8, 0.95, sk) * step(1.0, vBody.y);
  vec3 col = diffuseColor.rgb * mix(vec3(1.0), uSkin, skin);
  float g = w7n(vBody.xy * 38. + uSeed * 7.) * .6 + w7n(vBody.xy * 9. + uSeed * 3.) * .4;
  col *= 1. - skin * uGrime * smoothstep(.35, .85, g) * .6;
  float jaw = smoothstep(1.14, 1.11, vBody.y) * smoothstep(1.05, 1.075, vBody.y);
  col = mix(col, col * vec3(.5, .47, .45), face * jaw * uStubble * (.55 + .45 * w7n(vBody.xy * 170.)));
  if (uPaint > .5) {
    float d = vBody.y + vBody.x * uAng;
    float s = smoothstep(.5, .62, sin(d * uFreq + uSeed * 6.283) * .5 + .5 + (w7n(vBody.xy * 32. + uSeed) - .5) * .45);
    float cov = uPaint > 1.5 ? smoothstep(.18, .34, w7n(vBody.xy * 13. + uSeed * 5.) * .7 + .3 * s) : s;
    col = mix(col, vec3(.045, .04, .035), face * cov * .88);
  }
  diffuseColor.rgb = col;
}`;

function makeVariant(base, key, paintName, skinIdx) {
  const r = hash(key), r2 = hash(key + 'b'), r3 = hash(key + 'c');
  const paint = PAINT[paintName] ?? 0;
  const u = {
    uSkin: { value: new THREE.Vector3(...SKINS[skinIdx ?? Math.floor(r * SKINS.length) % SKINS.length]) },
    uGrime: { value: paint === 2 ? 0.3 + r2 * 0.4 : 0.15 + r2 * 0.6 },
    uStubble: { value: r3 > 0.35 ? 0.4 + r3 * 0.6 : 0 },
    uPaint: { value: paint },
    uSeed: { value: r * 10 },
    uAng: { value: (r2 - 0.5) * 1.6 },
    uFreq: { value: 44 + r3 * 26 },
  };
  const m = base.clone();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBody;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + GLSL_NOISE)
      .replace('#include <map_fragment>', GLSL_PAINT);
  };
  m.customProgramCacheKey = () => 'w7meshyface';
  return m;
}

// One material per man (shared by his near and far meshes). key = seat label.
export function meshyVariant(base, key, paintName, skinIdx) {
  if (!variants.has(key)) variants.set(key, makeVariant(base, key, paintName, skinIdx));
  return variants.get(key);
}

export async function loadMeshyRig(face = 'meshy1') {
  const body = face.slice(5);
  if (!cached.has(body)) {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_CDN);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    cached.set(body, loader.loadAsync(`assets/men/meshy/man${body}.gltf`).finally(() => draco.dispose()));
  }
  const gltf = await cached.get(body);
  const q = new URLSearchParams(location.search);
  let nearMesh = null, farMesh = null, base = null;
  gltf.scene.traverse((obj) => {
    if (!obj.isSkinnedMesh) return;
    const m = obj.material;
    if (!m.userData.w7Ready) {
      m.color.copy(TINT); m.metalness = 0; m.metalnessMap = null; m.roughness = 1; m.side = THREE.FrontSide;
      m.userData.w7Ready = true;
    }
    base = m;
    obj.userData.w7Keep = true;
    obj.frustumCulled = false;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (obj.name === 'man_near') nearMesh = obj;
    else if (obj.name === 'man_far') farMesh = obj;
  });
  // Clip lab (single man): variant from &paint= / &skin=
  const skin = q.has('skin') ? Math.max(0, Math.min(4, +q.get('skin'))) : undefined;
  const lab = meshyVariant(base, `lab${body}-${q.get('paint')}-${skin}`, q.get('paint') || 'clean', skin);
  for (const o of [nearMesh, farMesh]) if (o) o.material = lab;
  return { scene: gltf.scene, isTestRig: false, nearMesh, farMesh, baseMaterial: base };
}

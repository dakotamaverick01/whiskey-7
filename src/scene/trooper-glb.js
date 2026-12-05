// Loader for Draco-compressed GLB paratroopers (?glbman proof-man, ?newman NEON-025 mock-up).
// Places one seated real-model man in a cabin seat using the cabin's lights and stick.js rim shader.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const DRACO_CDN = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/';
const PROOF_URL = 'assets/men/proof-man.glb';
const MOCK_URL = 'assets/men/trooper_mock.glb';

// Per-material linear tone multipliers (aligns Blender palette with trooper2-parts.js cabin values,
// removing the reddish/warm bias and keeping helmet/canvas readable in dim cabin light).
const MAT_TONE = {
  w7_suit: [0.46, 0.50, 0.52],
  w7_webbing: [0.58, 0.62, 0.66],
  w7_canvas: [0.76, 0.82, 0.84],
  w7_helmet: [1.35, 1.48, 1.48],
  w7_net: [0.50, 0.58, 0.58],
  w7_leather: [0.58, 0.64, 0.70],
  w7_skin: [0.16, 0.20, 0.22],
  w7_metal: [2.20, 2.30, 2.30],
  w7_wood: [0.55, 0.62, 0.68],
  w7_white: [0.38, 0.38, 0.38],
};

// Per-material rim-light weights matching trooper2-parts.js R presets (so helmet & straps catch rim light).
const MAT_RIM = {
  w7_helmet: 0.96,
  w7_net: 0.74,
  w7_metal: 1.20,
  w7_webbing: 0.68,
  w7_canvas: 0.48,
  w7_suit: 0.30,
  w7_leather: 0.14,
  w7_skin: 0.01,
  w7_wood: 0.25,
  w7_white: 0.48,
};

// Merge all meshes in a loaded GLTF scene into one BufferGeometry with linear vertex colours
// and per-vertex rim weights so the whole man renders in 1 draw call in the same cabin light.
function mergeToVertexColoredGeometry(root) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((obj) => { if (obj.isMesh && obj.geometry) meshes.push(obj); });

  let totalVerts = 0;
  const parts = [];
  for (const m of meshes) {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    totalVerts += count;
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    const baseName = (mat?.name || '').split('.')[0];
    parts.push({
      geo: g,
      count,
      color: mat?.color ? mat.color.clone() : new THREE.Color(0xffffff),
      tone: MAT_TONE[baseName] || [0.75, 0.78, 0.78],
      rim: MAT_RIM[baseName] ?? 0.30,
    });
  }

  const pos = new Float32Array(totalVerts * 3);
  const nor = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const rimAttr = new Float32Array(totalVerts);
  let off = 0;
  for (const { geo, count, color, tone, rim } of parts) {
    pos.set(geo.attributes.position.array, off * 3);
    nor.set(geo.attributes.normal.array, off * 3);
    const vc = geo.attributes.color;
    for (let i = 0; i < count; i++) {
      const k = (off + i) * 3;
      const vr = vc ? vc.getX(i) : 1;
      const vg = vc ? vc.getY(i) : 1;
      const vb = vc ? vc.getZ(i) : 1;
      col[k] = color.r * vr * tone[0];
      col[k + 1] = color.g * vg * tone[1];
      col[k + 2] = color.b * vb * tone[2];
      rimAttr[off + i] = rim;
    }
    off += count;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  merged.setAttribute('aRimWeight', new THREE.BufferAttribute(rimAttr, 1));
  merged.computeBoundingSphere();
  return merged;
}

// Match stick.js's rim-light shader and roughness so the GLB man sits in the same cabin light.
function makeTrooperMaterial(rimUniforms) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  if (rimUniforms) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = rimUniforms.uRimColor;
      shader.uniforms.uRimStrength = rimUniforms.uRimStrength;
      shader.vertexShader = 'attribute float aRimWeight;\nvarying float vRimWeight;\nvarying float vObjNy;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRimWeight = aRimWeight;\n  vObjNy = normal.y;');
      shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRimStrength;\nvarying float vRimWeight;\nvarying float vObjNy;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', `
          float w7NdV = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          float w7Fres = pow(1.0 - w7NdV, 3.5);
          float w7Up = 0.52 + 0.48 * smoothstep(-0.35, 0.45, vObjNy);
          float w7W = max(0.0, vRimWeight - 0.02);
          outgoingLight += uRimColor * (w7Fres * w7Up * w7W * uRimStrength);
          #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'w7-trooper-glb-v2';
  }
  return mat;
}

function placeInSeat(ctx, root, seat, name) {
  const holder = new THREE.Group();
  holder.name = name;
  // Model origin is at seat-top center (soles on floor), facing +Z in glTF.
  // Rotating +PI/2 around Y aligns glTF +Z with stick.js's local +X facing.
  root.rotation.y = Math.PI / 2;
  holder.add(root);
  holder.position.copy(seat.position);
  holder.quaternion.copy(seat.quaternion);
  holder.scale.setScalar(seat.size || 1);
  ctx.plane.add(holder);
  return holder;
}

export function loadGlbMan(ctx, seat, onLoaded) {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_CDN);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(
    PROOF_URL,
    (gltf) => {
      gltf.scene.name = 'proofManGlb';
      const holder = placeInSeat(ctx, gltf.scene, seat, 'proofManHolder');
      draco.dispose();
      if (onLoaded) onLoaded(holder);
    },
    undefined,
    (err) => { console.error('Failed to load proof-man.glb:', err); draco.dispose(); },
  );
}

export function loadNewMan(ctx, seat, rimUniforms, onLoaded) {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_CDN);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(
    MOCK_URL,
    (gltf) => {
      const geo = mergeToVertexColoredGeometry(gltf.scene);
      const mat = makeTrooperMaterial(rimUniforms);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'trooperMockGlb';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const holder = placeInSeat(ctx, mesh, seat, 'trooperMockHolder');
      draco.dispose();
      if (onLoaded) onLoaded(holder);
    },
    undefined,
    (err) => { console.error('Failed to load trooper_mock.glb:', err); draco.dispose(); },
  );
}

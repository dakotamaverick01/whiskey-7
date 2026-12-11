// Figures bake-off (session 28): the Meshy "Man 1" on the w7_rig skeleton, textured (2K atlas: man + T-5 main).
// Loaded instead of a palette rig when the face is 'meshy1' (?crew&meshy, ?animlab&face=meshy1).
// Keeps its own textured material (userData.w7Keep) instead of the shared vertex-colour man material.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const DRACO_CDN = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/';
const URL = 'assets/men/meshy/man1.gltf';
// Matches the cabin's dim low-key light: the Meshy albedo is studio-bright, so pull it down a little.
const TINT = new THREE.Color(0.78, 0.76, 0.72);

let cached = null;

export function isMeshyFace(face) { return face === 'meshy1'; }

export async function loadMeshyRig() {
  if (!cached) {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_CDN);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    cached = loader.loadAsync(URL).finally(() => draco.dispose());
  }
  const gltf = await cached;
  let nearMesh = null, farMesh = null;
  gltf.scene.traverse((obj) => {
    if (!obj.isSkinnedMesh) return;
    const m = obj.material;
    m.color.copy(TINT);
    m.metalness = 0;          // Meshy's metal channel is noise at cabin distance
    m.roughness = 1;
    m.side = THREE.FrontSide;
    m.normalScale.set(1, 1);
    obj.userData.w7Keep = true;
    obj.frustumCulled = false;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (obj.name === 'man_near') nearMesh = obj;
    else if (obj.name === 'man_far') farMesh = obj;
  });
  return { scene: gltf.scene, isTestRig: false, nearMesh, farMesh };
}

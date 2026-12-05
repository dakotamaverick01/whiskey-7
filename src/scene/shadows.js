// Shadows configuration for the cabin and stick (NEON-015).
// Sets castShadow / receiveShadow without modifying cabin.js or stick.js,
// and gives the instanced troopers a variant-aware depth material so hidden kit doesn't cast shadows.
import * as THREE from 'three';

const RECEIVE_ONLY = new Set(['floorRails', 'anchorCable', 'bulkheadPlacards']);
const NO_SHADOW = new Set(['windows']);

function makeTrooperDepthMaterial() {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute vec2 aPart;\nattribute float aVariant;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float w7Bit = exp2(floor(aVariant + 0.5));
        float w7Mask = aPart.x < 0.5 ? 7.0 : aPart.x;
        transformed *= step(0.5, mod(floor(w7Mask / w7Bit + 0.001), 2.0));`);
  };
  mat.customProgramCacheKey = () => 'w7-trooper-depth-v1';
  return mat;
}

export function create(ctx) {
  const mats = ctx.cabin?.materials || {};
  const skipMats = new Set([mats.glass, mats.redLamp, mats.greenLamp].filter(Boolean));

  // Single-sided metal bulkheads, seats and crew recess must block outside light from both sides.
  if (mats.metal) mats.metal.shadowSide = THREE.DoubleSide;

  ctx.cabin?.group?.traverse((obj) => {
    if (!obj.isMesh) return;
    const mat = obj.material;
    if (NO_SHADOW.has(obj.name) || skipMats.has(mat) || mat?.isMeshBasicMaterial) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      return;
    }
    if (obj.name === 'crewRecess' && mat) mat.shadowSide = THREE.DoubleSide;
    if (mat === mats.wood || RECEIVE_ONLY.has(obj.name)) {
      obj.castShadow = false;
      obj.receiveShadow = true;
      return;
    }
    obj.castShadow = true;
    obj.receiveShadow = true;
  });

  // Seated and standing stick + equipment bundles on front seats.
  const depthMat = makeTrooperDepthMaterial();
  for (const m of [ctx.stick?.mesh, ctx.stick?.standing]) {
    if (!m) continue;
    m.castShadow = true;
    m.receiveShadow = true;
    if (m.geometry?.attributes?.aPart && m.geometry?.attributes?.aVariant) {
      m.customDepthMaterial = depthMat;
    }
  }
  const bundles = ctx.plane?.getObjectByName('bundles');
  if (bundles) {
    bundles.castShadow = true;
    bundles.receiveShadow = true;
  }

  return { update() {} };
}

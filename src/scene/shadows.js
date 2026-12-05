// Shadows configuration for the cabin and stick (NEON-015).
// Sets castShadow / receiveShadow without modifying cabin.js or stick.js,
// and gives the instanced troopers a variant-aware depth material so hidden kit doesn't cast shadows.
import * as THREE from 'three';

// Interior meshes lit by the exterior moon light MUST keep receiveShadow = true so the hull blocks
// moonlight from shining through them. Only meshes facing away from moon (crewRecess)
// or unlit meshes can safely drop receiveShadow. We still drop castShadow on hullMesh (shadowHullShell
// covers it) and all small detail. Placards keep receiving: unshadowed they glow red at the red light (Claude, 040 review).
const RECEIVE_ONLY = new Set(['floorRails', 'anchorCable', 'bulkheadPlacards', 'flangedRibs', 'kitBags']);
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
  if (mats.skin) mats.skin.shadowSide = THREE.DoubleSide;

  let hullMesh = null;
  ctx.cabin?.group?.traverse((obj) => {
    if (!obj.isMesh) return;
    const mat = obj.material;
    if (mat === mats.skin && !hullMesh) hullMesh = obj;
    if (NO_SHADOW.has(obj.name) || skipMats.has(mat) || mat?.isMeshBasicMaterial) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      return;
    }
    if (obj.name === 'crewRecess') {
      if (mat) mat.shadowSide = THREE.DoubleSide;
      obj.castShadow = true;
      obj.receiveShadow = false;
      return;
    }
    if (mat === mats.wood || RECEIVE_ONLY.has(obj.name)) {
      obj.castShadow = false;
      obj.receiveShadow = true;
      return;
    }
    obj.castShadow = obj !== hullMesh;   // shadowHullShell casts the hull shadow (avoids double draw + acne)
    obj.receiveShadow = true;
  });

  // Invisible shadow-only outer shell (expanded 3.5 cm outward along -normal) so zero-thickness
  // hull seams and stringers never leak outside moonlight or flak flashes.
  if (hullMesh?.geometry?.attributes?.position && hullMesh.geometry.attributes.normal) {
    const outerGeo = hullMesh.geometry.clone();
    const pos = outerGeo.attributes.position;
    const norm = outerGeo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        pos.getX(i) - norm.getX(i) * 0.035,
        pos.getY(i) - norm.getY(i) * 0.035,
        pos.getZ(i) - norm.getZ(i) * 0.035,
      );
    }
    pos.needsUpdate = true;
    const outerMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerShell = new THREE.Mesh(outerGeo, outerMat);
    outerShell.name = 'shadowHullShell';
    outerShell.castShadow = true;
    outerShell.receiveShadow = false;
    ctx.cabin.group.add(outerShell);
  }

  // Seated and standing stick + equipment bundles on front seats.
  // Only the active pose casts shadows (saves ~175k tris across the two shadow passes).
  const depthMat = makeTrooperDepthMaterial();
  const seated = ctx.stick?.mesh;
  const standing = ctx.stick?.standing;
  for (const m of [seated, standing]) {
    if (!m) continue;
    m.receiveShadow = true;
    if (m.geometry?.attributes?.aPart && m.geometry?.attributes?.aVariant) {
      m.customDepthMaterial = depthMat;
    }
  }
  if (seated) seated.castShadow = true;
  if (standing) standing.castShadow = false;

  const bundles = ctx.plane?.getObjectByName('bundles');
  if (bundles) {
    bundles.castShadow = false;
    bundles.receiveShadow = true;
  }

  let stood = false;
  return {
    update() {
      if (stood || !ctx.stick) return;
      const st = ctx.stick;
      const isStood =
        (typeof st.lastZ === 'function' && Number.isFinite(st.lastZ())) ||
        (typeof st.remaining === 'function' && st.seats && st.remaining() < st.seats.length);
      if (isStood) {
        stood = true;
        if (seated) seated.castShadow = false;
        if (standing) standing.castShadow = true;
      }
    },
  };
}

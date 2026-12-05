// src/scene/lighting-lamps.js — 4 dim overhead cabin blackout lamps + bulbs + tiny panel indicators (NEON-007).
import * as THREE from 'three';
import { FRONT_Z, DOOR, wallX } from './cabin-shape.js';

const LAMP_SLOTS = [
  { side: -1, z: -3.25, weight: 0.90 },
  { side: 1, z: -1.45, weight: 1.26 },
  { side: -1, z: 0.35, weight: 1.24 },
  { side: 1, z: 2.10, weight: 0.80 },
];
const LAMP_Y = 1.65;
const BULB_INSET = 0.045;
const LIGHT_Y = 1.30;
const LIGHT_INSET = 0.62;

const INDICATORS = [
  { pos: [0.43, 1.40, FRONT_Z + 0.015], color: 0xff9a28 },
  { pos: [0.49, 1.40, FRONT_Z + 0.015], color: 0x38d864 },
  { pos: [-(wallX(1.45) - 0.09), 1.33, DOOR.z0 - 0.16], color: 0xff9424 },
];

export function createCabinLamps(parent) {
  const wx = wallX(LAMP_Y);
  const lightX = wallX(LIGHT_Y) - LIGHT_INSET;
  const dummy = new THREE.Object3D();

  // 4 persistent PointLights (reconfigured per look via intensity/color/distance, never added/removed).
  const lights = LAMP_SLOTS.map(({ side, z }) => {
    const light = new THREE.PointLight(0xe29c58, 0.56, 2.25, 1.65);
    light.position.set(side * lightX, LIGHT_Y, z);
    parent.add(light);
    return light;
  });

  // 1 InstancedMesh for the 4 glowing lamp bulbs.
  const bulbGeo = new THREE.SphereGeometry(0.016, 8, 6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xe8a862 });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, LAMP_SLOTS.length);
  LAMP_SLOTS.forEach(({ side, z }, i) => {
    dummy.position.set(side * (wx - BULB_INSET), LAMP_Y, z);
    dummy.scale.set(0.8, 0.7, 1.1);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  bulbs.instanceMatrix.needsUpdate = true;
  parent.add(bulbs);

  // 1 InstancedMesh for the 3 tiny indicator dots (cockpit bulkhead + jump-lamp panel).
  const indGeo = new THREE.SphereGeometry(0.011, 6, 5);
  const indMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const indicators = new THREE.InstancedMesh(indGeo, indMat, INDICATORS.length);
  const tmpColor = new THREE.Color();
  INDICATORS.forEach(({ pos, color }, i) => {
    dummy.position.set(pos[0], pos[1], pos[2]);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    indicators.setMatrixAt(i, dummy.matrix);
    indicators.setColorAt(i, tmpColor.setHex(color));
  });
  indicators.instanceMatrix.needsUpdate = true;
  if (indicators.instanceColor) indicators.instanceColor.needsUpdate = true;
  parent.add(indicators);

  function applyLook(spec) {
    if (!spec) return;
    const decay = spec.decay ?? 2.0;
    for (let i = 0; i < lights.length; i++) {
      lights[i].color.setHex(spec.color);
      lights[i].intensity = spec.intensity * (LAMP_SLOTS[i].weight ?? 1);
      lights[i].distance = spec.distance;
      lights[i].decay = decay;
    }
    bulbMat.color.setHex(spec.bulb);
  }

  return { lights, bulbs, indicators, applyLook };
}

// Lighting and atmosphere — STAGE 1 PLACEHOLDER. Neon's first task (briefs/NEON-001)
// replaces this file with three switchable "look" presets.
import * as THREE from 'three';

export function create(ctx) {
  const { scene } = ctx;

  // Faint sky light: cold blue from above, near-black from below.
  scene.add(new THREE.HemisphereLight(0x3a4a6a, 0x050505, 0.5));

  // Moonlight coming in through the door and windows from the left.
  const moon = new THREE.DirectionalLight(0x9fb4d8, 0.8);
  moon.position.set(-5, 6, 2);
  scene.add(moon);

  // The red jump light: the main warm light in the cabin.
  const red = new THREE.PointLight(0xff3020, 1.0, 6, 2);
  red.position.copy(ctx.cabin?.jumpLightPos ?? new THREE.Vector3(-1, 1.75, 2.3));
  red.position.x += 0.15;
  scene.add(red);

  scene.fog = new THREE.FogExp2(0x05070c, 0.06);

  return { update() {} };
}

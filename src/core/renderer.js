// Renderer, scene and camera. Shared with every module through `ctx`.
import * as THREE from 'three';

// Pixel-ratio cap: iPhones report 3; default 2x is sharp and fast, ?pr= overrides for phone testing.
const MAX_PIXEL_RATIO = 2;
const PR_OVERRIDES = new Set([1.5, 2, 2.5, 3]);

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  const qPr = parseFloat(new URLSearchParams(location.search).get('pr'));
  const pr = PR_OVERRIDES.has(qPr) ? qPr : Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = new URLSearchParams(location.search).get('shadows') !== '0';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020306);

  // Camera = your eyes. Standing eye height in metres; the cockpit is towards -Z.
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 4000);
  camera.position.set(0, 1.6, 3.2);
  camera.rotation.order = 'YXZ';

  // The aircraft: everything that moves with the plane (cabin, stick, cabin lights, and you).
  // motion.js rolls and shakes this group; the world outside stays put.
  const plane = new THREE.Group();
  plane.name = 'plane';
  plane.add(camera);
  scene.add(plane);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return { THREE, renderer, scene, camera, plane, started: false };
}

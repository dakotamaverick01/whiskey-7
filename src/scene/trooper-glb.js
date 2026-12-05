// NEON-020: Proof-of-concept loader for a Draco-compressed GLB paratrooper (?glbman).
// Places one seated real-model man in the first starboard seat using the cabin's existing lights.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const DRACO_CDN = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/';
const MODEL_URL = 'assets/men/proof-man.glb';

export function loadGlbMan(ctx, seat, onLoaded) {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_CDN);

  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  loader.load(
    MODEL_URL,
    (gltf) => {
      const root = gltf.scene;
      root.name = 'proofManGlb';

      // Match the code-built seated men's scale and seat transform.
      // Model origin is at seat-top center (soles at y = -0.47 m), facing +Z in glTF.
      // In stick.js, seat.quaternion assumes the figure faces +X (port) or -X (starboard via facing = PI),
      // so rotating the model +PI/2 around Y aligns glTF +Z with the trooper's local +X.
      const holder = new THREE.Group();
      holder.name = 'proofManHolder';
      root.rotation.y = Math.PI / 2;
      holder.add(root);

      holder.position.copy(seat.position);
      holder.quaternion.copy(seat.quaternion);
      const s = seat.size || 1;
      holder.scale.setScalar(s);

      ctx.plane.add(holder);
      draco.dispose();
      if (onLoaded) onLoaded(holder);
    },
    undefined,
    (err) => {
      console.error('Failed to load proof-man.glb:', err);
      draco.dispose();
    },
  );
}

// The aircraft's movement: a slow roll and pitch in the night air, a gentle rise and fall, and the
// fine vibration of two radial engines. Moves ctx.plane (cabin, stick, cabin lights and you);
// the world outside stays still, so through the door the horizon seems to tilt.
// Later stages turn it up through ctx.motion.intensity (1 = calm cruise; the flak run-in ≈ 3–4).
import * as THREE from 'three';

// Smooth, non-repeating wobble from a few sine waves at unrelated speeds (returns about -1…1).
const wave = (t, a, b, c) => (Math.sin(t * a) * 0.5 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * c + 4.1) * 0.2);

const ROLL = THREE.MathUtils.degToRad(1.1);      // degrees of bank at intensity 1
const PITCH = THREE.MathUtils.degToRad(0.45);
const HEAVE = 0.035;                              // metres of rise and fall
const BUZZ = 0.0012;                              // engine vibration, metres

export function create(ctx) {
  const plane = ctx.plane;
  const state = { intensity: new URLSearchParams(location.search).has('still') ? 0 : 1, jolt: 0 };
  ctx.motion = state;

  // A sudden bump (flak, turbulence): ctx.motion.bump(strength). Decays over about a second.
  state.bump = (strength = 1) => { state.jolt = Math.min(3, state.jolt + strength); };

  return {
    update(dt, t) {
      const k = state.intensity;
      state.jolt *= Math.exp(-dt * 2.5);
      const j = state.jolt;
      plane.rotation.z = (wave(t, 0.31, 0.53, 0.97) * ROLL + Math.sin(t * 9) * j * 0.01) * (k + j * 0.5);
      plane.rotation.x = wave(t, 0.43, 0.71, 1.31) * PITCH * k;
      plane.position.y = wave(t, 0.62, 1.07, 1.73) * HEAVE * k + Math.sin(t * 13) * j * 0.02
        + (Math.sin(t * 157) + Math.sin(t * 211)) * BUZZ * Math.min(k, 1);
    },
  };
}

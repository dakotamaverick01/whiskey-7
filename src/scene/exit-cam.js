// You in the door (NEON-059): smooth camera takeover for the final 2.3 s when you reach the door.
// Turns to face out of the jump door, pitches slightly down toward the dark ground and slipstream,
// adds a faint fast wind shake (off with ?noshake), then a short forward lurch out into the night
// before holding for the fade (NEON-057). Testable with ?exittest or ctx.exitCam.start().
const DURATION = 2.3;
const T_TURN = 0.78;          // 0.00 -> 0.78 s: step into doorway and turn to face out
const T_HOLD = 1.62;          // 0.78 -> 1.62 s: beat in the door looking down into the black
// 1.62 -> 2.30 s: short forward lurch out through the opening

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const shortAngle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Deterministic fast wind buffet (summed high-frequency waves, zero allocations).
function windBuffet(t, seed) {
  return (
    Math.sin(t * 23.7 + seed) * 0.50 +
    Math.sin(t * 31.3 + seed * 1.7 + 1.9) * 0.32 +
    Math.sin(t * 41.1 + seed * 2.3 + 4.1) * 0.18
  );
}

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  const noShake = params.has('noshake');
  const exitTest = params.has('exittest');
  const cam = ctx.camera;
  const door = ctx.cabin?.door || { z0: 2.85, z1: 3.75 };
  const doorX = ctx.cabin?.doorPos?.x ?? -1.03;
  const doorZ = (door.z0 + door.z1) / 2;

  // Target poses: doorway threshold -> leaning at sill -> lurching out into the slipstream.
  const doorYaw = Math.PI / 2 - 0.12;   // facing port (-X) out of the door, slightly aft
  const pTurn = { x: doorX + 0.36, y: 1.56, z: doorZ - 0.02, yaw: doorYaw, pitch: -0.22 };
  const pHold = { x: doorX + 0.20, y: 1.52, z: doorZ + 0.04, yaw: doorYaw - 0.04, pitch: -0.32 };
  const pOut  = { x: doorX - 0.18, y: 1.24, z: doorZ + 0.28, yaw: doorYaw - 0.12, pitch: -0.50 };

  let active = false;
  let elapsed = 0;
  let testArmed = exitTest;
  const startPose = { x: 0, y: 1.6, z: 2.6, yaw: Math.PI, pitch: 0 };

  function start() {
    if (active) return Math.max(0, DURATION - elapsed);
    active = true;
    elapsed = 0;
    // the owner 10 Dec: flicker looking out of the door = trailing static lines whipping across the lens. Hide them for
    // your exit (you look forward over the wing; they stream aft and are gone in the fade anyway).
    const lines = ctx.plane?.getObjectByName('staticLines'); if (lines) lines.visible = false;
    startPose.x = cam.position.x;
    startPose.y = cam.position.y;
    startPose.z = cam.position.z;
    startPose.yaw = cam.rotation.y;
    startPose.pitch = cam.rotation.x;
    return DURATION;
  }

  ctx.exitCam = {
    start,
    get active() { return active; },
    get t() { return elapsed; },
    get duration() { return DURATION; },
  };

  return {
    update(dt, t) {
      if (testArmed && ctx.started) {
        testArmed = false;
        ctx.lighting?.setJumpLight?.('green');
        cam.position.set(-0.08, 1.60, doorZ - 0.65);
        cam.rotation.set(-0.04, Math.PI, 0);
        start();
      }
      if (!active) return;

      elapsed += dt;
      const e = Math.min(elapsed, DURATION);

      let x, y, z, yaw, pitch, roll = 0, windK = 0;
      if (e <= T_TURN) {
        const k = smooth(e / T_TURN);
        x = startPose.x + (pTurn.x - startPose.x) * k;
        y = startPose.y + (pTurn.y - startPose.y) * k;
        z = startPose.z + (pTurn.z - startPose.z) * k;
        yaw = startPose.yaw + shortAngle(startPose.yaw, pTurn.yaw) * k;
        pitch = startPose.pitch + (pTurn.pitch - startPose.pitch) * k;
        windK = 0.45 * k;
      } else if (e <= T_HOLD) {
        const k = smooth((e - T_TURN) / (T_HOLD - T_TURN));
        x = pTurn.x + (pHold.x - pTurn.x) * k;
        y = pTurn.y + (pHold.y - pTurn.y) * k;
        z = pTurn.z + (pHold.z - pTurn.z) * k;
        yaw = pTurn.yaw + (pHold.yaw - pTurn.yaw) * k;
        pitch = pTurn.pitch + (pHold.pitch - pTurn.pitch) * k;
        roll = 0.025 * k;
        windK = 0.45 + 0.35 * k;
      } else {
        const u = clamp((e - T_HOLD) / (DURATION - T_HOLD), 0, 1);
        const k = u * u * (2.2 - 1.2 * u);   // brisk forward lurch out of the door
        x = pHold.x + (pOut.x - pHold.x) * k;
        y = pHold.y + (pOut.y - pHold.y) * (u * u);
        z = pHold.z + (pOut.z - pHold.z) * k;
        yaw = pHold.yaw + (pOut.yaw - pHold.yaw) * k;
        pitch = pHold.pitch + (pOut.pitch - pHold.pitch) * k;
        roll = 0.025 + 0.095 * smooth(u);
        windK = 0.80 + 0.35 * Math.sin(u * Math.PI);
      }

      // After DURATION, hold final pose for the fade while tapering wind shake gently.
      const fadeOut = elapsed > DURATION ? Math.max(0, 1 - (elapsed - DURATION) / 0.6) : 1;
      let ox = 0, oy = 0, oz = 0, rx = 0, ry = 0, rz = 0;
      if (!noShake && windK * fadeOut > 0.001) {
        const wk = windK * fadeOut;
        const rotA = 0.42 * DEG * wk;
        const posA = 0.004 * wk;
        rx = windBuffet(t, 1.3) * rotA;
        ry = windBuffet(t, 7.9) * rotA * 0.85;
        rz = windBuffet(t, 19.4) * rotA * 1.1;
        ox = windBuffet(t, 31.1) * posA;
        oy = windBuffet(t, 47.7) * posA;
        oz = windBuffet(t, 61.3) * posA * 0.6;
      }

      cam.position.set(x + ox, y + oy, z + oz);
      cam.rotation.set(pitch + rx, yaw + ry, roll + rz);
    },
  };
}

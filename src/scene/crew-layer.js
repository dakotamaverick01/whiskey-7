// Code animation layer for skinned crew men (NEON-046): breathing, plane sway,
// flak flinch, and red-light look-up, applied additively after AnimationMixer.update().
import * as THREE from 'three';

const YAW_MAX = THREE.MathUtils.degToRad(70);
const PITCH_MAX = THREE.MathUtils.degToRad(35);
const EYE_HEIGHT = 0.74;
const FLINCH_DUR = 0.42;

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const _eu = new THREE.Euler();
const _dq = new THREE.Quaternion();
const _dir = new THREE.Vector3();
const _invQ = new THREE.Quaternion();
const _rotY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);

function addRot(bone, rx, ry, rz) {
  if (!bone || (!rx && !ry && !rz)) return;
  _dq.setFromEuler(_eu.set(rx, ry, rz, 'XYZ'));
  bone.quaternion.multiply(_dq);
}

export function createCrewLayer(ctx) {
  let prevJolt = ctx.motion?.jolt ?? 0;
  let flakStarted = false;

  function initMan(man, rand) {
    const bones = {};
    man.root.traverse((o) => {
      if (o.isBone) bones[o.name] = o;
    });
    man.bones = bones;
    man.layer = {
      breathPhase: rand() * Math.PI * 2,
      breathHz: (12 + rand() * 6) / 60, // 12-18 breaths/min
      swayLag: 0.05 + rand() * 0.2,
      swayRoll: 0,
      swayPitch: 0,
      flinchDelay: 0,
      flinchAge: -1,
      flinchAmp: 0,
      flinchDelayBase: 0.05 + rand() * 0.15,
      lookPhase: 'idle',
      lookTimer: rand() * 1.5,
      lookWeight: 0,
      lookHoldDur: 2 + rand() * 2,
      lookRestDur: 8 + rand() * 7,
      firstRedDelay: rand() * 1.5,
    };
  }

  function isJumpLightRed() {
    const mats = ctx.cabin?.materials;
    if (!mats) return false;
    const redR = mats.redLamp?.color?.r ?? 0;
    const greenG = mats.greenLamp?.color?.g ?? 0;
    return redR > 0.05 && greenG < 0.2;
  }

  function stepTimers(men, dt) {
    const motion = ctx.motion;
    const look = ctx.lighting?.look;
    if (look === 'c' || look === 'b' || (motion?.intensity ?? 1) >= 2.2) flakStarted = true;

    const joltNow = motion?.jolt ?? 0;
    const joltJump = joltNow - prevJolt;
    prevJolt = joltNow;
    const bumpTriggered = joltJump >= 0.12;
    const bumpStrength = bumpTriggered ? clamp(joltJump * 0.9, 0.25, 1.5) : 0;

    const targetRoll = ctx.plane?.rotation?.z ?? 0;
    const targetPitch = ctx.plane?.rotation?.x ?? 0;
    const redOn = isJumpLightRed();

    for (let i = 0; i < men.length; i++) {
      const m = men[i];
      if (!m.holder.visible) continue;
      const st = m.layer;

      // 1. Breathing (12-18/min, faster after flak starts)
      const hz = st.breathHz * (flakStarted ? 1.45 : 1.0);
      st.breathPhase = (st.breathPhase + dt * hz * Math.PI * 2) % (Math.PI * 2);

      // 2. Sway lag (0.05-0.25 s behind plane roll/pitch)
      const k = 1 - Math.exp(-dt / st.swayLag);
      st.swayRoll += (targetRoll - st.swayRoll) * k;
      st.swayPitch += (targetPitch - st.swayPitch) * k;

      // 3. Flinch on bump
      if (bumpTriggered) {
        st.flinchDelay = st.flinchDelayBase;
        st.flinchAmp = Math.max(st.flinchAmp, bumpStrength);
      }
      if (st.flinchDelay > 0) {
        st.flinchDelay -= dt;
        if (st.flinchDelay <= 0) st.flinchAge = 0;
      } else if (st.flinchAge >= 0) {
        st.flinchAge += dt;
        if (st.flinchAge >= FLINCH_DUR) {
          st.flinchAge = -1;
          st.flinchAmp = 0;
        }
      }

      // 4. Red light look-up state machine
      if (redOn) {
        if (st.lookPhase === 'idle') {
          st.lookPhase = 'wait';
          st.lookTimer = st.firstRedDelay;
        }
        st.lookTimer -= dt;
        if (st.lookPhase === 'wait' && st.lookTimer <= 0) {
          st.lookPhase = 'up';
          st.lookTimer = 0.6;
        } else if (st.lookPhase === 'up') {
          st.lookWeight = smooth(1 - st.lookTimer / 0.6);
          if (st.lookTimer <= 0) {
            st.lookWeight = 1;
            st.lookPhase = 'hold';
            st.lookTimer = st.lookHoldDur;
          }
        } else if (st.lookPhase === 'hold' && st.lookTimer <= 0) {
          st.lookPhase = 'down';
          st.lookTimer = 0.6;
        } else if (st.lookPhase === 'down') {
          st.lookWeight = smooth(Math.max(0, st.lookTimer / 0.6));
          if (st.lookTimer <= 0) {
            st.lookWeight = 0;
            st.lookPhase = 'rest';
            st.lookTimer = st.lookRestDur;
          }
        } else if (st.lookPhase === 'rest' && st.lookTimer <= 0) {
          st.lookPhase = 'up';
          st.lookTimer = 0.6;
        }
      } else {
        st.lookPhase = 'idle';
        st.lookWeight = Math.max(0, st.lookWeight - dt * 2.0);
      }
    }
  }

  function applyMan(man) {
    const b = man.bones;
    const st = man.layer;
    if (!b || !st) return;

    // Breathing: chest lifts slightly on inhale
    const breath = 0.5 - 0.5 * Math.cos(st.breathPhase);
    addRot(b.spine_02, -0.032 * breath, 0, 0);
    addRot(b.spine_03, -0.025 * breath, 0, 0);

    // Plane sway: lean against roll (+X_plane for port, -X_plane for starboard)
    const leanFwd = (man.side < 0 ? 1 : -1) * st.swayRoll * 2.4;
    const leanSide = st.swayPitch * 2.0;
    addRot(b.spine_02, leanFwd * 0.55, 0, leanSide * 0.55);
    addRot(b.spine_03, leanFwd * 0.35, 0, leanSide * 0.35);
    addRot(b.neck_01, leanFwd * 0.25, 0, leanSide * 0.25);

    // Flinch: head down + shoulders up for ~0.42 s
    if (st.flinchAge >= 0) {
      const p = st.flinchAge / FLINCH_DUR;
      const env = p < 0.18 ? p / 0.18 : Math.pow(Math.max(0, 1 - (p - 0.18) / 0.82), 1.4);
      const f = env * st.flinchAmp;
      addRot(b.Head, 0.24 * f, 0, 0);
      addRot(b.neck_01, 0.11 * f, 0, 0);
      addRot(b.spine_03, 0.05 * f, 0, 0);
      addRot(b.clavicle_l, 0.04 * f, 0, 0.18 * f);
      addRot(b.clavicle_r, 0.04 * f, 0, -0.18 * f);
    }

    // Look up at red jump light (neck 40%, head 60%, clamped ±70° yaw, ±35° pitch)
    if (st.lookWeight > 0.001 && ctx.cabin?.jumpLightPos) {
      const jpos = ctx.cabin.jumpLightPos;
      const sz = man.holder.scale.y || 1;
      _dir.set(jpos.x - man.holder.position.x, jpos.y - (man.holder.position.y + EYE_HEIGHT * sz), jpos.z - man.holder.position.z);
      _invQ.copy(man.holder.quaternion).invert();
      _dir.applyQuaternion(_invQ).applyQuaternion(_rotY);
      const yaw = clamp(Math.atan2(_dir.x, _dir.z), -YAW_MAX, YAW_MAX) * st.lookWeight;
      const pitch = clamp(-Math.atan2(_dir.y, Math.hypot(_dir.x, _dir.z)), -PITCH_MAX, PITCH_MAX) * st.lookWeight;
      addRot(b.neck_01, pitch * 0.4, yaw * 0.4, 0);
      addRot(b.Head, pitch * 0.6, yaw * 0.6, 0);
    }
  }

  return { initMan, stepTimers, applyMan };
}

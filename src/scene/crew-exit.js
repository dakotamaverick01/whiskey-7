// Door & exit animation layer split from crew-stick.js (NEON-059).
// Handles jumpmaster in the door (one arm out) and each man's 3-phase exit:
// turn into the door -> short beat bracing both hands on the door edges -> quick step out and down
// through the opening along the slipstream (pitching forward, never sinking through the floor).
import * as THREE from 'three';

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const _dq = new THREE.Quaternion();
const _eu = new THREE.Euler();
const _pitchAxis = new THREE.Vector3(0, 0, 1);

const addRot = (b, rx, ry = 0, rz = 0) => {
  if (b && (rx || ry || rz)) b.quaternion.multiply(_dq.setFromEuler(_eu.set(rx, ry, rz, 'XYZ')));
};

// Update door/exit state for one man. Returns true if the man is actively exiting (so crew-stick
// should not run aisle shuffle/arm logic over him).
export function stepDoorExit(st, pos, dt, doorX, doorZ0, info) {
  const phase = info?.phase || null;
  const exiting = phase === 'turn' || phase === 'brace' || phase === 'leap';
  const inDoor = !exiting && (
    (info && info.slot === 0 && info.state === 'standing') ||
    (Math.abs(pos.x - (doorX + 0.55)) < 0.16 && pos.z > doorZ0 - 0.45)
  );

  st.doorW += ((inDoor ? 1 : 0) - st.doorW) * Math.min(1, dt * 7);
  st.exitPhase = exiting ? phase : null;
  st.exitFrac = info && info.phaseDur > 0 ? clamp(info.phaseT / info.phaseDur, 0, 1) : 0;
  st.exitIsJm = Boolean(info?.isJm);

  if (exiting) {
    if (st.state !== 'door') { st.state = 'door'; st.exitT = 0; }
    st.exitT += dt;
    st.shW = Math.max(0, st.shW - dt * 8);
    // Drop right hand off the overhead cable as he turns to brace on the door edges.
    st.armW = Math.max(0, st.armW - dt * 7);
    return true;
  }
  return false;
}

// Apply holder transform adjustments (forward pitch into the slipstream on leap, zero floor sink).
export function applyDoorHolder(st, holder, baseY, posY) {
  if (st.state !== 'door') {
    holder.position.y = baseY + posY;
    return;
  }
  // Keep feet at or above floor level during turn & brace; posY drops only after clearing doorX.
  const y = st.exitPhase === 'leap' ? baseY + posY : baseY + Math.max(0, posY);
  holder.position.y = y;
  if (st.exitPhase === 'leap') {
    const pitch = 0.55 * smooth(st.exitFrac);
    holder.quaternion.multiply(_dq.setFromAxisAngle(_pitchAxis, -pitch));
  }
}

// Apply procedural bone offsets for jumpmaster/man waiting in the door and during turn/brace/leap.
export function applyDoorBones(st) {
  const b = st.man.bones;
  if (!b) return false;
  const r = (n, x, y = 0, z = 0) => addRot(b[n], x, y, z);
  let hit = false;

  // Standing in the door waiting for GO (jumpmaster has one arm out on the door frame).
  const d = st.doorW;
  if (d > 0.005 && st.state !== 'door') {
    r('thigh_l', -0.18 * d); r('calf_l', 0.30 * d); r('foot_l', -0.12 * d);
    r('thigh_r', -0.14 * d); r('calf_r', 0.24 * d); r('foot_r', -0.10 * d);
    r('spine_01', 0.14 * d); r('spine_02', 0.10 * d); r('Head', -0.12 * d);
    if (st.exitIsJm) {
      // Jumpmaster: left arm extended out to the door edge, right hand braced on aft jamb.
      r('upperarm_l', 0.85 * d, 0.32 * d, 0.45 * d); r('lowerarm_l', 0.22 * d);
      r('upperarm_r', 0.35 * d, -0.18 * d, -0.22 * d); r('lowerarm_r', 0.42 * d);
    } else {
      r('upperarm_l', 0.52 * d, 0.22 * d, 0.24 * d); r('lowerarm_l', 0.35 * d);
      r('upperarm_r', 0.44 * d, -0.18 * d, -0.20 * d); r('lowerarm_r', 0.30 * d);
    }
    hit = true;
  }

  // Active 3-phase door exit.
  if (st.state === 'door') {
    const ph = st.exitPhase;
    const f = smooth(st.exitFrac);
    if (ph === 'turn') {
      // Turning into the door opening, hands coming up toward the two door edges.
      r('thigh_l', -0.14 * f); r('calf_l', 0.22 * f);
      r('thigh_r', -0.10 * f); r('calf_r', 0.18 * f);
      r('spine_01', 0.14 * f); r('spine_02', 0.08 * f);
      r('upperarm_l', 0.62 * f, 0.28 * f, 0.22 * f); r('lowerarm_l', 0.40 * f);
      r('upperarm_r', 0.62 * f, -0.28 * f, -0.22 * f); r('lowerarm_r', 0.40 * f);
      hit = true;
    } else if (ph === 'brace') {
      // Short beat: both hands forward gripping the door edges, slight athletic knee flex, leaning out.
      const set = 0.85 + 0.15 * Math.sin(f * Math.PI);
      r('thigh_l', -0.20 * set); r('calf_l', 0.34 * set); r('foot_l', -0.14 * set);
      r('thigh_r', -0.22 * set); r('calf_r', 0.36 * set); r('foot_r', -0.14 * set);
      r('spine_01', 0.20 * set); r('spine_02', 0.12 * set); r('Head', -0.14 * set);
      r('upperarm_l', 0.92 * set, 0.34 * set, 0.28 * set); r('lowerarm_l', 0.28 * set);
      r('upperarm_r', 0.92 * set, -0.34 * set, -0.28 * set); r('lowerarm_r', 0.28 * set);
      hit = true;
    } else if (ph === 'leap') {
      // Quick step out and down: lead leg steps out, trail leg pushes off, torso leans into slipstream,
      // arms push off door edges then tuck toward reserve.
      const push = 1 - f;
      r('thigh_l', -0.45 * f - 0.18 * push); r('calf_l', 0.25 * push + 0.30 * f);
      r('thigh_r', 0.32 * f - 0.18 * push); r('calf_r', 0.28 * push + 0.42 * f);
      r('spine_01', 0.22 + 0.20 * f); r('spine_02', 0.14 + 0.14 * f); r('Head', -0.18);
      r('upperarm_l', 0.90 * push + 0.30 * f, 0.32 * push, 0.26 * push);
      r('lowerarm_l', 0.28 * push + 0.75 * f);
      r('upperarm_r', 0.90 * push + 0.30 * f, -0.32 * push, -0.26 * push);
      r('lowerarm_r', 0.28 * push + 0.75 * f);
      hit = true;
    }
  }
  return hit;
}

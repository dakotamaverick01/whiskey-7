// C3 runtime (NEON-053 / 053b): stand-up walk with spacing guard, hand-on-cable, shuffle and exit.
import * as THREE from 'three';

const FACING_YAW_OFFSET = 0; // rig +Z aligns with holder +X via crew.js rotation.y = pi/2
const HOOK_UP_T = 216, HOOK_WAVE = 3.0, SKIP_RISE_T = 214;
const STAND_XFADE = 0.25, HOOK_XFADE = 0.25, CROUCH_DUR = 0.25;
const WALK_MAX_SPEED = 1.05, WALK_EASE_IN = 0.25, WALK_DONE_DIST = 0.03;
const GUARD_DIST = 0.33, LANE_PORT_X = -0.40, LANE_STBD_X = 0.36, SHUFFLE_MIN_SPEED = 0.06;

// Right-arm correction in hooking/hooked/shuffling to place hand_r on x = 0, y = 1.74 cable.
const ARM_CLAV_X = 0.10;
const ARM_UP_X = 0.18;
const ARM_UP_Z = -0.68;
const ARM_LOW_X = 0.25;
const ARM_LOW_Z = -0.38;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const _up = new THREE.Vector3(0, 1, 0), _vec = new THREE.Vector3(), _pos = new THREE.Vector3(), _scl = new THREE.Vector3();
const _mat = new THREE.Matrix4(), _invP = new THREE.Matrix4();
const _quat = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _qA = new THREE.Quaternion(), _eu = new THREE.Euler();

const addRot = (b, rx, ry = 0, rz = 0) => {
  if (b && (rx || ry || rz)) b.quaternion.multiply(_dq.setFromEuler(_eu.set(rx, ry, rz, 'XYZ')));
};
const quatYaw = (q) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
const shortAngle = (a, b, side) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return Math.abs(d) > 3.0 && side ? (side < 0 ? -Math.PI : Math.PI) : d;
};

// Keep PropertyMixer writing constant 2-key STEP tracks every frame so addRot never accumulates.
function unfreezeClip(clip) {
  if (!clip) return;
  for (const tr of clip.tracks) {
    if (tr.times.length === 2 && tr.values.length === 8) {
      const v = tr.values, mx = v[0] + 0.002, k = 1 / (Math.hypot(mx, v[1], v[2], v[3]) || 1);
      tr.times = new Float32Array([tr.times[0], (tr.times[0] + tr.times[1]) * 0.5, tr.times[1]]);
      tr.values = new Float32Array([v[0], v[1], v[2], v[3], mx * k, v[1] * k, v[2] * k, v[3] * k, v[4], v[5], v[6], v[7]]);
      tr.setInterpolation(THREE.InterpolateLinear);
    }
  }
}

export function createCrewStick(ctx, men, entries) {
  const q = new URLSearchParams(location.search);
  const isStory = q.has('story'), bench = q.has('bench'), c3Debug = q.has('c3debug');
  const initialT = isStory ? (Number(q.get('t')) || 0) : 0;
  let storyT = initialT, debugT = 0;

  const standing = ctx.stick?.standing || null;
  if (standing) standing.visible = false;
  const seats = ctx.stick?.seats || [], door = ctx.cabin?.door || { z0: 2.3, z1: 3.1 };
  const doorX = ctx.cabin?.doorPos?.x ?? -1.13, doorZ0 = door.z0;

  const order = seats.map((seat, i) => ({ i, seat }))
    .sort((a, b) => (b.seat.role === 'jumpmaster') - (a.seat.role === 'jumpmaster') || b.seat.z - a.seat.z)
    .map(({ i }) => i);
  const slotOf = new Int32Array(seats.length);
  order.forEach((i, slot) => { slotOf[i] = slot; });
  const count = Math.max(1, seats.length);

  const byName = new Map(entries.map((e) => [e.name, e]));
  const standEntry = byName.get('move_stand_up') || null;
  const hookEntry = byName.get('move_hook_up') || null;
  const hookedEntry = byName.get('idle_hooked') || null;
  unfreezeClip(hookEntry?.clip);
  unfreezeClip(hookedEntry?.clip);
  const rand = seeded(19440606);

  const states = men.map((man) => {
    const slot = slotOf[man.seatIndex] ?? 0, p = man.holder.position, sy = quatYaw(man.holder.quaternion);
    return {
      man, slot, seatY: p.y, seatPos: p.clone(), seatQuat: man.holder.quaternion.clone(), seatYaw: sy,
      scale: man.holder.scale.x || 1, state: 'seated', seen: false,
      riseD: Math.max(0, (rand() - 0.5) * 0.24), riseT: 0,
      riseSpd: 0.9 + rand() * 0.2, hookSpd: 0.92 + rand() * 0.16, idleSpd: 0.9 + rand() * 0.2, idlePh: rand(),
      hookAt: HOOK_UP_T + (slot / Math.max(1, count - 1)) * HOOK_WAVE, act: null, fading: [],
      walking: false, wt: 0, wx: p.x, wz: p.z, wy: sy, cx: p.x, cz: p.z, px: 0, pz: 0, hasPrev: false,
      shP: rand() * Math.PI * 2, shF: Math.PI / (0.31 + rand() * 0.08), shS: rand() < 0.5 ? 1 : -1,
      shW: 0, armW: 0, doorW: 0, exitT: 0,
    };
  });

  function playClip(st, clip, loop, speed, xfade, startFrac = 0) {
    if (!clip) return null;
    const { man } = st, next = man.mixer.clipAction(clip), prev = man.mixer._actions || [];
    for (let i = 0; i < prev.length; i++) {
      const a = prev[i];
      if (a !== next && (a.isRunning() || a.getEffectiveWeight() > 0.001)) {
        if (xfade > 0) { a.fadeOut(xfade); st.fading.push({ action: a, t: xfade + 0.08 }); }
        else a.stop();
      }
    }
    next.stop().reset().setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop; next.timeScale = speed; next.enabled = true; next.setEffectiveWeight(1);
    if (startFrac > 0) next.time = startFrac * clip.duration;
    if (xfade > 0) next.fadeIn(xfade);
    next.play();
    man.action = st.act = next;
    if (xfade === 0) man.mixer.update(0);
    return next;
  }

  function applyBones(st) {
    const b = st.man.bones;
    if (!b) return false;
    const r = (n, x, y = 0, z = 0) => addRot(b[n], x, y, z);
    let hit = false;
    const w = st.shW, aw = st.armW * (1 - st.doorW), d = st.doorW;
    if (w > 0.005) {
      const s = Math.sin(st.shP) * st.shS, dip = Math.abs(Math.cos(st.shP));
      const l = Math.max(0, s), ri = Math.max(0, -s);
      r('thigh_l', (-0.10 - 0.24 * l + 0.10 * ri) * w); r('calf_l', (0.16 + 0.28 * l) * w); r('foot_l', -0.08 * l * w);
      r('thigh_r', (-0.10 - 0.24 * ri + 0.10 * l) * w); r('calf_r', (0.16 + 0.28 * ri) * w); r('foot_r', -0.08 * ri * w);
      r('pelvis', 0.04 * dip * w, 0.05 * s * w, 0.045 * s * w);
      r('spine_01', (0.06 + 0.03 * dip) * w, -0.04 * s * w, -0.035 * s * w);
      r('spine_02', 0.04 * w, 0, -0.02 * s * w);
      if (st.armW < 0.05) r('upperarm_r', -0.08 * w);
      hit = true;
    }
    if (aw > 0.005) {
      r('clavicle_r', ARM_CLAV_X * aw);
      r('upperarm_r', ARM_UP_X * aw, 0, ARM_UP_Z * aw);
      r('lowerarm_r', ARM_LOW_X * aw, 0, ARM_LOW_Z * aw);
      hit = true;
    }
    if (d > 0.005) {
      r('thigh_l', -0.26 * d); r('calf_l', 0.44 * d); r('foot_l', -0.18 * d);
      r('thigh_r', -0.26 * d); r('calf_r', 0.44 * d); r('foot_r', -0.18 * d);
      r('spine_01', 0.18 * d); r('spine_02', 0.12 * d); r('Head', -0.16 * d);
      r('upperarm_l', 0.55 * d, 0.25 * d, 0.25 * d); r('lowerarm_l', 0.35 * d);
      r('upperarm_r', 0.45 * d, -0.20 * d, -0.20 * d); r('lowerarm_r', 0.30 * d);
      hit = true;
    }
    if (st.state === 'door') {
      const t = st.exitT, cr = t < CROUCH_DUR ? smooth(t / CROUCH_DUR) : Math.max(0, 1 - (t - CROUCH_DUR) / 0.2);
      const pu = t > CROUCH_DUR ? smooth((t - CROUCH_DUR) / 0.22) : 0, a = cr + pu * 0.8;
      r('thigh_l', -0.36 * cr + 0.24 * pu); r('calf_l', 0.58 * cr + 0.22 * pu);
      r('thigh_r', -0.36 * cr + 0.14 * pu); r('calf_r', 0.58 * cr + 0.28 * pu);
      r('spine_01', 0.22 * cr + 0.28 * pu); r('spine_02', 0.14 * cr + 0.16 * pu);
      r('upperarm_l', 0.28 * a, 0.18 * pu); r('lowerarm_l', 0.55 * a);
      r('upperarm_r', 0.28 * a, -0.18 * pu); r('lowerarm_r', 0.55 * a);
      hit = true;
    }
    return hit;
  }

  function isBlocked(idx, nx, nz, cx, cz) {
    const st = states[idx];
    for (let j = 0; j < states.length; j++) {
      if (j === idx) continue;
      const o = states[j];
      if (o.state === 'gone' || o.state === 'seated') continue;
      const dNext = Math.hypot(nx - o.cx, nz - o.cz);
      if (dNext < GUARD_DIST && dNext < Math.hypot(cx - o.cx, cz - o.cz) && (!o.walking || o.slot < st.slot || dNext < 0.29)) return true;
    }
    return false;
  }

  return {
    update(dt) {
      if (standing && standing.visible) standing.visible = false;
      if (isStory && ctx.started && !bench) storyT += dt;
      if (!standing) return;
      _invP.copy(ctx.plane.matrixWorld).invert();
      let cntR = 0, cntS = 0, cntH = 0, cntG = 0;

      for (let i = 0; i < states.length; i++) {
        const st = states[i], { man } = st, h = man.holder;
        for (let k = st.fading.length - 1; k >= 0; k--) {
          if ((st.fading[k].t -= dt) <= 0) {
            if (st.fading[k].action !== st.act) st.fading[k].action.stop();
            st.fading.splice(k, 1);
          }
        }
        if (st.state === 'gone') { cntG++; continue; }
        standing.getMatrixAt(man.seatIndex, _mat);
        _mat.decompose(_pos, _quat, _scl);
        if (_scl.x <= 0.01) {
          if (st.seen) { st.state = 'gone'; h.visible = false; man.mixer.stopAllAction(); cntG++; }
          continue;
        }
        st.seen = true;
        const tYaw = quatYaw(_quat) + FACING_YAW_OFFSET;

        if (st.state === 'seated') {
          if (initialT >= SKIP_RISE_T) {
            man.c3 = true; st.state = initialT >= HOOK_UP_T + HOOK_WAVE ? 'hooked' : 'standing';
            st.armW = st.state === 'hooked' ? 1 : 0;
            playClip(st, hookedEntry?.clip, true, st.idleSpd, 0, st.idlePh);
            h.position.set(_pos.x, st.seatY + _pos.y, _pos.z); h.quaternion.setFromAxisAngle(_up, tYaw);
            st.cx = st.px = _pos.x; st.cz = st.pz = _pos.z; st.hasPrev = true;
          } else {
            if ((st.riseD -= dt) > 0) continue;
            man.c3 = true; st.state = 'rising'; st.riseT = 0;
            playClip(st, standEntry?.clip, false, st.riseSpd, STAND_XFADE); cntR++; continue;
          }
        }
        if (st.state === 'rising') {
          st.riseT += dt; h.position.copy(st.seatPos);
          h.quaternion.copy(st.seatQuat).slerp(_qA.setFromAxisAngle(_up, st.seatYaw), smooth(st.riseT / 0.6));
          if (man.bones?.pelvis) { man.bones.pelvis.getWorldPosition(_vec).applyMatrix4(_invP); st.cx = _vec.x; st.cz = _vec.z; }
          const dur = standEntry ? standEntry.clip.duration : 0;
          if (standEntry && !(st.act && st.act.time >= dur - 0.015) && st.riseT < dur / st.riseSpd + 0.12) { cntR++; continue; }
          if (man.bones?.pelvis) { st.wx = st.cx; st.wz = st.cz; }
          else {
            const [ox, oz] = standEntry?.endOffset || [0, 0];
            _vec.set(ox, 0, oz).applyAxisAngle(_up, st.seatYaw).multiplyScalar(st.scale);
            st.wx = st.seatPos.x + _vec.x; st.wz = st.seatPos.z + _vec.z;
          }
          st.wy = st.seatYaw + (standEntry?.endYaw || 0); st.walking = true; st.wt = 0; st.state = 'standing';
          playClip(st, hookedEntry?.clip, true, st.idleSpd, 0, st.idlePh);
          h.position.set(st.wx, st.seatY + _pos.y, st.wz); h.quaternion.setFromAxisAngle(_up, st.wy);
          st.cx = st.px = st.wx; st.cz = st.pz = st.wz; st.hasPrev = true; cntS++; continue;
        }
        if (st.walking) {
          const dzS = _pos.z - st.wz, dSlot = Math.hypot(_pos.x - st.wx, dzS);
          if (dSlot <= WALK_DONE_DIST) {
            st.walking = false; st.wx = _pos.x; st.wz = _pos.z; st.wy = tYaw; st.shW = Math.max(0, st.shW - dt * 5);
          } else {
            const gx = st.slot === 0 || Math.abs(dzS) < 0.24 ? _pos.x : (man.side < 0 ? LANE_PORT_X : LANE_STBD_X);
            const dx = gx - st.wx, dz = _pos.z - st.wz, gD = Math.hypot(dx, dz) || 1e-4;
            const stepD = Math.min(gD, WALK_MAX_SPEED * smooth((st.wt + dt) / WALK_EASE_IN) * dt);
            const nx = st.wx + (dx / gD) * stepD, nz = st.wz + (dz / gD) * stepD;
            let spd = 0;
            if (!isBlocked(i, nx, nz, st.wx, st.wz)) {
              st.wt += dt; spd = dt > 0.001 ? stepD / dt : 0; st.wx = nx; st.wz = nz;
              const mvY = Math.atan2(-dz, dx), wY = mvY + shortAngle(mvY, tYaw, man.side) * smooth(1 - clamp((dSlot - WALK_DONE_DIST) / 0.35, 0, 1));
              st.wy += clamp(shortAngle(st.wy, wY, man.side), -4.5 * dt, 4.5 * dt);
            } else { st.wt = 0; st.wy += clamp(shortAngle(st.wy, tYaw, man.side), -2.5 * dt, 2.5 * dt); }
            const tw = clamp(spd / 0.85, 0, 1);
            st.shW += (tw - st.shW) * Math.min(1, dt * 8);
            if (spd > SHUFFLE_MIN_SPEED) st.shP = (st.shP + dt * st.shF * (0.35 + 0.85 * tw)) % (Math.PI * 2);
          }
          h.position.set(st.wx, st.seatY + _pos.y, st.wz); h.quaternion.setFromAxisAngle(_up, st.wy);
          st.cx = st.wx; st.cz = st.wz;
        } else {
          h.position.set(_pos.x, st.seatY + _pos.y, _pos.z); h.quaternion.setFromAxisAngle(_up, tYaw);
          st.cx = _pos.x; st.cz = _pos.z;
        }

        const inAisle = (_pos.x > -0.26 && _pos.x < 0.18) || _pos.z > doorZ0 - 0.5;
        if (st.state === 'standing') {
          if (!st.walking && inAisle && (!isStory || storyT >= st.hookAt)) {
            if (hookEntry) { st.state = 'hooking'; playClip(st, hookEntry.clip, false, st.hookSpd, HOOK_XFADE); }
            else { st.state = 'hooked'; st.armW = 1; }
          }
        } else if (st.state === 'hooking') {
          const hDur = hookEntry ? hookEntry.clip.duration : 0;
          st.armW = Math.max(st.armW, smooth(hDur > 0 && st.act ? st.act.time / (hDur * 0.72) : 1));
          if (!st.act || st.act.time >= hDur - 0.28 || !st.act.isRunning()) {
            st.state = 'hooked'; st.armW = 1; playClip(st, hookedEntry?.clip, true, st.idleSpd, 0.30, st.idlePh);
          }
        } else {
          const speed = st.hasPrev && dt > 0.001 ? Math.hypot(st.cx - st.px, st.cz - st.pz) / dt : 0;
          const exit = (_pos.x < doorX + 0.45 && _pos.z > doorZ0 - 0.45) || _pos.y < -0.05;
          const inDoor = !exit && Math.abs(_pos.x - (doorX + 0.55)) < 0.14 && _pos.z > doorZ0 - 0.45;
          if (exit) {
            if (st.state !== 'door') { st.state = 'door'; st.exitT = 0; }
            st.exitT += dt; st.shW = Math.max(0, st.shW - dt * 6); st.armW = Math.max(0, st.armW - dt * 6);
          } else if (speed > SHUFFLE_MIN_SPEED && !st.walking) {
            st.state = 'shuffling'; st.armW = 1; st.shW = Math.min(1, st.shW + dt * 5.5); st.shP = (st.shP + dt * st.shF) % (Math.PI * 2);
          } else {
            st.armW = 1; st.shW = Math.max(0, st.shW - dt * 4.5);
            if (st.shW <= 0.01 && st.state === 'shuffling') st.state = 'hooked';
          }
          st.doorW += ((inDoor ? 1 : 0) - st.doorW) * Math.min(1, dt * 6);
        }
        if (st.shW > 0.005) h.position.y -= 0.022 * Math.abs(Math.cos(st.shP)) * st.shW;
        if (st.doorW > 0.005) h.position.y -= 0.055 * st.doorW;
        if (st.state === 'door') h.position.y -= 0.07 * (st.exitT < CROUCH_DUR ? smooth(st.exitT / CROUCH_DUR) : Math.max(0, 1 - (st.exitT - CROUCH_DUR) / 0.2));
        st.px = st.cx; st.pz = st.cz; st.hasPrev = true;
        if ((man.isNear || man.farDt === 0) && applyBones(st)) man.root.updateMatrixWorld(true);
        if (st.state === 'standing' || st.state === 'hooking') cntS++; else cntH++;
      }
      if (c3Debug) {
        const el = document.getElementById('w7-men-perf');
        if (el && ((debugT += dt) >= 0.25 || !el.textContent.includes(' · c3 '))) {
          debugT = 0;
          el.textContent = `${el.textContent.replace(/\s·\sc3\s\d+\/\d+\/\d+\/\d+$/, '')} · c3 ${cntR}/${cntS}/${cntH}/${cntG}`;
        }
      }
    },
  };
}

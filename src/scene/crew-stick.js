// C3 runtime (NEON-053): drives the 19 skinned men at stand-up (208 s) through hook-up,
// aisle shuffle, doorway turn and exit, reading slot positions/yaws out of ctx.stick.standing.
import * as THREE from 'three';

// Facing calibration: crew.js sets cloned.rotation.y = Math.PI / 2 so rig +Z aligns with holder +X,
// matching stick-moves.js's +X-facing stand-in -> zero extra yaw offset between holder and matrix.
const FACING_YAW_OFFSET = 0;

const HOOK_UP_T = 216;       // matches static-lines.js (read-only contract)
const HOOK_WAVE = 3.0;
const SKIP_RISE_T = 214;     // URLs jumped past stand-up start standing right away
const STAND_XFADE = 0.25;
const HOOK_XFADE = 0.25;
const CATCH_DUR = 0.35;      // <= 0.4 s eased catch-up from clip endOffset to stick-moves slot
const SHUFFLE_MIN_SPEED = 0.06;
const CROUCH_DUR = 0.25;

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, k) => a + (b - a) * k;
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

const _up = new THREE.Vector3(0, 1, 0);
const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _vec = new THREE.Vector3();
const _eu = new THREE.Euler();
const _dq = new THREE.Quaternion();
const _qA = new THREE.Quaternion();

function addRot(bone, rx, ry, rz) {
  if (!bone || (!rx && !ry && !rz)) return;
  _dq.setFromEuler(_eu.set(rx, ry, rz, 'XYZ'));
  bone.quaternion.multiply(_dq);
}

const quatYaw = (q) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));

function shortAngle(from, to, sideHint) {
  let d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  if (Math.abs(d) > 3.0 && sideHint) d = sideHint < 0 ? -Math.PI : Math.PI;
  return d;
}

export function createCrewStick(ctx, men, entries) {
  const params = new URLSearchParams(location.search);
  const isStory = params.has('story');
  const bench = params.has('bench');
  const c3Debug = params.has('c3debug');
  const initialT = isStory ? (Number(params.get('t')) || 0) : 0;
  let storyT = initialT;

  const standing = ctx.stick?.standing || null;
  if (standing) standing.visible = false;

  const seats = ctx.stick?.seats || [];
  const door = ctx.cabin?.door || { z0: 2.3, z1: 3.1 };
  const doorX = ctx.cabin?.doorPos?.x ?? -1.13;
  const doorZ0 = door.z0;

  // Exit & hook-up order: jumpmaster first, then door-end to front (matches stick-moves & static-lines).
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
  const rand = seeded(19440606);

  const states = men.map((man) => {
    const slot = slotOf[man.seatIndex] ?? 0;
    return {
      man,
      slot,
      seatY: man.holder.position.y,
      seatPos: man.holder.position.clone(),
      seatQuat: man.holder.quaternion.clone(),
      seatYaw: quatYaw(man.holder.quaternion),
      scale: man.holder.scale.x || 1,
      state: 'seated',
      seenStanding: false,
      riseDelay: Math.max(0, slot * 0.03 + (rand() - 0.5) * 0.30),
      riseElapsed: 0,
      riseSpeed: 0.9 + rand() * 0.2,
      hookSpeed: 0.92 + rand() * 0.16,
      idleSpeed: 0.9 + rand() * 0.2,
      idlePhase: rand(),
      hookAt: HOOK_UP_T + (slot / Math.max(1, count - 1)) * HOOK_WAVE,
      activeAction: null,
      fadingOut: [],
      catchT: -1,
      catchFromX: 0,
      catchFromZ: 0,
      catchFromYaw: 0,
      prevX: 0,
      prevZ: 0,
      hasPrev: false,
      shufflePhase: rand() * Math.PI * 2,
      shuffleFreq: Math.PI / (0.31 + rand() * 0.08),
      shuffleSide: rand() < 0.5 ? 1 : -1,
      shuffleWeight: 0,
      doorWeight: 0,
      exitTimer: 0,
    };
  });

  function playClip(st, clip, { loop = false, speed = 1, xfade = 0.25, startFrac = 0 } = {}) {
    if (!clip) return null;
    const { man } = st;
    const next = man.mixer.clipAction(clip);
    const prev = man.mixer._actions || [];
    for (let i = 0; i < prev.length; i++) {
      const a = prev[i];
      if (a === next) continue;
      if (a.isRunning() || a.getEffectiveWeight() > 0.001) {
        if (xfade > 0) { a.fadeOut(xfade); st.fadingOut.push({ action: a, t: xfade + 0.08 }); }
        else a.stop();
      }
    }
    next.stop().reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.timeScale = speed;
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (startFrac > 0) next.time = startFrac * clip.duration;
    if (xfade > 0) next.fadeIn(xfade);
    next.play();
    man.action = next;
    st.activeAction = next;
    if (xfade === 0) man.mixer.update(0);
    return next;
  }

  function applyShuffleBones(st) {
    const b = st.man.bones, w = st.shuffleWeight;
    if (!b || w <= 0.005) return false;
    const s = Math.sin(st.shufflePhase) * st.shuffleSide;
    const dip = Math.abs(Math.cos(st.shufflePhase));
    const lSw = Math.max(0, s), rSw = Math.max(0, -s);
    addRot(b.thigh_l, (-0.10 - 0.24 * lSw + 0.10 * rSw) * w, 0, 0);
    addRot(b.calf_l, (0.16 + 0.28 * lSw) * w, 0, 0);
    addRot(b.foot_l, -0.08 * lSw * w, 0, 0);
    addRot(b.thigh_r, (-0.10 - 0.24 * rSw + 0.10 * lSw) * w, 0, 0);
    addRot(b.calf_r, (0.16 + 0.28 * rSw) * w, 0, 0);
    addRot(b.foot_r, -0.08 * rSw * w, 0, 0);
    addRot(b.pelvis, 0.04 * dip * w, 0.05 * s * w, 0.045 * s * w);
    addRot(b.spine_01, (0.06 + 0.03 * dip) * w, -0.04 * s * w, -0.035 * s * w);
    addRot(b.spine_02, 0.04 * w, 0, -0.02 * s * w);
    addRot(b.upperarm_r, -0.08 * w, 0, 0);
    st.man.holder.position.y -= 0.022 * dip * w;
    return true;
  }

  function applyDoorHoldBones(st) {
    const b = st.man.bones, d = st.doorWeight;
    if (!b || d <= 0.005) return false;
    addRot(b.thigh_l, -0.26 * d, 0, 0);
    addRot(b.calf_l, 0.44 * d, 0, 0);
    addRot(b.foot_l, -0.18 * d, 0, 0);
    addRot(b.thigh_r, -0.26 * d, 0, 0);
    addRot(b.calf_r, 0.44 * d, 0, 0);
    addRot(b.foot_r, -0.18 * d, 0, 0);
    addRot(b.spine_01, 0.18 * d, 0, 0);
    addRot(b.spine_02, 0.12 * d, 0, 0);
    addRot(b.Head, -0.16 * d, 0, 0);
    addRot(b.upperarm_l, 0.55 * d, 0.25 * d, 0.25 * d);
    addRot(b.lowerarm_l, 0.35 * d, 0, 0);
    addRot(b.upperarm_r, 0.45 * d, -0.20 * d, -0.20 * d);
    addRot(b.lowerarm_r, 0.30 * d, 0, 0);
    st.man.holder.position.y -= 0.055 * d;
    return true;
  }

  function applyExitBones(st) {
    const b = st.man.bones;
    if (!b || st.state !== 'door') return false;
    const t = st.exitTimer;
    const cr = t < CROUCH_DUR ? smooth(t / CROUCH_DUR) : Math.max(0, 1 - (t - CROUCH_DUR) / 0.2);
    const pu = t > CROUCH_DUR ? smooth((t - CROUCH_DUR) / 0.22) : 0;
    addRot(b.thigh_l, -0.36 * cr + 0.24 * pu, 0, 0);
    addRot(b.calf_l, 0.58 * cr + 0.22 * pu, 0, 0);
    addRot(b.thigh_r, -0.36 * cr + 0.14 * pu, 0, 0);
    addRot(b.calf_r, 0.58 * cr + 0.28 * pu, 0, 0);
    addRot(b.spine_01, 0.22 * cr + 0.28 * pu, 0, 0);
    addRot(b.spine_02, 0.14 * cr + 0.16 * pu, 0, 0);
    addRot(b.upperarm_l, 0.28 * (cr + pu * 0.8), 0.18 * pu, 0);
    addRot(b.lowerarm_l, 0.55 * (cr + pu * 0.8), 0, 0);
    addRot(b.upperarm_r, 0.28 * (cr + pu * 0.8), -0.18 * pu, 0);
    addRot(b.lowerarm_r, 0.55 * (cr + pu * 0.8), 0, 0);
    st.man.holder.position.y -= 0.07 * cr;
    return true;
  }

  let debugTimer = 0;
  function updateDebug(dt, r, s, h, g) {
    if (!c3Debug) return;
    const el = document.getElementById('w7-men-perf');
    if (!el) return;
    debugTimer += dt;
    const txt = el.textContent || '';
    if (debugTimer >= 0.25 || !txt.includes(' · c3 ')) {
      debugTimer = 0;
      el.textContent = `${txt.replace(/\s·\sc3\s\d+\/\d+\/\d+\/\d+$/, '')} · c3 ${r}/${s}/${h}/${g}`;
    }
  }

  return {
    update(dt) {
      if (standing && standing.visible) standing.visible = false;
      if (isStory && ctx.started && !bench) storyT += dt;
      if (!standing) return;

      let cntR = 0, cntS = 0, cntH = 0, cntG = 0;
      for (let i = 0; i < states.length; i++) {
        const st = states[i], { man } = st;
        for (let k = st.fadingOut.length - 1; k >= 0; k--) {
          st.fadingOut[k].t -= dt;
          if (st.fadingOut[k].t <= 0) {
            if (st.fadingOut[k].action !== st.activeAction) st.fadingOut[k].action.stop();
            st.fadingOut.splice(k, 1);
          }
        }
        if (st.state === 'gone') { cntG++; continue; }

        standing.getMatrixAt(man.seatIndex, _mat);
        _mat.decompose(_pos, _quat, _scl);
        if (_scl.x <= 0.01) {
          if (st.seenStanding) {
            st.state = 'gone';
            man.holder.visible = false;
            man.mixer.stopAllAction();
            cntG++;
          }
          continue;
        }

        st.seenStanding = true;
        const targetYaw = quatYaw(_quat) + FACING_YAW_OFFSET;

        if (st.state === 'seated') {
          if (initialT >= SKIP_RISE_T) {
            man.c3 = true;
            st.state = initialT >= HOOK_UP_T + HOOK_WAVE ? 'hooked' : 'standing';
            playClip(st, hookedEntry?.clip, { loop: true, speed: st.idleSpeed, xfade: 0, startFrac: st.idlePhase });
            man.holder.position.set(_pos.x, st.seatY + _pos.y, _pos.z);
            man.holder.quaternion.setFromAxisAngle(_up, targetYaw);
            st.prevX = _pos.x; st.prevZ = _pos.z; st.hasPrev = true;
          } else {
            st.riseDelay -= dt;
            if (st.riseDelay > 0) continue;
            man.c3 = true;
            st.state = 'rising';
            st.riseElapsed = 0;
            playClip(st, standEntry?.clip, { loop: false, speed: st.riseSpeed, xfade: STAND_XFADE });
            cntR++;
            continue;
          }
        }

        if (st.state === 'rising') {
          st.riseElapsed += dt;
          man.holder.position.copy(st.seatPos);
          _qA.setFromAxisAngle(_up, st.seatYaw);
          man.holder.quaternion.copy(st.seatQuat).slerp(_qA, smooth(st.riseElapsed / 0.6));
          const dur = standEntry ? standEntry.clip.duration : 0;
          const done = !standEntry
            || (st.activeAction && st.activeAction.time >= dur - 0.015)
            || st.riseElapsed >= dur / st.riseSpeed + 0.12;
          if (!done) { cntR++; continue; }

          const [ox, oz] = standEntry?.endOffset || [0, 0];
          _vec.set(ox, 0, oz).applyAxisAngle(_up, st.seatYaw).multiplyScalar(st.scale);
          st.catchFromX = st.seatPos.x + _vec.x;
          st.catchFromZ = st.seatPos.z + _vec.z;
          st.catchFromYaw = st.seatYaw + (standEntry?.endYaw || 0);
          st.catchT = 0;
          st.state = 'standing';
          playClip(st, hookedEntry?.clip, { loop: true, speed: st.idleSpeed, xfade: 0, startFrac: st.idlePhase });
          man.holder.position.set(st.catchFromX, st.seatY + _pos.y, st.catchFromZ);
          man.holder.quaternion.setFromAxisAngle(_up, st.catchFromYaw);
          st.prevX = _pos.x; st.prevZ = _pos.z; st.hasPrev = true;
          cntS++;
          continue;
        }

        if (st.catchT >= 0) {
          st.catchT += dt;
          const k = smooth(st.catchT / CATCH_DUR);
          man.holder.position.set(lerp(st.catchFromX, _pos.x, k), st.seatY + _pos.y, lerp(st.catchFromZ, _pos.z, k));
          man.holder.quaternion.setFromAxisAngle(_up, st.catchFromYaw + shortAngle(st.catchFromYaw, targetYaw, man.side) * k);
          if (st.catchT >= CATCH_DUR) st.catchT = -1;
        } else {
          man.holder.position.set(_pos.x, st.seatY + _pos.y, _pos.z);
          man.holder.quaternion.setFromAxisAngle(_up, targetYaw);
        }

        const inAisle = (_pos.x > -0.26 && _pos.x < 0.18) || _pos.z > doorZ0 - 0.5;
        if (st.state === 'standing') {
          if (st.catchT < 0 && inAisle && (!isStory || storyT >= st.hookAt)) {
            if (hookEntry) {
              st.state = 'hooking';
              playClip(st, hookEntry.clip, { loop: false, speed: st.hookSpeed, xfade: HOOK_XFADE });
            } else st.state = 'hooked';
          }
        } else if (st.state === 'hooking') {
          const hDur = hookEntry ? hookEntry.clip.duration : 0;
          if (!st.activeAction || st.activeAction.time >= hDur - 0.28 || !st.activeAction.isRunning()) {
            st.state = 'hooked';
            playClip(st, hookedEntry?.clip, { loop: true, speed: st.idleSpeed, xfade: 0.30, startFrac: st.idlePhase });
          }
        } else {
          const speed = st.hasPrev && dt > 0.001 ? Math.hypot(_pos.x - st.prevX, _pos.z - st.prevZ) / dt : 0;
          const isExiting = (_pos.x < doorX + 0.45 && _pos.z > doorZ0 - 0.45) || _pos.y < -0.05;
          const isInDoor = !isExiting && Math.abs(_pos.x - (doorX + 0.55)) < 0.14 && _pos.z > doorZ0 - 0.45;
          if (isExiting) {
            if (st.state !== 'door') { st.state = 'door'; st.exitTimer = 0; }
            st.exitTimer += dt;
            st.shuffleWeight = Math.max(0, st.shuffleWeight - dt * 6);
          } else if (speed > SHUFFLE_MIN_SPEED && st.catchT < 0) {
            st.state = 'shuffling';
            st.shuffleWeight = Math.min(1, st.shuffleWeight + dt * 5.5);
            st.shufflePhase = (st.shufflePhase + dt * st.shuffleFreq) % (Math.PI * 2);
          } else {
            st.shuffleWeight = Math.max(0, st.shuffleWeight - dt * 4.5);
            if (st.shuffleWeight <= 0.01 && st.state === 'shuffling') st.state = 'hooked';
          }
          st.doorWeight += ((isInDoor ? 1 : 0) - st.doorWeight) * Math.min(1, dt * 6);
        }

        st.prevX = _pos.x; st.prevZ = _pos.z; st.hasPrev = true;

        if (man.isNear || man.farDt === 0) {
          let touched = applyShuffleBones(st);
          if (applyDoorHoldBones(st)) touched = true;
          if (applyExitBones(st)) touched = true;
          if (touched) man.root.updateMatrixWorld(true);
        }

        if (st.state === 'standing' || st.state === 'hooking') cntS++;
        else cntH++;
      }

      updateDebug(dt, cntR, cntS, cntH, cntG);
    },
  };
}

// Per-man one-off animation scheduler & story triggers for the skinned crew (NEON-048).
// Picks each man's own one-off clips on seeded timers, crossfades in/out with no snap,
// caps concurrent one-offs to 3, and handles wake-on-flak and red-light triggers.
import * as THREE from 'three';

const XFADE_IN = 0.3;
const XFADE_OUT = 0.4;
const MAX_ACTIVE = 2;
const WAIT_MIN = 40;
const WAIT_MAX = 110;
const FAST_MIN = 3;
const FAST_MAX = 8;
const WAKE_TIME = 135;
const WAKE_JOLT = 0.5;
const STAND_IN_CLIP = 'move_hook_up';
const TRIGGER_ONLY = new Set(['once_wake_jolt', 'once_cross_self']);

function isJumpLightRed(ctx) {
  const mats = ctx.cabin?.materials;
  if (!mats) return false;
  const redR = mats.redLamp?.color?.r ?? 0;
  const greenG = mats.greenLamp?.color?.g ?? 0;
  return redR > 0.05 && greenG < 0.2;
}

export function createSchedule(ctx, men, entries, rand) {
  const params = new URLSearchParams(location.search);
  const fast = params.get('oneoffs') === 'fast';
  const useStandIn = fast && params.has('stand_in');
  const story = params.has('story');
  const bench = params.has('bench');
  const waitMin = fast ? FAST_MIN : WAIT_MIN;
  const waitMax = fast ? FAST_MAX : WAIT_MAX;

  const byName = new Map();
  for (let i = 0; i < entries.length; i++) {
    byName.set(entries[i].name, entries[i].clip);
  }

  // Count unique CAST one-off clip names present in entries.
  const castNames = new Set();
  for (let i = 0; i < men.length; i++) {
    const list = men[i].oneOffs || [];
    for (let j = 0; j < list.length; j++) castNames.add(list[j]);
  }
  let foundCount = 0;
  for (const name of castNames) {
    if (byName.has(name)) foundCount++;
  }
  const standInClip = useStandIn ? byName.get(STAND_IN_CLIP) || null : null;
  if (standInClip && foundCount === 0) foundCount = 1;

  const nextWait = () => waitMin + rand() * (waitMax - waitMin);
  const retryWait = () => (fast ? 0.8 + rand() * 1.4 : 2 + rand() * 4);

  const states = men.map((man) => {
    const names = (man.oneOffs || []).filter((n) => !TRIGGER_ONLY.has(n));
    const clips = [];
    for (let i = 0; i < names.length; i++) {
      const c = byName.get(names[i]);
      if (c) clips.push(c);
    }
    if (!clips.length && names.length && standInClip) clips.push(standInClip);
    return {
      man,
      clips,
      phase: 'idle', // 'idle' | 'playing' | 'fading_out'
      timer: nextWait(),
      onceAction: null,
      clipDur: 0,
      fadeTimer: 0,
      nextIdleClip: null,
      prevIdleAction: null,
      lastIdx: -1,
    };
  });

  let activeCount = 0;
  let storyTime = Number(params.get('t')) || 0;
  let prevJolt = ctx.motion?.jolt ?? 0;
  let wakeFired = false;
  const pendingStops = [];
  let redFired = false;

  function startOneOff(st, clip, nextIdleClip = null) {
    const { man } = st;
    if (!man.holder.visible || st.phase !== 'idle') return false;
    const onceAction = man.mixer.clipAction(clip);
    onceAction.stop();
    onceAction.reset();
    onceAction.setLoop(THREE.LoopOnce, 1);
    onceAction.clampWhenFinished = true;
    onceAction.timeScale = 0.94 + rand() * 0.12;
    onceAction.enabled = true;
    onceAction.setEffectiveWeight(1);
    onceAction.play();
    man.action.crossFadeTo(onceAction, XFADE_IN, false);

    st.onceAction = onceAction;
    st.clipDur = clip.duration;
    st.nextIdleClip = nextIdleClip;
    st.phase = 'playing';
    activeCount++;
    return true;
  }

  function beginFadeBack(st) {
    const { man } = st;
    let targetAction = man.action;
    if (st.nextIdleClip && st.nextIdleClip !== man.action.getClip()) {
      targetAction = man.mixer.clipAction(st.nextIdleClip);
      targetAction.setLoop(THREE.LoopRepeat, Infinity);
      targetAction.timeScale = man.idleTimeScale || man.action.timeScale || 1;
      targetAction.reset();
      targetAction.time = rand() * st.nextIdleClip.duration;
      st.prevIdleAction = man.action;
    } else {
      st.prevIdleAction = null;
    }
    targetAction.enabled = true;
    targetAction.paused = false;
    targetAction.setEffectiveWeight(1);
    targetAction.play();
    st.onceAction.crossFadeTo(targetAction, XFADE_OUT, false);
    man.action = targetAction;
    st.nextIdleClip = null;
    st.phase = 'fading_out';
    st.fadeTimer = XFADE_OUT + 0.08;
  }

  function finishFadeBack(st) {
    if (st.onceAction) {
      st.onceAction.stop();
      st.onceAction = null;
    }
    if (st.prevIdleAction) {
      st.prevIdleAction.stop();
      st.prevIdleAction = null;
    }
    st.phase = 'idle';
    st.timer = nextWait();
    activeCount = Math.max(0, activeCount - 1);
  }

  function switchIdleDirect(man, clip) {
    if (!clip || clip === man.action.getClip()) return;
    const prev = man.action;
    const next = man.mixer.clipAction(clip);
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.timeScale = man.idleTimeScale || prev.timeScale || 1;
    next.reset();
    next.time = rand() * clip.duration;
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    prev.crossFadeTo(next, XFADE_OUT, false);
    man.action = next;
    pendingStops.push({ action: prev, t: XFADE_OUT + 0.1 }); // stop the old idle once faded (QA-002 note 2)
  }

  function triggerWake() {
    wakeFired = true;
    const wakeClip = byName.get('once_wake_jolt') || null;
    const awakeIdle = byName.get('idle_awake_after') || byName.get('idle_nervous') || null;
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      const { man } = st;
      if (!man.idle.startsWith('idle_sleep')) continue;
      man.idle = 'idle_awake_after';
      if (!man.holder.visible) continue;
      if (wakeClip && st.phase === 'idle') {
        startOneOff(st, wakeClip, awakeIdle);
      } else if (awakeIdle) {
        switchIdleDirect(man, awakeIdle);
      }
    }
  }

  function triggerRed() {
    redFired = true;
    const crossClip = byName.get('once_cross_self') || null;
    if (!crossClip) return;
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (st.man.seat === 'Port 2') {
        startOneOff(st, crossClip, null);
        break;
      }
    }
  }

  function pickClip(st) {
    const n = st.clips.length;
    if (!n) return null;
    if (n === 1) return st.clips[0];
    let idx = Math.floor(rand() * n);
    if (idx === st.lastIdx) idx = (idx + 1) % n;
    st.lastIdx = idx;
    return st.clips[idx];
  }

  function update(dt) {
    if (ctx.started && !bench) storyTime += dt;

    const joltNow = ctx.motion?.jolt ?? 0;
    const joltJump = joltNow - prevJolt;
    prevJolt = joltNow;

    const afterFlak = story
      ? storyTime >= WAKE_TIME
      : ctx.lighting?.look === 'c' || (ctx.motion?.intensity ?? 1) >= 2.2;

    if (!wakeFired && afterFlak && joltJump >= WAKE_JOLT) {
      triggerWake();
    }
    if (!redFired && isJumpLightRed(ctx)) {
      triggerRed();
    }

    for (let i = pendingStops.length - 1; i >= 0; i--) {
      const p = pendingStops[i];
      p.t -= dt;
      if (p.t <= 0) { p.action.stop(); pendingStops.splice(i, 1); }
    }

    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (st.man.c3) continue;
      if (!st.man.holder.visible) {
        if (st.phase !== 'idle') finishFadeBack(st);
        continue;
      }

      if (st.phase === 'playing') {
        if (st.onceAction.time >= st.clipDur - 0.02 || !st.onceAction.isRunning()) {
          beginFadeBack(st);
        }
      } else if (st.phase === 'fading_out') {
        st.fadeTimer -= dt;
        const w = st.onceAction ? st.onceAction.getEffectiveWeight() : 0;
        if ((st.fadeTimer <= 0 && w <= 0.02) || st.fadeTimer <= -0.5) {
          finishFadeBack(st);
        }
      } else if (st.clips.length && st.man.layer?.energy !== 'still') {
        st.timer -= dt;
        if (st.timer <= 0) {
          if (activeCount < MAX_ACTIVE) {
            const clip = pickClip(st);
            if (!clip || !startOneOff(st, clip)) st.timer = retryWait();
          } else {
            st.timer = retryWait();
          }
        }
      }
    }
  }

  return {
    update,
    get activeCount() { return activeCount; },
    get foundCount() { return foundCount; },
  };
}

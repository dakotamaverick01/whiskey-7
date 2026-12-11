// Sound, made live in the browser (no audio files): the drone of two Pratt & Whitney R-1830
// radials with their slow "beat" as the engines drift out of sync, the rumble of the airframe,
// and the roar of the slipstream at the open door, louder the closer you stand to it.
// Starts on "Tap to board" (phones only allow sound after a tap). A button top-right mutes it.
import { createBed } from './sound-bed.js';

function noiseBuffer(ac, seconds) {
  const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

// Tiny 0.1 s silent 8-bit mono WAV (8 kHz) as a data URL so iOS plays Web Audio with the silent switch on.
function silentWavUrl() {
  const sr = 8000, n = 800, bytes = new Uint8Array(44 + n);
  const v = new DataView(bytes.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, 'data'); v.setUint32(40, n, true);
  bytes.fill(128, 44);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'data:audio/wav;base64,' + btoa(bin);
}

function build(ac) {
  const master = ac.createGain();
  master.gain.value = 0;
  const limiter = ac.createDynamicsCompressor();      // keeps loud moments from crackling
  limiter.threshold.value = -10; limiter.ratio.value = 8;
  master.connect(limiter).connect(ac.destination);

  const engineDuck = ac.createGain();
  engineDuck.gain.value = 1;
  engineDuck.connect(master);

  const white = noiseBuffer(ac, 3);
  const bed = createBed(ac, { master, engineDuck, white });

  return { master, limiter, engineDuck, white, bed, baseNodes: 3, burstNodes: 0 };
}

const RATTLE_HZ = [180, 340, 620, 1150];
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Layered flak burst on the audio clock: crack + boom + fuselage rattle (+ close shrapnel).
// All nodes are stopped and disconnected within 1 s; <= 20 nodes per burst.
function thump(ac, nodes, strength, delay = 0, pan = 0) {
  const k = clamp(strength, 0.2, 1.6);
  const near = clamp((k - 0.4) / 1.2, 0, 1);
  const t0 = ac.currentTime + Math.max(0, delay);
  let nodeCount = 0, pending = 0;

  // Shared distance low-pass (~600 Hz far -> ~12 kHz close) and stereo panner.
  const burstLp = ac.createBiquadFilter();
  burstLp.type = 'lowpass';
  burstLp.frequency.value = 600 + near * near * 11400;
  const burstPan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
  if (burstPan.pan) burstPan.pan.value = clamp(pan, -1, 1);
  burstLp.connect(burstPan).connect(nodes.master);
  nodeCount += 2;

  const track = (src, list) => {
    pending++;
    nodes.burstNodes += list.length;
    src.onended = () => {
      for (let i = 0; i < list.length; i++) { try { list[i].disconnect(); } catch {} }
      nodes.burstNodes = Math.max(0, nodes.burstNodes - list.length);
      if (--pending === 0) {
        try { burstLp.disconnect(); burstPan.disconnect(); } catch {}
        nodes.burstNodes = Math.max(0, nodes.burstNodes - 2);
      }
    };
  };
  nodes.burstNodes += 2;

  // 1. Boom: 70 -> 26 Hz sine over 0.6 s + low-passed noise (<= 250 Hz).
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(70, t0);
  osc.frequency.exponentialRampToValueAtTime(26, t0 + 0.6);
  const og = ac.createGain();
  og.gain.setValueAtTime(0.0001, t0);
  og.gain.exponentialRampToValueAtTime(0.68 * k, t0 + 0.012);
  og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.64);
  osc.connect(og).connect(burstLp);
  osc.start(t0); osc.stop(t0 + 0.66);
  track(osc, [osc, og]);
  nodeCount += 2;

  const bn = ac.createBufferSource();
  bn.buffer = nodes.white;
  const blp = ac.createBiquadFilter();
  blp.type = 'lowpass';
  blp.frequency.value = 180 + near * 70;     // <= 250 Hz
  const bng = ac.createGain();
  bng.gain.setValueAtTime(0.0001, t0);
  bng.gain.exponentialRampToValueAtTime(0.55 * k, t0 + 0.01);
  bng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
  bn.connect(blp).connect(bng).connect(burstLp);
  bn.start(t0, Math.random() * 2, 0.48);
  track(bn, [bn, blp, bng]);
  nodeCount += 3;

  // 2. Crack: high-passed noise (>= 1.5 kHz), 2 ms attack, 60-90 ms decay; omitted when far.
  if (near > 0.25) {
    const cn = ac.createBufferSource();
    cn.buffer = nodes.white;
    const chp = ac.createBiquadFilter();
    chp.type = 'highpass';
    chp.frequency.value = 1600 + near * 600;
    const cg = ac.createGain();
    const cDec = 0.06 + Math.random() * 0.03;
    const cAmp = (0.12 + 0.68 * near * near) * Math.min(1.2, k);
    cg.gain.setValueAtTime(0.0001, t0);
    cg.gain.linearRampToValueAtTime(cAmp, t0 + 0.002);
    cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.002 + cDec);
    cn.connect(chp).connect(cg).connect(burstLp);
    cn.start(t0, Math.random() * 2, cDec + 0.02);
    track(cn, [cn, chp, cg]);
    nodeCount += 3;
  }

  // 3. Fuselage rattle: 4 band-passed noise voices (~180, 340, 620, 1150 Hz +-10%, Q 6-12),
  // starting 20-40 ms after the boom, decaying over 0.25-0.6 s.
  const rStart = t0 + 0.02 + Math.random() * 0.02;
  const rDec = 0.25 + (0.12 + 0.23 * near) * (0.75 + Math.random() * 0.25);
  const rn = ac.createBufferSource();
  rn.buffer = nodes.white;
  const rg = ac.createGain();
  const rAmp = (0.12 + 0.34 * near) * Math.min(1.3, k);
  rg.gain.setValueAtTime(0.0001, rStart);
  rg.gain.exponentialRampToValueAtTime(rAmp, rStart + 0.015);
  rg.gain.exponentialRampToValueAtTime(0.0001, rStart + rDec);
  const rChain = [rn, rg];
  for (let i = 0; i < RATTLE_HZ.length; i++) {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = RATTLE_HZ[i] * (0.9 + Math.random() * 0.2);
    bp.Q.value = 6 + Math.random() * 6;
    rn.connect(bp).connect(rg);
    rChain.push(bp);
  }
  rg.connect(burstLp);
  rn.start(rStart, Math.random() * 2, rDec + 0.03);
  track(rn, rChain);
  nodeCount += 2 + RATTLE_HZ.length;

  // 4. Shrapnel (close only, near > 0.7): 5-15 tiny metallic ticks (3-8 ms) over 0.15-0.6 s, panned around.
  if (near > 0.7) {
    const sn = ac.createBufferSource();
    sn.buffer = nodes.white;
    const shp = ac.createBiquadFilter();
    shp.type = 'highpass';
    shp.frequency.value = 3200 + Math.random() * 1000;
    shp.Q.value = 3.5;
    const sg = ac.createGain();
    sg.gain.setValueAtTime(0.0001, t0 + 0.14);
    const sPan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    sn.connect(shp).connect(sg).connect(sPan).connect(nodes.master);

    const count = 6 + Math.floor(Math.random() * 8);
    let tk = t0 + 0.15 + Math.random() * 0.025;
    for (let i = 0; i < count && tk < t0 + 0.58; i++) {
      const dur = 0.003 + Math.random() * 0.005;
      const amp = (0.16 + Math.random() * 0.22) * (0.7 + 0.3 * near);
      if (sPan.pan) sPan.pan.setValueAtTime((Math.random() * 2 - 1) * 0.9, tk - 0.001);
      sg.gain.setValueAtTime(0.0001, tk);
      sg.gain.linearRampToValueAtTime(amp, tk + 0.001);
      sg.gain.exponentialRampToValueAtTime(0.0001, tk + dur);
      tk += 0.028 + Math.random() * 0.042;
    }
    sn.start(t0 + 0.14, Math.random() * 2, 0.48);
    track(sn, [sn, shp, sg, sPan]);
    nodeCount += 4;
  }

  // 5. Engine duck (-3 dB, 0.3 s) on close bursts so the hit punches through.
  if (near > 0.7 && nodes.engineDuck) {
    const g = nodes.engineDuck.gain;
    g.cancelScheduledValues(t0);
    g.setValueAtTime(1, t0);
    g.linearRampToValueAtTime(0.708, t0 + 0.015);
    g.linearRampToValueAtTime(1, t0 + 0.30);
  }

  return nodeCount;
}

export function create(ctx) {
  let ac = null, nodes = null, on = true, lastBurstNodes = 0, fadedOut = false;
  const keep = document.createElement('audio');
  keep.setAttribute('playsinline', '');
  keep.loop = true;
  keep.src = silentWavUrl();

  const tryResume = () => {
    if (!ac || !on || fadedOut || ctx.story?.ended) return;
    if (document.visibilityState === 'hidden') return;
    if (ac.state === 'suspended' || ac.state === 'interrupted') {
      ac.resume().catch(() => {});
      keep.play().catch(() => {});
    }
  };

  const state = {
    get context() { return ac; },
    get output() { return nodes?.limiter ?? null; },
    get lastBurstNodes() { return lastBurstNodes; },
    get bedNodeCount() { return nodes ? nodes.bed.nodeCount : 0; },
    get nodeCount() { return nodes ? nodes.baseNodes + nodes.bed.nodeCount + nodes.burstNodes : 0; },
    get doorDb() { return nodes ? nodes.bed.doorDb : -14; },
    get rpmRatio() { return nodes ? nodes.bed.rpmRatio : 1; },
    // A flak burst (strength ~0.4-1.6), scheduled on the audio clock with optional stereo pan (-1..1).
    thump(strength = 1, delay = 0, pan = 0) {
      if (nodes && on && !fadedOut) lastBurstNodes = thump(ac, nodes, strength, delay, pan);
    },
  };
  ctx.sound = state;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.style.cssText = 'position:fixed;top:max(8px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right));z-index:6;' +
    'min-height:44px;min-width:44px;padding:0 12px;border-radius:6px;border:1px solid rgba(255,255,255,.25);' +
    'background:rgba(0,0,0,.4);color:#ccc;font:13px ui-monospace,Menlo,monospace;display:none;touch-action:manipulation;';
  const label = () => { btn.textContent = on ? 'Sound on' : 'Sound off'; };
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', () => {
    on = !on; label();
    if (!nodes) return;
    if (on && !fadedOut) {
      tryResume();
      keep.play().catch(() => {});
      nodes.master.gain.setTargetAtTime(0.9, ac.currentTime, 0.15);
    } else {
      nodes.master.gain.setTargetAtTime(0, ac.currentTime, 0.15);
      keep.pause();
    }
  });
  document.body.append(btn);

  document.addEventListener('visibilitychange', tryResume);
  window.addEventListener('pageshow', tryResume);
  window.addEventListener('pointerdown', tryResume, { passive: true });

  // Phones only allow sound to start from a tap: hook the "Tap to board" button.
  document.getElementById('go')?.addEventListener('click', () => {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';   // iPhone: play even on silent
      keep.play().catch(() => {});                                           // iOS silent-switch keep-alive
      ac = new (window.AudioContext || window.webkitAudioContext)();
      ac.addEventListener('statechange', tryResume);
      nodes = build(ac);
      ac.resume().catch(() => {});
      const t0 = ac.currentTime;
      nodes.master.gain.setValueAtTime(0, t0);
      nodes.master.gain.setTargetAtTime(on ? 0.9 : 0, t0 + 0.02, 1.2);       // click-free fade in
      label(); btn.style.display = 'block';
    } catch { /* no sound available: carry on silently */ }
  });

  return {
    update(dt) {
      if (!nodes) return;
      if (ctx.story?.ended) {
        if (!fadedOut) {
          fadedOut = true;
          nodes.master.gain.setTargetAtTime(0, ac.currentTime, 0.45);        // click-free end fade before suspend
          keep.pause();
        }
        return;
      }
      nodes.bed.update(ctx, dt);
    },
  };
}

// Sound, made live in the browser (no audio files): the drone of two Pratt & Whitney R-1830
// radials with their slow "beat" as the engines drift out of sync, the rumble of the airframe,
// and the roar of the slipstream at the open door, louder the closer you stand to it.
// Starts on "Tap to board" (phones only allow sound after a tap). A button top-right mutes it.

const ENGINE_HZ = 51;          // low engine/propeller tone (≈ 2,050 rpm × 3 blades ÷ 2 engines' mix)
const DETUNE_HZ = 0.55;        // the second engine runs slightly faster → audible beating

function noiseBuffer(ac, seconds, brown) {
  const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return buf;
}

function loop(ac, buffer) {
  const src = ac.createBufferSource();
  src.buffer = buffer; src.loop = true; src.start();
  return src;
}

function build(ac) {
  const master = ac.createGain();
  master.gain.value = 0;
  const limiter = ac.createDynamicsCompressor();      // keeps loud moments from crackling
  limiter.threshold.value = -10; limiter.ratio.value = 8;
  master.connect(limiter).connect(ac.destination);

  // Engines: two detuned sawtooth pairs through a low-pass filter.
  const engineBus = ac.createGain(); engineBus.gain.value = 0.16;
  const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 320; tone.Q.value = 0.8;
  engineBus.connect(tone).connect(master);
  for (const f of [ENGINE_HZ, ENGINE_HZ + DETUNE_HZ]) {
    for (const [mult, g] of [[1, 0.6], [2, 0.35], [4.02, 0.12]]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * mult;
      const og = ac.createGain(); og.gain.value = g;
      o.connect(og).connect(engineBus); o.start();
    }
  }

  // Airframe rumble: brown noise, low-passed, with a slow swell.
  const rumble = ac.createGain(); rumble.gain.value = 0.55;
  const rumbleLp = ac.createBiquadFilter(); rumbleLp.type = 'lowpass'; rumbleLp.frequency.value = 160;
  loop(ac, noiseBuffer(ac, 4, true)).connect(rumbleLp).connect(rumble).connect(master);
  const swell = ac.createOscillator(); swell.frequency.value = 0.13;
  const swellAmt = ac.createGain(); swellAmt.gain.value = 0.15;
  swell.connect(swellAmt).connect(rumble.gain); swell.start();

  // Slipstream at the open door: white noise, band-passed; its level follows your distance.
  const wind = ac.createGain(); wind.gain.value = 0.05;
  const windBp = ac.createBiquadFilter(); windBp.type = 'bandpass'; windBp.frequency.value = 700; windBp.Q.value = 0.6;
  const white = noiseBuffer(ac, 3, false);
  loop(ac, white).connect(windBp).connect(wind).connect(master);
  const gust = ac.createOscillator(); gust.frequency.value = 0.21;
  const gustAmt = ac.createGain(); gustAmt.gain.value = 180;
  gust.connect(gustAmt).connect(windBp.frequency); gust.start();

  return { master, wind, engineBus, white };
}

// A flak burst heard through the fuselage: a dull thump (falling low tone) plus a crack of noise.
function thump(ac, nodes, strength) {
  const now = ac.currentTime, k = Math.min(1.5, strength);
  const o = ac.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(90, now); o.frequency.exponentialRampToValueAtTime(32, now + 0.5);
  const og = ac.createGain();
  og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(0.9 * k, now + 0.015);
  og.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
  o.connect(og).connect(nodes.master); o.start(now); o.stop(now + 1);
  const n = ac.createBufferSource(); n.buffer = nodes.white;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.0001, now); ng.gain.exponentialRampToValueAtTime(0.5 * k, now + 0.01);
  ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
  n.connect(lp).connect(ng).connect(nodes.master); n.start(now, Math.random() * 2); n.stop(now + 0.4);
}

export function create(ctx) {
  let ac = null, nodes = null, on = true;
  const state = {
    get context() { return ac; },
    // A flak burst (strength ~0.3–1.5), delayed a little like sound arriving after the flash.
    thump(strength = 1, delay = 0) { if (nodes && on) setTimeout(() => thump(ac, nodes, strength), delay * 1000); },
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
    if (nodes) nodes.master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.15);
  });
  document.body.append(btn);

  // Phones only allow sound to start from a tap: hook the "Tap to board" button.
  document.getElementById('go')?.addEventListener('click', () => {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';   // iPhone: play even on silent
      ac = new (window.AudioContext || window.webkitAudioContext)();
      nodes = build(ac);
      ac.resume();
      nodes.master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 1.5);   // fade in
      label(); btn.style.display = 'block';
    } catch { /* no sound available: carry on silently */ }
  });

  return {
    update() {
      if (!nodes) return;
      const door = ctx.cabin?.doorPos, cam = ctx.camera.position;
      const d = door ? Math.hypot(cam.x - door.x, cam.z - door.z) : 6;
      const near = Math.max(0, 1 - d / 5);
      nodes.wind.gain.setTargetAtTime(0.04 + 0.5 * near * near, ac.currentTime, 0.2);
      const jolt = ctx.motion?.jolt || 0;
      nodes.engineBus.gain.setTargetAtTime(0.16 * (1 + jolt * 0.15), ac.currentTime, 0.1);
    },
  };
}

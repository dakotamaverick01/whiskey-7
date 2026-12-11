// Cabin sound bed (NEON-058): two beating P&W R-1830 radial engines (energy in 100–400 Hz so the
// iPhone speaker carries them), airframe creak/buzz + rare loose-fitting rattles, and open-door
// slipstream roar whose level, brightness and stereo pan follow your position and the story.
// Zero per-frame allocations or node creation; 1 shared looping noise source; <= 40 running nodes.

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Engine base rates at cruise: 14-cyl 4-stroke at ~1,770–1,830 rpm -> ~206 / 213.2 Hz firing rate
// (~3.5 % apart so the two engines beat). Oscillator runs at half-order (~103 / 106.6 Hz) with a
// custom PeriodicWave whose harmonics sit squarely in 100–400 Hz (1x, 2x firing peak, 3x, 4x).
const ENG_HALF_HZ = [103.0, 106.6];
const ENG_PROP_HZ = [63.0, 65.2];
const ENG_PAN = [-0.24, 0.24];

// Airframe resonant voices: [centerHz, Q, baseGain, wanderRate, phase].
const AIR_VOICES = [
  [145, 9, 0.24, 0.17, 0.4],
  [310, 11, 0.18, 0.23, 2.1],
  [580, 12, 0.11, 0.13, 4.3],
];

const DOOR_BASE_GAIN = 0.36;
const DOOR_RUMBLE_RATIO = 0.6;
const UPDATE_INTERVAL = 0.1;        // throttle param updates to <= 10 Hz (<= 0.05 ms/frame)

function makeRadialWave(ac) {
  // Harmonics 1..6 of half-order (~103 Hz): 103, 206 (peak firing), 309, 412, 515, 618 Hz.
  const real = new Float32Array([0, 0, 0, 0, 0, 0, 0]);
  const imag = new Float32Array([0, 0.48, 1.0, 0.56, 0.34, 0.14, 0.05]);
  return ac.createPeriodicWave(real, imag);
}

function makePanner(ac, pan = 0) {
  if (ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    return p;
  }
  return ac.createGain();
}

export function createBed(ac, { master, engineDuck, white }) {
  let nodeCount = 0;
  const track = (n) => { nodeCount++; return n; };

  // Single reused looping white-noise source for exhaust, airframe, rattles and door roar.
  const noiseSrc = track(ac.createBufferSource());
  noiseSrc.buffer = white;
  noiseSrc.loop = true;
  noiseSrc.start();

  // --- 1. Engines (14 nodes) ---
  const engineBus = track(ac.createGain());
  engineBus.gain.value = 0.24;
  const engineLp = track(ac.createBiquadFilter());
  engineLp.type = 'lowpass';
  engineLp.frequency.value = 500;
  engineLp.Q.value = 0.7;
  engineBus.connect(engineLp).connect(engineDuck);

  const wave = makeRadialWave(ac);
  const engines = ENG_HALF_HZ.map((halfHz, i) => {
    const pan = track(makePanner(ac, ENG_PAN[i]));
    pan.connect(engineBus);

    const fire = track(ac.createOscillator());
    fire.setPeriodicWave(wave);
    fire.frequency.value = halfHz;
    const fireG = track(ac.createGain());
    fireG.gain.value = 0.62;
    fire.connect(fireG).connect(pan);
    fire.start();

    const prop = track(ac.createOscillator());
    prop.type = 'triangle';
    prop.frequency.value = ENG_PROP_HZ[i];
    const propG = track(ac.createGain());
    propG.gain.value = 0.14;
    prop.connect(propG).connect(pan);
    prop.start();

    return { fire, prop, halfHz, propHz: ENG_PROP_HZ[i], phase: i * 2.3 + 0.7 };
  });

  // Filtered noise for radial exhaust texture (100–400 Hz band).
  const exhBp = track(ac.createBiquadFilter());
  exhBp.type = 'bandpass';
  exhBp.frequency.value = 230;
  exhBp.Q.value = 1.0;
  const exhGain = track(ac.createGain());
  exhGain.gain.value = 0.28;
  noiseSrc.connect(exhBp).connect(exhGain).connect(engineBus);

  // --- 2. Airframe creak/buzz + rare loose-fitting rattles (9 nodes) ---
  const airframeBus = track(ac.createGain());
  airframeBus.gain.value = 0.16;
  airframeBus.connect(master);

  const airVoices = AIR_VOICES.map(([hz, q, base, rate, phase]) => {
    const bp = track(ac.createBiquadFilter());
    bp.type = 'bandpass';
    bp.frequency.value = hz;
    bp.Q.value = q;
    const g = track(ac.createGain());
    g.gain.value = base;
    noiseSrc.connect(bp).connect(g).connect(airframeBus);
    return { bp, g, hz, base, rate, phase };
  });

  // Persistent rattle voice: envelopes scheduled on the audio clock every 4–12 s (no new nodes).
  const rattleBp = track(ac.createBiquadFilter());
  rattleBp.type = 'bandpass';
  rattleBp.frequency.value = 980;
  rattleBp.Q.value = 14;
  const rattleGain = track(ac.createGain());
  rattleGain.gain.value = 0.0001;
  noiseSrc.connect(rattleBp).connect(rattleGain).connect(airframeBus);

  // --- 3. Door roar: broadband wind + band-limited rumble, distance & pan (5 nodes) ---
  const doorPan = track(makePanner(ac, 0));
  doorPan.connect(master);

  const doorLp = track(ac.createBiquadFilter());
  doorLp.type = 'lowpass';
  doorLp.frequency.value = 450;
  doorLp.Q.value = 0.7;
  const doorGain = track(ac.createGain());
  doorGain.gain.value = DOOR_BASE_GAIN * 0.2;
  noiseSrc.connect(doorLp).connect(doorGain).connect(doorPan);

  const doorRumbleBp = track(ac.createBiquadFilter());
  doorRumbleBp.type = 'bandpass';
  doorRumbleBp.frequency.value = 120;
  doorRumbleBp.Q.value = 1.4;
  const doorRumbleGain = track(ac.createGain());
  doorRumbleGain.gain.value = DOOR_BASE_GAIN * 0.2 * DOOR_RUMBLE_RATIO;
  noiseSrc.connect(doorRumbleBp).connect(doorRumbleGain).connect(doorPan);

  // State for throttled 100 ms updates and audio-clock rattle scheduling.
  let accum = UPDATE_INTERVAL;      // run on first update
  let nextRattleAt = ac.currentTime + 3.5 + Math.random() * 5;
  let doorDb = -14;
  let rpmRatio = 1;

  function scheduleRattle(now, intensity) {
    const taps = 3 + Math.floor(Math.random() * 4);
    const freq = 720 + Math.random() * 880;
    rattleBp.frequency.setValueAtTime(freq, now);
    const g = rattleGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(0.0001, now);
    let t = now + 0.01;
    const scale = clamp(0.75 + (intensity - 1) * 0.25, 0.65, 1.35);
    for (let i = 0; i < taps; i++) {
      const peak = (0.24 + Math.random() * 0.22) * scale * (1 - i * 0.12);
      const dur = 0.022 + Math.random() * 0.024;
      g.setValueAtTime(0.0001, t);
      g.linearRampToValueAtTime(peak, t + 0.004);
      g.exponentialRampToValueAtTime(0.0001, t + dur);
      t += dur + 0.012 + Math.random() * 0.028;
    }
    nextRattleAt = now + 4 + Math.random() * 8;
  }

  function update(ctx, dt) {
    accum += dt;
    if (accum < UPDATE_INTERVAL) return;
    accum = 0;

    const now = ac.currentTime;
    const story = ctx.story;
    const lamp = story?.lamp || 'off';
    const intensity = ctx.motion?.intensity ?? 1;
    const jolt = ctx.motion?.jolt || 0;

    // Story-driven engine RPM and level:
    // - Free roam or cruise: steady 1.0x
    // - Cloud (1.8) / Flak (2.6): slight surge in RPM and level
    // - Red / Green light: throttle back over ~3 s (-8 % rpm, slightly quieter)
    const throttled = lamp === 'red' || lamp === 'green';
    const surge = story ? clamp((intensity - 1) / 1.6, 0, 1.2) : 0;
    const baseRpm = throttled ? 0.92 : 1 + 0.035 * surge;
    const rpmTau = throttled ? 1.0 : 0.45;
    rpmRatio = baseRpm;

    for (let i = 0; i < engines.length; i++) {
      const e = engines[i];
      // Slow random-ish rpm wander (+-1 %) per engine using incommensurate sines.
      const w = Math.sin(now * (0.19 + i * 0.05) + e.phase) * 0.0065
        + Math.sin(now * (0.073 + i * 0.031) + e.phase * 1.7) * 0.0035;
      const mult = baseRpm * (1 + w);
      e.fire.frequency.setTargetAtTime(e.halfHz * mult, now, rpmTau);
      e.prop.frequency.setTargetAtTime(e.propHz * mult, now, rpmTau);
    }

    const engLevel = (throttled ? 0.195 : 0.24 * (1 + 0.15 * surge)) * (1 + jolt * 0.12);
    engineBus.gain.setTargetAtTime(engLevel, now, throttled ? 1.0 : 0.18);
    const lpHz = throttled ? 380 : 500 + 140 * surge;
    engineLp.frequency.setTargetAtTime(lpHz, now, throttled ? 1.0 : 0.25);

    // Airframe: slow amplitude wander + slightly louder under turbulence/flak.
    const airScale = 0.16 * (1 + 0.22 * surge + jolt * 0.15);
    airframeBus.gain.setTargetAtTime(airScale, now, 0.25);
    for (let i = 0; i < airVoices.length; i++) {
      const v = airVoices[i];
      const mod = 0.65 + 0.35 * Math.sin(now * v.rate + v.phase) * Math.cos(now * v.rate * 0.43 + v.phase);
      v.g.gain.setTargetAtTime(v.base * mod, now, 0.3);
    }
    if (now >= nextRattleAt) scheduleRattle(now, intensity);

    // Door roar: distance to ctx.cabin.doorPos (-14 dB at front bulkhead -> 0 dB in door),
    // brightness 450 -> 1550 Hz, +3 dB swell at green light, panned toward the door side.
    const door = ctx.cabin?.doorPos;
    const cam = ctx.camera?.position;
    let d = 7.8;
    let pan = 0;
    if (door && cam) {
      const dx = door.x - cam.x;
      const dz = door.z - cam.z;
      d = Math.hypot(dx, dz);
      // Project door direction onto camera's local +X (right) axis without allocations.
      const q = ctx.camera.quaternion;
      const rx = 1 - 2 * (q.y * q.y + q.z * q.z);
      const rz = 2 * (q.x * q.z - q.w * q.y);
      pan = clamp(((dx * rx + dz * rz) / Math.max(0.5, d)) * 0.75, -0.8, 0.8);
    }
    const near = clamp(1 - (d - 0.5) / 7.3, 0, 1);
    const greenBoostDb = lamp === 'green' ? 3 : 0;
    doorDb = -14 * (1 - near) + greenBoostDb;
    const doorLin = DOOR_BASE_GAIN * Math.pow(10, doorDb / 20);
    const doorBright = 450 + 1100 * near + (lamp === 'green' ? 200 : 0);

    doorGain.gain.setTargetAtTime(doorLin, now, 0.18);
    doorRumbleGain.gain.setTargetAtTime(doorLin * DOOR_RUMBLE_RATIO, now, 0.18);
    doorLp.frequency.setTargetAtTime(doorBright, now, 0.18);
    if (doorPan.pan) doorPan.pan.setTargetAtTime(pan, now, 0.15);
  }

  return {
    engineBus,
    update,
    get nodeCount() { return nodeCount; },
    get doorDb() { return doorDb; },
    get rpmRatio() { return rpmRatio; },
  };
}

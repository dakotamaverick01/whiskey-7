// Camera-only flak shudder (NEON-056): short, sharp 18-30 Hz rotational and positional
// impulse on top of controls, plus a subtle 6-9 Hz rumble tremor during flak.
// Runs as the last module in SCENE_MODULES. ?noshake disables camera shake (plane kick stays).
const DEG = Math.PI / 180;
const ATTACK = 0.025;             // 25 ms rise to peak
const MAX_ROT = 0.8 * DEG;        // ≈0.8 deg peak on closest burst
const FAR_ROT = 0.12 * DEG;       // ≈0.12-0.15 deg on far burst
const MAX_POS = 0.01;             // ≈1 cm peak on closest burst
const FAR_POS = 0.0014;           // ≈1.4 mm on far burst
const RUMBLE_ROT = 0;             // was 0.1 deg at 6-9 Hz through flak/green: ~1.5 px jitter made the outside shimmer (the owner 10 Dec)
const TABLE_LEN = 256;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Deterministic smooth 1D value noise table (zero per-frame allocations).
const NOISE = new Float32Array(TABLE_LEN);
{
  let s = 19440606;
  for (let i = 0; i < TABLE_LEN; i++) {
    s = (s * 16807) % 2147483647;
    NOISE[i] = ((s - 1) / 2147483646) * 2 - 1;
  }
}

function sampleNoise(x) {
  const i0 = Math.floor(x) & (TABLE_LEN - 1);
  const i1 = (i0 + 1) & (TABLE_LEN - 1);
  const f = x - Math.floor(x);
  const u = f * f * (3 - 2 * f);
  return NOISE[i0] + (NOISE[i1] - NOISE[i0]) * u;
}

// 3 summed noise channels at 18-30 Hz for sharp, non-sine shudder (gain-compensated for 3-channel RMS).
function shudder3(t, seed) {
  return (
    sampleNoise(t * 19.3 + seed) * 0.95 +
    sampleNoise(t * 24.7 + seed * 1.73 + 31.4) * 0.60 +
    sampleNoise(t * 29.1 + seed * 2.41 + 87.9) * 0.35
  );
}

// 2 summed noise channels at 6-9 Hz for subtle low flak rumble tremor.
function rumble2(t, seed) {
  return (
    sampleNoise(t * 6.4 + seed) * 0.62 +
    sampleNoise(t * 8.7 + seed * 1.61 + 53.2) * 0.38
  );
}

export function create(ctx) {
  const disabled = new URLSearchParams(location.search).has('noshake');
  const cam = ctx.camera;

  // Fixed pool of 3 concurrent burst slots (no per-frame allocations).
  const slots = [
    { active: false, age: 0, decay: 0.2, rotAmp: 0, posAmp: 0, seed: 0 },
    { active: false, age: 0, decay: 0.2, rotAmp: 0, posAmp: 0, seed: 0 },
    { active: false, age: 0, decay: 0.2, rotAmp: 0, posAmp: 0, seed: 0 },
  ];
  let slotIdx = 0;
  let lastBumpId = ctx.motion?.bumpId ?? 0;
  let prevOx = 0, prevOy = 0, prevOz = 0;

  const metrics = { rotDeg: 0, posCm: 0, peakRotDeg: 0, peakPosCm: 0 };
  ctx.shake = {
    disabled,
    metrics,
    resetPeaks() { metrics.peakRotDeg = 0; metrics.peakPosCm = 0; },
  };

  if (disabled) return { update() {} };

  return {
    update(dt, t) {
      const motion = ctx.motion;
      if (motion && motion.bumpId !== lastBumpId) {
        lastBumpId = motion.bumpId;
        const lb = motion.lastBump;
        if (lb && lb.strength >= 0.35) {
          const near = clamp(lb.near, 0, 1);
          const curve = Math.pow(near, 1.25);
          const s = slots[slotIdx];
          slotIdx = (slotIdx + 1) % slots.length;
          s.active = true;
          s.age = 0;
          s.decay = 0.20 + 0.15 * near;
          s.rotAmp = FAR_ROT + (MAX_ROT - FAR_ROT) * curve;
          s.posAmp = FAR_POS + (MAX_POS - FAR_POS) * curve;
          s.seed = (lastBumpId * 17.37) % TABLE_LEN;
        }
      }

      let rx = 0, ry = 0, rz = 0;
      let ox = 0, oy = 0, oz = 0;

      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (!s.active) continue;
        s.age += dt;
        const env = s.age < ATTACK
          ? s.age / ATTACK
          : Math.exp(-(s.age - ATTACK) / (s.decay * 0.36));
        if (env < 0.004 && s.age >= ATTACK) {
          s.active = false;
          continue;
        }
        const ra = s.rotAmp * env;
        const pa = s.posAmp * env;
        rx += shudder3(t, s.seed + 3.1) * ra;
        ry += shudder3(t, s.seed + 41.7) * ra * 0.75;
        rz += shudder3(t, s.seed + 97.3) * ra * 1.05;
        ox += shudder3(t, s.seed + 131.5) * pa;
        oy += shudder3(t, s.seed + 179.2) * pa;
        oz += shudder3(t, s.seed + 211.8) * pa * 0.5;
      }

      // Low 6-9 Hz rumble tremor during the flak stretch (intensity > 1).
      const intensity = motion?.intensity ?? 1;
      if (intensity > 1.01) {
        const k = clamp((intensity - 1) / 1.6, 0, 1);
        const r = RUMBLE_ROT * k;
        rx += rumble2(t, 11.3) * r;
        ry += rumble2(t, 67.9) * r * 0.6;
        rz += rumble2(t, 143.1) * r * 0.8;
      }

      // Controls overwrite rotation every frame, so add rotation offsets directly.
      cam.rotation.x += rx;
      cam.rotation.y += ry;
      cam.rotation.z += rz;

      // Controls only add walking deltas to position, so remove last frame's offset first.
      cam.position.x = cam.position.x - prevOx + ox;
      cam.position.y = cam.position.y - prevOy + oy;
      cam.position.z = cam.position.z - prevOz + oz;
      prevOx = ox; prevOy = oy; prevOz = oz;

      const rotDeg = Math.hypot(rx, ry, rz) / DEG;
      const posCm = Math.hypot(ox, oy, oz) * 100;
      metrics.rotDeg = rotDeg;
      metrics.posCm = posCm;
      if (rotDeg > metrics.peakRotDeg) metrics.peakRotDeg = rotDeg;
      if (posCm > metrics.peakPosCm) metrics.peakPosCm = posCm;
    },
  };
}

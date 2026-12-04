// Shared helpers for the outside world (NEON-002): random numbers, constants, the two textures.
export const SPEED = 65; // m/s toward -Z (world slides toward +Z)
export const SEA_Y = -150;
export const MOON_RAW = [-300, 130, -90];   // ~22° elevation (GROK-002); Claude

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 256x256 seamless periodic ocean wave texture: R=dH/du, G=dH/dv, B=height, A=chop.
export function buildSeaTexture(THREE) {
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  const rand = makeRng(19440606);
  const waves = [];
  for (let i = 0; i < 16; i++) {
    const tier = i < 5 ? 1 : i < 11 ? 2 : 3;
    const maxK = tier === 1 ? 3 : tier === 2 ? 7 : 15;
    let kx = Math.round((rand() * 2 - 1) * maxK);
    let kz = Math.round((rand() * 2 - 1) * maxK);
    if (kx === 0 && kz === 0) kx = 1;
    const kLen = Math.hypot(kx, kz);
    const amp = (tier === 1 ? 0.22 : tier === 2 ? 0.12 : 0.05) / Math.pow(kLen, 0.85);
    waves.push({ kx, kz, amp, ph: rand() * Math.PI * 2 });
  }
  const tau = Math.PI * 2;
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      let h = 0, dx = 0, dz = 0, chop = 0;
      for (let i = 0; i < waves.length; i++) {
        const w = waves[i];
        const a = tau * (w.kx * u + w.kz * v) + w.ph;
        const s = Math.sin(a);
        const c = Math.cos(a);
        h += s * w.amp;
        dx += c * w.amp * w.kx;
        dz += c * w.amp * w.kz;
        if (i >= 10) chop += s * w.amp;
      }
      const idx = (y * N + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 68)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dz * 68)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(128 + h * 195)));
      data[idx + 3] = Math.max(0, Math.min(255, Math.round(128 + chop * 360)));
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 256x256 wispy stratocumulus bank texture: R=density, G=thickness, BA=billow gradients.
export function buildCloudTexture(THREE) {
  const N = 256;
  const rand = makeRng(60644);
  const grid = new Float32Array(32 * 32);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();

  const vNoise = (x, y, period) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % period) + period) % period;
    const y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const a = grid[(y0 & 31) * 32 + (x0 & 31)];
    const b = grid[(y0 & 31) * 32 + (x1 & 31)];
    const c = grid[(y1 & 31) * 32 + (x0 & 31)];
    const d = grid[(y1 & 31) * 32 + (x1 & 31)];
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  };

  const fbm = (u, v) =>
    vNoise(u * 4, v * 4, 4) * 0.52 +
    vNoise(u * 8 + 3.1, v * 8 + 1.7, 8) * 0.27 +
    vNoise(u * 16 + 7.4, v * 16 + 5.2, 16) * 0.14 +
    vNoise(u * 32 + 11.3, v * 32 + 9.8, 32) * 0.07;

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  const dens = new Float32Array(N * N);
  const thick = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const v = y / (N - 1);
    const dy = (v - 0.5) * 2.0;
    for (let x = 0; x < N; x++) {
      const u = x / (N - 1);
      const dx = (u - 0.5) * 2.0;
      const w1 = fbm(u, v);
      const w2 = fbm(u + (w1 - 0.5) * 0.18, v + (w1 - 0.5) * 0.14);
      const r = Math.hypot(dx, dy * 1.08);
      const edge = smoothstep(0.98, 0.72, Math.max(Math.abs(dx), Math.abs(dy)));
      const shape = smoothstep(0.96, 0.22, r + (w1 - 0.5) * 0.56);
      const d = edge * shape * smoothstep(0.24, 0.78, w2 * 0.78 + shape * 0.36);
      const i = y * N + x;
      dens[i] = d;
      thick[i] = d * (0.45 + 0.55 * w2);
    }
  }

  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    const ym = Math.max(0, y - 3);
    const yp = Math.min(N - 1, y + 3);
    for (let x = 0; x < N; x++) {
      const xm = Math.max(0, x - 3);
      const xp = Math.min(N - 1, x + 3);
      const i = y * N + x;
      const gx = (thick[y * N + xp] - thick[y * N + xm]) * 2.6;
      const gy = (thick[yp * N + x] - thick[ym * N + x]) * 2.6;
      const idx = i * 4;
      data[idx] = Math.min(255, Math.round(dens[i] * 255));
      data[idx + 1] = Math.min(255, Math.round(thick[i] * 255));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(128 + gx * 127)));
      data[idx + 3] = Math.max(0, Math.min(255, Math.round(128 + gy * 127)));
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}


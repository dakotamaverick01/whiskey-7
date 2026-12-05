// Shared helpers for the outside world (NEON-002 / NEON-006): RNG, constants, procedural textures.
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

function makePeriodicNoise(rand, size) {
  const mask = size - 1;
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  return (u, v, period) => {
    const x = u * period;
    const y = v * period;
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
    const r0 = (y0 & mask) * size;
    const r1 = (y1 & mask) * size;
    const a = grid[r0 + (x0 & mask)];
    const b = grid[r0 + (x1 & mask)];
    const c = grid[r1 + (x0 & mask)];
    const d = grid[r1 + (x1 & mask)];
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  };
}

// 512x512 seamless directional ocean texture:
// R=dH/du, G=dH/dv, B=crest height (Stokes-sharpened + domain-warped), A=uncorrelated macro fBm.
export function buildSeaTexture(THREE) {
  const N = 512;
  const mask = N - 1;
  const total = N * N;
  const rand = makeRng(19440606);

  // Trig LUT for integer-frequency periodic waves (zero trig calls in the pixel loop).
  const sinTab = new Float32Array(N);
  const cosTab = new Float32Array(N);
  const tau = Math.PI * 2;
  for (let i = 0; i < N; i++) {
    const a = (tau * i) / N;
    sinTab[i] = Math.sin(a);
    cosTab[i] = Math.cos(a);
  }

  // Directional wind-driven wave spectrum (primary propagation along +v, wider spread at high k).
  const numWaves = 30;
  const kxArr = new Int32Array(numWaves);
  const kzArr = new Int32Array(numWaves);
  const phArr = new Int32Array(numWaves);
  const ampArr = new Float32Array(numWaves);
  const stokesArr = new Float32Array(numWaves);
  const warpSign = new Int8Array(numWaves);

  for (let i = 0; i < numWaves; i++) {
    const tier = i < 8 ? 1 : i < 18 ? 2 : 3;
    let kx, kz;
    if (tier === 1) {
      kz = 2 + Math.floor(rand() * 5);
      kx = Math.round((rand() * 2 - 1) * Math.max(1, kz * 0.65));
    } else if (tier === 2) {
      kz = 5 + Math.floor(rand() * 11);
      kx = Math.round((rand() * 2 - 1) * kz * 0.85);
    } else {
      kz = 12 + Math.floor(rand() * 23);
      kx = Math.round((rand() * 2 - 1) * kz * 1.15);
    }
    if (kx === 0 && kz === 0) kz = 2;
    const kLen = Math.hypot(kx, kz);
    const baseAmp = tier === 1 ? 0.55 : tier === 2 ? 0.34 : 0.20;
    kxArr[i] = kx;
    kzArr[i] = kz;
    phArr[i] = Math.floor(rand() * N);
    ampArr[i] = (baseAmp * (0.72 + 0.56 * rand())) / Math.pow(kLen, 1.12);
    stokesArr[i] = tier === 1 ? 0.24 : tier === 2 ? 0.20 : 0.14;
    warpSign[i] = (i & 1) ? 1 : -1;
  }

  // Smooth periodic noise for organic wave-crest bending and uncorrelated macro sea-state channel.
  const warpNoise = makePeriodicNoise(makeRng(19440605), 32);
  const macroNoise = makePeriodicNoise(makeRng(19440607), 32);

  const height = new Float32Array(total);
  const macro = new Float32Array(total);
  let hSum = 0;
  let hSqSum = 0;
  let mMin = 1e9;
  let mMax = -1e9;

  for (let y = 0; y < N; y++) {
    const v = y / N;
    const row = y * N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const wBase =
        (warpNoise(u, v, 4) - 0.5) * 1.1 +
        (warpNoise(u + 0.37, v + 0.19, 8) - 0.5) * 0.55;
      const wOff = Math.round(wBase * 24);

      let h =
        (warpNoise(u + 0.13, v + 0.61, 16) - 0.5) * 0.11 +
        (warpNoise(u + 0.71, v + 0.29, 32) - 0.5) * 0.055;

      for (let w = 0; w < numWaves; w++) {
        const idx = (phArr[w] + kxArr[w] * x + kzArr[w] * y + warpSign[w] * wOff) & mask;
        h += ampArr[w] * (sinTab[idx] - stokesArr[w] * cosTab[(idx << 1) & mask]);
      }

      const i = row + x;
      height[i] = h;
      hSum += h;
      hSqSum += h * h;

      // Domain-warped multi-octave macro variation (independent of wave crests).
      const mw1 = macroNoise(u, v, 2) - 0.5;
      const mw2 = macroNoise(u + 0.43, v + 0.27, 4) - 0.5;
      const mu = u + mw1 * 0.14;
      const mv = v + mw2 * 0.14;
      const m =
        macroNoise(mu, mv, 2) * 0.46 +
        macroNoise(mu + 0.21, mv + 0.53, 4) * 0.30 +
        macroNoise(mu + 0.67, mv + 0.11, 8) * 0.16 +
        macroNoise(mu + 0.31, mv + 0.83, 16) * 0.08;
      macro[i] = m;
      if (m < mMin) mMin = m;
      if (m > mMax) mMax = m;
    }
  }

  const hMean = hSum / total;
  const hStd = Math.sqrt(Math.max(1e-6, hSqSum / total - hMean * hMean));
  const hInv = 1 / (hStd * 4.6);

  // Compute periodic central-difference gradients and RMS normalization.
  const gxArr = new Float32Array(total);
  const gyArr = new Float32Array(total);
  let gSqSum = 0;
  for (let y = 0; y < N; y++) {
    const ym = ((y - 1) & mask) * N;
    const yp = ((y + 1) & mask) * N;
    const row = y * N;
    for (let x = 0; x < N; x++) {
      const gx = height[row + ((x + 1) & mask)] - height[row + ((x - 1) & mask)];
      const gy = height[yp + x] - height[ym + x];
      const i = row + x;
      gxArr[i] = gx;
      gyArr[i] = gy;
      gSqSum += gx * gx + gy * gy;
    }
  }
  const gRms = Math.sqrt(Math.max(1e-8, gSqSum / (2 * total)));
  const gScale = 0.24 / gRms;
  const mInv = 1 / Math.max(1e-5, mMax - mMin);

  const data = new Uint8Array(total * 4);
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const r = 128 + gxArr[i] * gScale * 127;
    const g = 128 + gyArr[i] * gScale * 127;
    const b = (0.5 + (height[i] - hMean) * hInv) * 255;
    const a = (macro[i] - mMin) * mInv * 255;
    data[idx] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    data[idx + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    data[idx + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
    data[idx + 3] = a < 0 ? 0 : a > 255 ? 255 : Math.round(a);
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
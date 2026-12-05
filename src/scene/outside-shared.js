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

// 512x512 2x2 atlas of 4 distinct multi-lobe cumulus/stratocumulus puffs:
// R=soft density, G=billow thickness/height, BA=lumpy 3D dome gradients.
export function buildCloudTexture(THREE) {
  const N = 512;
  const T = 256;
  const rand = makeRng(60644);
  const grid = new Float32Array(64 * 64);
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
    const a = grid[(y0 & 63) * 64 + (x0 & 63)];
    const b = grid[(y0 & 63) * 64 + (x1 & 63)];
    const c = grid[(y1 & 63) * 64 + (x0 & 63)];
    const d = grid[(y1 & 63) * 64 + (x1 & 63)];
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  };

  const fbm = (u, v, ox, oy) =>
    vNoise(u * 4 + ox, v * 4 + oy, 64) * 0.48 +
    vNoise(u * 8 + ox * 1.7 + 3.1, v * 8 + oy * 1.3 + 1.7, 64) * 0.27 +
    vNoise(u * 16 + ox * 2.3 + 7.4, v * 16 + oy * 2.1 + 5.2, 64) * 0.16 +
    vNoise(u * 32 + ox * 3.1 + 11.3, v * 32 + oy * 2.9 + 9.8, 64) * 0.09;

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  // 4 distinct cumulus lobe clusters: [cx, cy, rx, ry, weight] in [-1, 1] tile space
  const tileLobes = [
    // Tile 0: classic lumpy cumulus bank with tall center crown
    [[0.0, 0.08, 0.56, 0.44, 1.0], [-0.36, -0.06, 0.42, 0.34, 0.88], [0.36, -0.04, 0.44, 0.36, 0.90],
     [-0.18, 0.22, 0.36, 0.32, 0.85], [0.22, 0.18, 0.34, 0.30, 0.82], [0.0, -0.18, 0.52, 0.28, 0.78]],
    // Tile 1: wide stratocumulus ridge with asymmetrical billows
    [[-0.28, 0.06, 0.48, 0.38, 0.96], [0.16, 0.14, 0.46, 0.40, 0.95], [0.44, -0.08, 0.36, 0.28, 0.80],
     [-0.46, -0.10, 0.34, 0.28, 0.76], [0.0, -0.12, 0.54, 0.30, 0.84], [-0.08, 0.24, 0.32, 0.28, 0.78]],
    // Tile 2: rounded puffy turret / mid-bank volume
    [[0.04, 0.04, 0.54, 0.50, 1.0], [-0.30, -0.04, 0.40, 0.38, 0.86], [0.32, 0.06, 0.38, 0.36, 0.84],
     [-0.12, 0.26, 0.34, 0.32, 0.82], [0.18, -0.20, 0.40, 0.30, 0.78]],
    // Tile 3: soft wispy mist / thin stratiform veil
    [[0.0, 0.0, 0.66, 0.44, 0.92], [-0.38, 0.06, 0.44, 0.34, 0.76], [0.38, -0.05, 0.46, 0.34, 0.78],
     [0.06, 0.16, 0.42, 0.30, 0.72], [-0.14, -0.14, 0.44, 0.28, 0.70]],
  ];

  const dens = new Float32Array(N * N);
  const thick = new Float32Array(N * N);

  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const tIdx = ty * 2 + tx;
      const lobes = tileLobes[tIdx];
      const ox = 5.3 + tIdx * 13.7;
      const oy = 8.1 + tIdx * 17.3;
      const isWisp = tIdx === 3;

      for (let ly = 0; ly < T; ly++) {
        const v = ly / (T - 1);
        const dy = (v - 0.5) * 2.0;
        const gy = ty * T + ly;
        for (let lx = 0; lx < T; lx++) {
          const u = lx / (T - 1);
          const dx = (u - 0.5) * 2.0;
          const gx = tx * T + lx;

          // Soft radial + border fade so puffs never show hard or rectangular edges
          const rEdge = Math.hypot(dx, dy);
          const border = smoothstep(0.96, 0.48, Math.max(Math.abs(dx), Math.abs(dy)))
                       * smoothstep(1.06, 0.56, rEdge);
          if (border <= 0.0001) continue;

          const w1 = fbm(u, v, ox, oy);
          const w2 = fbm(u + (w1 - 0.5) * 0.24, v + (w1 - 0.5) * 0.20, ox + 19.2, oy + 7.4);
          const ridge = 1.0 - Math.abs(w2 * 2.0 - 1.0);

          // Combine spherical cumulus lobes (smooth-max dome height)
          let dome = 0.0;
          for (let l = 0; l < lobes.length; l++) {
            const lb = lobes[l];
            const px = (dx - lb[0]) / lb[2];
            const py = (dy - lb[1]) / lb[3];
            const r2 = px * px + py * py;
            if (r2 < 1.45) {
              const h = Math.max(0, 1.0 - r2 * 0.78) * lb[4];
              dome = Math.max(dome, h) + Math.min(dome, h) * 0.30;
            }
          }
          dome = Math.min(1.18, dome);

          // Soft feathery edge erosion while keeping puffy lumpy billow cores
          const erode = (w1 - 0.45) * (isWisp ? 0.56 : 0.48) + (w2 - 0.5) * 0.28;
          const raw = dome + erode;
          const d = border * smoothstep(isWisp ? 0.10 : 0.14, isWisp ? 0.90 : 0.80, raw);
          const th = d * Math.min(1.0, 0.28 + 0.52 * dome + 0.28 * ridge);

          const i = gy * N + gx;
          dens[i] = d;
          thick[i] = th;
        }
      }
    }
  }

  const data = new Uint8Array(N * N * 4);
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const yMin = ty * T;
      const yMax = yMin + T - 1;
      const xMin = tx * T;
      const xMax = xMin + T - 1;
      for (let y = yMin; y <= yMax; y++) {
        const ym = Math.max(yMin, y - 4);
        const yp = Math.min(yMax, y + 4);
        for (let x = xMin; x <= xMax; x++) {
          const xm = Math.max(xMin, x - 4);
          const xp = Math.min(xMax, x + 4);
          const i = y * N + x;
          const gx = (thick[y * N + xp] - thick[y * N + xm]) * 2.4;
          const gy = (thick[yp * N + x] - thick[ym * N + x]) * 2.4;
          const idx = i * 4;
          data[idx] = Math.min(255, Math.round(dens[i] * 255));
          data[idx + 1] = Math.min(255, Math.round(thick[i] * 255));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round(128 + gx * 127)));
          data[idx + 3] = Math.max(0, Math.min(255, Math.round(128 + gy * 127)));
        }
      }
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
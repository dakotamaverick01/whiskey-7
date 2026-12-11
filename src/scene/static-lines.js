// Static lines (NEON-049 / NEON-059): yellow-olive webbing from each standing man's T-5 main pack
// to a snap hook on the overhead anchor cable (x = 0, y = 1.74). Pays out as each man steps out,
// snaps taut with one quick bounce, and trails out of the door fluttering against the hull.
// One BufferGeometry + one Mesh (+1 draw call, < 600 tris, <= 18 trailing lines).
import * as THREE from 'three';

const CABLE_Y = 1.74;
const CABLE_Z0 = -4.60;             // forward end of anchor cable (cabin-parts.js)
const CABLE_Z1 = 3.95;              // aft end of anchor cable past the door
const HOOK_FWD = 0.35;              // snap hook sits ~0.35 m ahead of the man along the cable
const HOOK_EYE_Y = CABLE_Y - 0.045; // bottom of snap hook where webbing attaches
const HOOK_UP_T = 216;              // "HOOK UP!" in director.js
const HOOK_WAVE = 3.0;              // seconds for all men to hook up from the door end
const SEGS = 8;                     // ribbon segments per line (9 cross-sections)
const MAX_TRAIL = 18;               // brief cap: <= 18 trailing lines
const HALF_W = 0.0125;              // 2.5 cm wide flat webbing
const HOOK_W = 0.012, HOOK_H = 0.032, HOOK_D = 0.018;
const RIBBON_VERTS = (SEGS + 1) * 2;
const HOOK_VERTS = 24;
const VERTS_PER = RIBBON_VERTS + HOOK_VERTS;

// Unit box faces (6 faces x 4 corners) + outward normals for snap hooks.
const BOX_FACES = [
  [[1, 0, 0],  [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
  [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
  [[0, 1, 0],  [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
  [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
  [[0, 0, 1],  [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  if (params.has('nolines') || !ctx.stick?.standing || !ctx.stick?.seats) return { update() {} };

  const standing = ctx.stick.standing;
  const seats = ctx.stick.seats;
  const count = seats.length;
  const door = ctx.cabin.door;
  const doorX = ctx.cabin.doorPos.x;

  // Hook-up order matches exit order: jumpmaster at the door first, then aft-to-forward.
  const order = seats.map((seat, i) => ({ i, seat }))
    .sort((a, b) => (b.seat.role === 'jumpmaster') - (a.seat.role === 'jumpmaster') || b.seat.z - a.seat.z)
    .map(({ i }) => i);
  const slotOf = new Int32Array(count);
  order.forEach((i, slot) => { slotOf[i] = slot; });

  // Single BufferGeometry for all ribbons + snap hooks.
  const totalVerts = count * VERTS_PER;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = [];

  const webCol = new THREE.Color(0xb2a87a).convertSRGBToLinear();
  const hookCol = new THREE.Color(0xa2aaa2).convertSRGBToLinear();

  for (let i = 0; i < count; i++) {
    const vBase = i * VERTS_PER;
    for (let k = 0; k < RIBBON_VERTS; k++) {
      const c = (vBase + k) * 3;
      colors[c] = webCol.r; colors[c + 1] = webCol.g; colors[c + 2] = webCol.b;
    }
    for (let s = 0; s < SEGS; s++) {
      const a = vBase + s * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    const hBase = vBase + RIBBON_VERTS;
    for (let f = 0; f < 6; f++) {
      const [n] = BOX_FACES[f];
      const fb = hBase + f * 4;
      for (let j = 0; j < 4; j++) {
        const idx = (fb + j) * 3;
        normals[idx] = n[0]; normals[idx + 1] = n[1]; normals[idx + 2] = n[2];
        colors[idx] = hookCol.r; colors[idx + 1] = hookCol.g; colors[idx + 2] = hookCol.b;
      }
      indices.push(fb, fb + 1, fb + 2, fb, fb + 2, fb + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', normAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.88, metalness: 0.08, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'staticLines';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  ctx.plane.add(mesh);

  const isStory = params.has('story');
  const bench = params.has('bench');
  let storyT = isStory ? (Number(params.get('t')) || 0) : 0;
  let goneCount = 0;

  const lines = Array.from({ length: count }, (_, i) => ({
    hookAt: HOOK_UP_T + (slotOf[i] / Math.max(1, count - 1)) * HOOK_WAVE,
    phase: i * 1.73 + 0.4,
    sagBase: 0.085 + (i % 4) * 0.011,
    seenStanding: false,
    hooked: false,
    hookedAt: 0,
    gone: false,
    goneTime: 0,
    goneRank: 0,
    hookZ: CABLE_Z0,
    hasHookZ: false,
    lastEnd: new THREE.Vector3(),
  }));

  const _m = new THREE.Matrix4();
  const _pos = new THREE.Vector3(), _quat = new THREE.Quaternion(), _scl = new THREE.Vector3();
  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _pj = new THREE.Vector3(), _bow = new THREE.Vector3();
  const _pts = Array.from({ length: SEGS + 1 }, () => new THREE.Vector3());

  function hideLine(i) {
    const start = i * VERTS_PER * 3, end = start + VERTS_PER * 3;
    for (let k = start; k < end; k++) positions[k] = 0;
  }

  function writeHook(i, hz) {
    const hBase = i * VERTS_PER + RIBBON_VERTS;
    const cy = CABLE_Y - 0.014;
    for (let f = 0; f < 6; f++) {
      const corners = BOX_FACES[f][1], fb = hBase + f * 4;
      for (let j = 0; j < 4; j++) {
        const c = corners[j], idx = (fb + j) * 3;
        positions[idx] = c[0] * HOOK_W;
        positions[idx + 1] = cy + c[1] * HOOK_H;
        positions[idx + 2] = hz + c[2] * HOOK_D;
      }
    }
  }

  // Emit ribbon vertices and normals from pre-filled _pts[0..SEGS].
  function flushRibbon(i) {
    const vBase = i * VERTS_PER;
    for (let s = 0; s <= SEGS; s++) {
      const a = _pts[s > 0 ? s - 1 : 0];
      const b = _pts[s < SEGS ? s + 1 : SEGS];
      let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z;
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;

      let sx, sy, sz;
      if (Math.abs(tx) > Math.abs(tz)) { sx = ty; sy = -tx; sz = 0; }
      else if (Math.abs(ty) < 0.94) { sx = -tz; sy = 0; sz = tx; }
      else { sx = 1; sy = 0; sz = 0; }
      const sl = Math.hypot(sx, sy, sz) || 1;
      sx /= sl; sy /= sl; sz /= sl;

      let nx = sy * tz - sz * ty, ny = sz * tx - sx * tz, nz = sx * ty - sy * tx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      const p = _pts[s];
      const wx = sx * HALF_W, wy = sy * HALF_W, wz = sz * HALF_W;
      const idx0 = (vBase + s * 2) * 3, idx1 = idx0 + 3;
      positions[idx0] = p.x - wx; positions[idx0 + 1] = p.y - wy; positions[idx0 + 2] = p.z - wz;
      positions[idx1] = p.x + wx; positions[idx1 + 1] = p.y + wy; positions[idx1 + 2] = p.z + wz;
      normals[idx0] = nx; normals[idx0 + 1] = ny; normals[idx0 + 2] = nz;
      normals[idx1] = nx; normals[idx1 + 1] = ny; normals[idx1 + 2] = nz;
    }
  }

  function writeRibbon(i, p0, p1, sag, bowX, bowZ) {
    for (let s = 0; s <= SEGS; s++) {
      const u = s / SEGS, arch = 4 * u * (1 - u);
      _pts[s].set(
        p0.x + (p1.x - p0.x) * u + bowX * arch,
        p0.y + (p1.y - p0.y) * u - sag * arch,
        p0.z + (p1.z - p0.z) * u + bowZ * arch,
      );
    }
    flushRibbon(i);
  }

  // Two-span door-trailing ribbon: hook -> aft door jamb (0..3) -> streaming aft along hull (4..8).
  function writeTrailing(i, hook, jamb, tail, t, phase, whipAmp, flutterAmp) {
    const split = 4;
    for (let s = 0; s <= SEGS; s++) {
      if (s <= split) {
        const u = s / split;
        const arch = 4 * u * (1 - u);
        const w = whipAmp * Math.sin(u * Math.PI) + flutterAmp * 0.12 * Math.sin(t * 20 + phase + u * 3);
        _pts[s].set(
          hook.x + (jamb.x - hook.x) * u,
          hook.y + (jamb.y - hook.y) * u + w - 0.015 * arch * (flutterAmp > 0 ? 1 : 0),
          hook.z + (jamb.z - hook.z) * u,
        );
      } else {
        const u = (s - split) / (SEGS - split);
        const wave = Math.sin(t * 27 - u * 6.5 + phase);
        const slap = Math.sin(t * 17.5 - u * 4.2 + phase * 1.4);
        // Flutter slaps against the outer hull (-X) and ripples vertically in the 110 mph slipstream.
        const fx = -Math.abs(slap) * 0.045 * u * flutterAmp - 0.02 * u;
        const fy = (wave * 0.055 * u + whipAmp * 0.7) * (flutterAmp + (whipAmp !== 0 ? 0.5 : 0));
        _pts[s].set(
          jamb.x + (tail.x - jamb.x) * u + fx,
          jamb.y + (tail.y - jamb.y) * u + fy,
          jamb.z + (tail.z - jamb.z) * u,
        );
      }
    }
    flushRibbon(i);
  }

  return {
    update(dt, t) {
      if (isStory && ctx.started && !bench) storyT += dt;
      const motionK = (ctx.motion?.intensity ?? 1) + (ctx.motion?.jolt ?? 0) * 0.6;
      const roll = ctx.plane.rotation.z;
      const pitch = ctx.plane.rotation.x;
      const step = Math.min(1, dt * 10);

      for (let i = 0; i < count; i++) {
        const st = lines[i];
        standing.getMatrixAt(i, _m);
        _m.decompose(_pos, _quat, _scl);
        const visible = _scl.x > 0.01;
        const info = ctx.stick?.exitInfo?.(i) || null;

        if (!visible) {
          if (st.seenStanding && !st.gone) {
            st.gone = true;
            st.goneTime = 0;
            st.goneRank = goneCount++;
          }
          if (!st.gone) { hideLine(i); continue; }
        } else {
          st.seenStanding = true;
        }

        if (isStory && storyT < st.hookAt) { hideLine(i); continue; }
        if (!st.hooked) {
          const inAisle = (_pos.x > -0.26 && _pos.x < 0.18) || _pos.z > door.z0 - 0.5;
          if (!inAisle) { hideLine(i); continue; }
          st.hooked = true;
          st.hookedAt = isStory ? storyT : t;
        }

        if (!st.gone) {
          // Top-right corner of the T-5 main pack in the standing figure's local frame.
          _p0.set(-0.10, 1.40, 0.14).applyMatrix4(_m);
          const leaping = info?.phase === 'leap' || _pos.x < doorX - 0.05;
          const atDoor = info?.phase === 'turn' || info?.phase === 'brace';
          const targetZ = (leaping || atDoor)
            ? clamp(door.z1 - 0.12, CABLE_Z0, CABLE_Z1)
            : clamp(_pos.z + HOOK_FWD, CABLE_Z0, CABLE_Z1 - 0.12);
          if (!st.hasHookZ) { st.hookZ = targetZ; st.hasHookZ = true; }
          else st.hookZ += (targetZ - st.hookZ) * step;
          _p1.set(0, HOOK_EYE_Y, st.hookZ);

          if (leaping) {
            // Paying out through the door opening after the departing man, pulling taut.
            const f = info ? info.outFrac : clamp((doorX - _pos.x) / 1.4, 0, 1);
            _pj.set(doorX - 0.02, 1.24 - 0.12 * f, door.z1 - 0.06);
            _p0.set(
              doorX - 0.18 - f * 0.72,
              clamp(1.26 - f * 0.32, 0.88, 1.38),
              door.z1 - 0.04 + f * 0.68,
            );
            st.lastEnd.copy(_p0);
            writeTrailing(i, _p1, _pj, _p0, t, st.phase, 0, 0.15 * f);
            writeHook(i, st.hookZ);
          } else {
            const hookIn = smooth(((isStory ? storyT : t) - st.hookedAt) / 0.25);
            if (hookIn < 1) _p1.lerpVectors(_p0, _p1, hookIn);
            _bow.set(0, 0, 1).applyQuaternion(_quat);
            const swayX = -roll * 0.42 + Math.sin(t * 2.2 + st.phase) * 0.008 * motionK;
            const swayZ = pitch * 0.30 + Math.cos(t * 1.8 + st.phase) * 0.005 * motionK;
            const sag = st.sagBase * (atDoor ? 0.45 : 1) * hookIn;
            st.lastEnd.copy(_p0);
            writeRibbon(i, _p0, _p1, sag, _bow.x * 0.105 + swayX, _bow.z * 0.06 + swayZ);
            writeHook(i, st.hookZ);
          }
        } else {
          // Cap trailing lines at <= 18 as budgeted.
          if (st.goneRank >= MAX_TRAIL) { hideLine(i); continue; }
          st.goneTime += dt;
          const rank = st.goneRank;
          const targetZ = clamp(door.z1 - 0.08 - (rank % 9) * 0.022 - Math.floor(rank / 9) * 0.014,
            door.z0 + 0.30, door.z1 - 0.06);
          st.hookZ += (targetZ - st.hookZ) * Math.min(1, dt * 10);
          _p1.set(0, HOOK_EYE_Y, st.hookZ);

          // Aft door jamb contact point (slight vertical spread so stacked lines read individually).
          const jambY = 1.06 + (rank % 6) * 0.042;
          _pj.set(doorX - 0.03, jambY, door.z1 - 0.04);

          if (st.goneTime < 0.12) {
            // Pull dead-straight taut out of the door as the chute deploys.
            const k = smooth(st.goneTime / 0.12);
            _p0.set(
              st.lastEnd.x + (doorX - 0.85 - st.lastEnd.x) * k,
              st.lastEnd.y + (jambY - 0.08 - st.lastEnd.y) * k,
              st.lastEnd.z + (door.z1 + 0.82 - st.lastEnd.z) * k,
            );
            writeTrailing(i, _p1, _pj, _p0, t, st.phase, 0, 0.1);
          } else if (st.goneTime < 0.32) {
            // One quick recoil bounce after snapping taut.
            const u = (st.goneTime - 0.12) / 0.20;
            const bounce = Math.sin(u * Math.PI) * Math.exp(-u * 2.2);
            const whip = bounce * 0.11;
            _p0.set(
              doorX - 0.85 + 0.77 * smooth(u) + 0.10 * bounce,
              jambY - 0.08 + 0.09 * bounce,
              door.z1 + 0.82 + 0.14 * smooth(u) - 0.16 * bounce,
            );
            writeTrailing(i, _p1, _pj, _p0, t, st.phase, whip, 0.4 + 0.6 * u);
          } else {
            // Trailing aft out of the door, fluttering rapidly against the outer hull skin.
            _p0.set(doorX - 0.08, jambY - 0.07, door.z1 + 0.96 + (rank % 3) * 0.06);
            writeTrailing(i, _p1, _pj, _p0, t, st.phase, 0, 1.0);
          }
          writeHook(i, st.hookZ);
        }
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
    },
  };
}

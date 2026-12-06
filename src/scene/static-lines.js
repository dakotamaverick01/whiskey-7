// Static lines (NEON-049): yellow-olive webbing from each standing man's T-5 main pack to a snap
// hook on the overhead anchor cable (x = 0, y = 1.74). Appears in turn at "HOOK UP!" (216 s),
// slides along the cable as the stick shuffles aft, snaps taut toward the door on exit, and trails
// out of the doorway in the slipstream. One BufferGeometry + one Mesh (+1 draw call, < 600 tris).
import * as THREE from 'three';

const CABLE_Y = 1.74;
const CABLE_Z0 = -4.60;             // forward end of anchor cable (cabin-parts.js)
const CABLE_Z1 = 3.95;              // aft end of anchor cable past the door
const HOOK_FWD = 0.35;              // snap hook sits ~0.35 m ahead of the man along the cable
const HOOK_EYE_Y = CABLE_Y - 0.045; // bottom of snap hook where webbing attaches
const HOOK_UP_T = 216;              // "HOOK UP!" in director.js
const HOOK_WAVE = 3.0;              // seconds for all men to hook up from the door end
const SEGS = 8;                     // ribbon segments per line (9 cross-sections)
const HALF_W = 0.0125;              // 2.5 cm wide flat webbing
const HOOK_W = 0.012, HOOK_H = 0.032, HOOK_D = 0.018;   // half-extents of snap hook box
const RIBBON_VERTS = (SEGS + 1) * 2;
const HOOK_VERTS = 24;
const VERTS_PER = RIBBON_VERTS + HOOK_VERTS;

// Unit box faces (6 faces × 4 corners) + outward normals for snap hooks.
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
  const doorZ = (door.z0 + door.z1) / 2;

  // Hook-up order matches exit order: jumpmaster at the door first, then aft-to-forward.
  const order = seats.map((seat, i) => ({ i, seat }))
    .sort((a, b) => (b.seat.role === 'jumpmaster') - (a.seat.role === 'jumpmaster') || b.seat.z - a.seat.z)
    .map(({ i }) => i);
  const slotOf = new Int32Array(count);
  order.forEach((i, slot) => { slotOf[i] = slot; });

  // Single BufferGeometry for all 19 ribbons + 19 snap hooks.
  const totalVerts = count * VERTS_PER;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = [];

  const webCol = new THREE.Color(0xb2a87a).convertSRGBToLinear();   // olive-khaki webbing, lighter than uniform
  const hookCol = new THREE.Color(0xa2aaa2).convertSRGBToLinear();  // cadmium steel snap hook

  for (let i = 0; i < count; i++) {
    const vBase = i * VERTS_PER;
    // Ribbon colour & indices
    for (let k = 0; k < RIBBON_VERTS; k++) {
      const c = (vBase + k) * 3;
      colors[c] = webCol.r; colors[c + 1] = webCol.g; colors[c + 2] = webCol.b;
    }
    for (let s = 0; s < SEGS; s++) {
      const a = vBase + s * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    // Snap hook box colour, fixed normals & indices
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

  // Per-man state (no per-frame allocations).
  const isStory = params.has('story');
  const bench = params.has('bench');
  let storyT = isStory ? (Number(params.get('t')) || 0) : 0;
  let goneCount = 0;

  const lines = Array.from({ length: count }, (_, i) => ({
    hookAt: HOOK_UP_T + (slotOf[i] / Math.max(1, count - 1)) * HOOK_WAVE,
    phase: i * 1.73 + 0.4,
    sagBase: 0.085 + (i % 4) * 0.011,       // 8.5–11.8 cm slack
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

  // Reusable math scratchpad.
  const _m = new THREE.Matrix4();
  const _pos = new THREE.Vector3(), _quat = new THREE.Quaternion(), _scl = new THREE.Vector3();
  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3();
  const _bow = new THREE.Vector3();
  const _pts = Array.from({ length: SEGS + 1 }, () => new THREE.Vector3());

  function hideLine(i) {
    const start = i * VERTS_PER * 3;
    const end = start + VERTS_PER * 3;
    for (let k = start; k < end; k++) positions[k] = 0;
  }

  function writeHook(i, hz) {
    const hBase = i * VERTS_PER + RIBBON_VERTS;
    const cy = CABLE_Y - 0.014;
    for (let f = 0; f < 6; f++) {
      const corners = BOX_FACES[f][1];
      const fb = hBase + f * 4;
      for (let j = 0; j < 4; j++) {
        const c = corners[j];
        const idx = (fb + j) * 3;
        positions[idx] = c[0] * HOOK_W;
        positions[idx + 1] = cy + c[1] * HOOK_H;
        positions[idx + 2] = hz + c[2] * HOOK_D;
      }
    }
  }

  function writeRibbon(i, p0, p1, sag, bowX, bowZ) {
    for (let s = 0; s <= SEGS; s++) {
      const u = s / SEGS;
      const arch = 4 * u * (1 - u);
      _pts[s].set(
        p0.x + (p1.x - p0.x) * u + bowX * arch,
        p0.y + (p1.y - p0.y) * u - sag * arch,
        p0.z + (p1.z - p0.z) * u + bowZ * arch,
      );
    }
    const vBase = i * VERTS_PER;
    for (let s = 0; s <= SEGS; s++) {
      const a = _pts[s > 0 ? s - 1 : 0];
      const b = _pts[s < SEGS ? s + 1 : SEGS];
      let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z;
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;

      // Ribbon width vector perpendicular to tangent, facing the aisle camera & jump light.
      let sx, sy, sz;
      if (Math.abs(tx) > Math.abs(tz)) { sx = ty; sy = -tx; sz = 0; }      // cross(T, (0,0,1)) for door-trailing lines
      else if (Math.abs(ty) < 0.94) { sx = -tz; sy = 0; sz = tx; }         // cross(T, (0,1,0)) for aisle lines
      else { sx = 1; sy = 0; sz = 0; }
      const sl = Math.hypot(sx, sy, sz) || 1;
      sx /= sl; sy /= sl; sz /= sl;

      // Normal = cross(side, T)
      let nx = sy * tz - sz * ty;
      let ny = sz * tx - sx * tz;
      let nz = sx * ty - sy * tx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      const p = _pts[s];
      const wx = sx * HALF_W, wy = sy * HALF_W, wz = sz * HALF_W;
      const idx0 = (vBase + s * 2) * 3;
      const idx1 = idx0 + 3;
      positions[idx0] = p.x - wx; positions[idx0 + 1] = p.y - wy; positions[idx0 + 2] = p.z - wz;
      positions[idx1] = p.x + wx; positions[idx1 + 1] = p.y + wy; positions[idx1 + 2] = p.z + wz;
      normals[idx0] = nx; normals[idx0 + 1] = ny; normals[idx0 + 2] = nz;
      normals[idx1] = nx; normals[idx1 + 1] = ny; normals[idx1 + 2] = nz;
    }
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

        // Before HOOK UP! (216 s) in story mode, or while still stepping off the bench, keep hidden.
        if (isStory && storyT < st.hookAt) { hideLine(i); continue; }
        if (!st.hooked) {
          const inAisle = (_pos.x > -0.26 && _pos.x < 0.18) || _pos.z > door.z0 - 0.5;
          if (!inAisle) { hideLine(i); continue; }
          st.hooked = true;
          st.hookedAt = isStory ? storyT : t;
        }

        if (!st.gone) {
          // Top-right corner of the T-5 main pack in the standing figure's local frame.
          // Local +X = forward, +Y = up, +Z = right shoulder (clears the helmet cleanly).
          _p0.set(-0.10, 1.40, 0.14).applyMatrix4(_m);

          const outside = _pos.x < doorX - 0.05;
          const targetZ = outside
            ? clamp(door.z1 - 0.12, CABLE_Z0, CABLE_Z1)
            : clamp(_pos.z + HOOK_FWD, CABLE_Z0, CABLE_Z1 - 0.12);
          if (!st.hasHookZ) { st.hookZ = targetZ; st.hasHookZ = true; }
          else st.hookZ += (targetZ - st.hookZ) * step;

          _p1.set(0, HOOK_EYE_Y, st.hookZ);

          // Ease-in over 0.25 s right as each man hooks up.
          const hookIn = smooth(((isStory ? storyT : t) - st.hookedAt) / 0.25);
          if (hookIn < 1) _p1.lerpVectors(_p0, _p1, hookIn);

          // Outward shoulder clearance bow in local +Z so the ribbon never clips the helmet.
          _bow.set(0, 0, 1).applyQuaternion(_quat);
          const insideK = outside ? 0 : 1;
          const swayX = -roll * 0.42 + Math.sin(t * 2.2 + st.phase) * 0.008 * motionK;
          const swayZ = pitch * 0.30 + Math.cos(t * 1.8 + st.phase) * 0.005 * motionK;

          let sag = st.sagBase * insideK * hookIn;
          if (outside) {
            // Man is leaping through/past the doorway: route cleanly through the opening, pulled taut.
            const distOut = Math.min(1, (doorX - _pos.x) / 1.5);
            _p0.set(
              doorX - 0.25 - distOut * 0.30,
              clamp(_p0.y, 0.85, 1.45),
              clamp(_p0.z, door.z0 + 0.12, door.z1 - 0.08),
            );
            sag = 0.01;
          }
          st.lastEnd.copy(_p0);
          writeRibbon(i, _p0, _p1, sag, _bow.x * 0.105 * insideK + swayX, _bow.z * 0.06 * insideK + swayZ);
          writeHook(i, st.hookZ);
        } else {
          // Man has gone out: snap hook slides to the cable end by the door.
          st.goneTime += dt;
          const targetZ = clamp(door.z1 - 0.09 - (st.goneRank % 10) * 0.026 - Math.floor(st.goneRank / 10) * 0.014,
            door.z0 + 0.25, door.z1 - 0.06);
          st.hookZ += (targetZ - st.hookZ) * Math.min(1, dt * 8);
          _p1.set(0, HOOK_EYE_Y, st.hookZ);

          const tautEndZ = clamp(st.hookZ + 0.06, door.z0 + 0.25, door.z1 - 0.06);
          if (st.goneTime < 0.3) {
            // 0.3 s snap taut toward the door.
            const k = smooth(st.goneTime / 0.3);
            _p0.set(
              st.lastEnd.x + (doorX - 0.30 - st.lastEnd.x) * k,
              st.lastEnd.y + (1.12 - st.lastEnd.y) * k,
              st.lastEnd.z + (tautEndZ - st.lastEnd.z) * k,
            );
            writeRibbon(i, _p0, _p1, 0.015 * (1 - k), 0, 0);
          } else {
            // Loose ~1.2 m line hanging from its hook out of the door, swinging (damped sine + slipstream).
            const u = st.goneTime - 0.3;
            const hangK = smooth(u / 0.4);
            const damp = Math.exp(-u * 0.55);
            const swingY = Math.sin(u * 6.4 + st.phase) * 0.14 * damp + Math.sin(t * 3.7 + st.phase) * 0.032;
            const swingZ = Math.cos(u * 5.1 + st.phase * 1.3) * 0.08 * damp + Math.cos(t * 2.8 + st.phase) * 0.022;
            const tx = (doorX - 0.30) + ((doorX - 0.10) - (doorX - 0.30)) * hangK;
            const ty = 1.12 + (1.02 - 1.12) * hangK + swingY;
            const tz = clamp(tautEndZ + swingZ, door.z0 + 0.15, door.z1 - 0.05);
            _p0.set(tx, ty, tz);
            writeRibbon(i, _p0, _p1, 0.085 * hangK, -roll * 0.30, swingZ * 0.4);
          }
          writeHook(i, st.hookZ);
        }
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
    },
  };
}

// The stick — STAGE 2 STAND-INS (plain seated figures, no animation).
// 18 paratroopers plus a jumpmaster on the bucket-seat benches. Stage 4 turns them into
// proper paratroopers with idle motion; for now they show scale, crowding and phone cost.
// Cost: all 19 figures are ONE instanced mesh = one draw call, about 6k triangles; the bundles one more.
// Axes as in cabin.js: -Z = cockpit, -X = port (left) side where the door is.
import * as THREE from 'three';
import { createStickMoves } from './stick-moves.js';
import { buildTrooperGeometry, buildStandingTrooperGeometry } from './trooper2.js';        // NEON-011
import { buildTrooperGeometry as buildOldTrooper, buildStandingTrooperGeometry as buildOldStanding } from './trooper-figure.js';

// Seating plan on the cabin's 12 + 12 bucket seats (ctx.cabin.seats, index 0 = nearest the cockpit):
//   seats 0–1 each side: equipment bundles · seats 2–10: troopers (9 + 9 = 18)
//   port seat 11 (last before the door): the jumpmaster · starboard seat 11: empty — yours.
const SEAT_TOP = 0.02;        // the figure's origin sits this far above the seat position

// Colours (multiplied by each figure's own tint below).
const OD = 0x4a4a36, PACK = 0x6b6448, FACE = 0x7a5e4c, BOOT = 0x3a2a1e, HELMET = 0x3f4232;

// One figure, sitting, facing +X. Origin = the middle of the seat under him.
// Each part: [geometry, colour, x, y, z].
function figureParts() {
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const parts = [
    [box(0.22, 0.58, 0.36), OD, 0, 0.31, 0],             // torso
    [box(0.15, 0.42, 0.32), PACK, -0.18, 0.36, 0],       // main parachute on his back
    [box(0.10, 0.18, 0.28), PACK, 0.16, 0.30, 0],        // reserve parachute on his chest
    [new THREE.SphereGeometry(0.095, 8, 6), FACE, 0.02, 0.74, 0],      // head
    [new THREE.SphereGeometry(0.125, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), HELMET, 0.01, 0.76, 0], // helmet
  ];
  for (const s of [-1, 1]) {
    parts.push(
      [box(0.42, 0.14, 0.14), OD, 0.21, 0.07, s * 0.10],   // thigh
      [box(0.13, 0.46, 0.13), OD, 0.40, -0.21, s * 0.10],  // shin
      [box(0.24, 0.08, 0.12), BOOT, 0.45, -0.44, s * 0.10], // boot (sole on the floor)
      [box(0.10, 0.30, 0.10), OD, 0.02, 0.43, s * 0.22],   // upper arm
      [box(0.30, 0.08, 0.09), OD, 0.16, 0.15, s * 0.17],   // forearm resting on the thigh
    );
  }
  return parts;
}

// The same man standing (stand-in): origin on the floor between his boots, facing +X.
function standingParts() {
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const parts = [
    [box(0.22, 0.56, 0.36), OD, 0.02, 1.20, 0],             // torso, leaning forward a little
    [box(0.15, 0.46, 0.32), PACK, -0.17, 1.22, 0],          // main parachute
    [box(0.10, 0.18, 0.28), PACK, 0.17, 1.04, 0],           // reserve
    [new THREE.SphereGeometry(0.095, 8, 6), FACE, 0.05, 1.53, 0],
    [new THREE.SphereGeometry(0.125, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), HELMET, 0.04, 1.55, 0],
  ];
  for (const s of [-1, 1]) {
    parts.push(
      [box(0.15, 0.46, 0.15), OD, 0.02, 0.73, s * 0.10],    // thigh
      [box(0.13, 0.42, 0.13), OD, 0.01, 0.29, s * 0.10],    // shin
      [box(0.24, 0.08, 0.12), BOOT, 0.05, 0.04, s * 0.10],  // boot
      [box(0.10, 0.30, 0.10), OD, 0.03, 1.25, s * 0.22],    // upper arm
      [box(0.10, 0.28, 0.09), OD, 0.07, 0.98, s * 0.21],    // forearm
    );
  }
  return parts;
}

// Join the parts into one geometry with a colour per vertex (so one draw call per figure type).
function buildFigure(partsList = figureParts()) {
  const pos = [], nor = [], col = [];
  const c = new THREE.Color();
  for (const [geo, colour, x, y, z] of partsList) {
    geo.translate(x, y, z);
    const g = geo.toNonIndexed();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    c.set(colour).convertSRGBToLinear();
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    geo.dispose(); g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// Small repeatable random numbers, so the figures look the same on every visit.
function seeded(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

// Canvas equipment bundles strapped on the front seats (one instanced mesh).
function bundles(ctx, rand) {
  const list = ctx.cabin.seats.filter((st) => st.index < 2);
  const geo = new THREE.BoxGeometry(0.34, 0.42, 0.40);
  geo.translate(0, 0.21, 0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x55543c, roughness: 0.95 }), list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach((st, i) => {
    e.set(0, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.08);
    q.setFromEuler(e);
    sc.set(0.9 + rand() * 0.2, 0.8 + rand() * 0.4, 0.9 + rand() * 0.15);
    mesh.setMatrixAt(i, m.compose(p.set(st.x * 0.98, st.y + 0.02, st.z), q, sc));
  });
  mesh.name = 'bundles';
  return mesh;
}

export function create(ctx) {
  const rand = seeded(1944);
  const seats = [];
  for (const st of ctx.cabin.seats) {
    if (st.index >= 2 && st.index <= 10) seats.push({ side: st.side, z: st.z, x: st.x, y: st.y, role: 'trooper' });
    if (st.index === 11 && st.side < 0) seats.push({ side: st.side, z: st.z, x: st.x, y: st.y, role: 'jumpmaster' });
  }

  const RIM_LOOKS = { a: new THREE.Color(0xe8b272), b: new THREE.Color(0xe83820), c: new THREE.Color(0x8ab4ea) };
  const rimUniforms = {
    uRimColor: { value: (RIM_LOOKS[ctx.lighting?.look] || RIM_LOOKS.a).clone() },
    uRimStrength: { value: 0.19 },
  };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rimUniforms.uRimColor;
    shader.uniforms.uRimStrength = rimUniforms.uRimStrength;
    shader.vertexShader = 'attribute vec2 aPart;\nattribute float aVariant;\nvarying float vRimWeight;\nvarying float vObjNy;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float w7Bit = exp2(floor(aVariant + 0.5));
        float w7Mask = aPart.x < 0.5 ? 7.0 : aPart.x;
        float w7Keep = step(0.5, mod(floor(w7Mask / w7Bit + 0.001), 2.0));
        transformed *= w7Keep;
        vRimWeight = aPart.y;
        vObjNy = normal.y;`);
    shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRimStrength;\nvarying float vRimWeight;\nvarying float vObjNy;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float w7NdV = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        float w7Fres = pow(1.0 - w7NdV, 3.5);
        float w7Up = 0.52 + 0.48 * smoothstep(-0.35, 0.45, vObjNy);
        float w7W = vRimWeight > 0.005 ? max(0.0, vRimWeight - 0.02) : smoothstep(0.03, 0.16, dot(vColor.rgb, vec3(0.299, 0.587, 0.114))) * 0.50;
        outgoingLight += uRimColor * (w7Fres * w7Up * w7W * uRimStrength);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'w7-trooper-v2';

  const params = new URLSearchParams(location.search);
  const boxMen = params.has('boxmen');   // the old stand-ins, for comparison
  const oldMen = params.has('oldmen');   // NEON-003 figure, for comparison
  const story = params.has('story');
  const seatedGeo = boxMen ? buildFigure() : oldMen ? buildOldTrooper() : buildTrooperGeometry();
  const standingGeo = boxMen ? buildFigure(standingParts()) : oldMen ? buildOldStanding() : buildStandingTrooperGeometry();

  // Spread 3 variants (0=Griswold, 1=leg bag, 2=plain M1C + thigh gas-mask) so neighbours & across-aisle differ.
  const variants = new Float32Array(seats.length);
  let pCount = 0, sCount = 0;
  seats.forEach((seat, i) => {
    variants[i] = seat.side < 0 ? (pCount++ % 3) : ((sCount++ + 1) % 3);
  });
  seatedGeo.setAttribute('aVariant', new THREE.InstancedBufferAttribute(variants, 1));
  standingGeo.setAttribute('aVariant', new THREE.InstancedBufferAttribute(variants.slice(), 1));

  const mesh = new THREE.InstancedMesh(seatedGeo, material, seats.length);
  mesh.name = 'stick';

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1), tint = new THREE.Color();
  seats.forEach((seat, i) => {
    // Port men face +X (towards the aisle), starboard men face -X. A little slouch and turn each.
    const facing = seat.side < 0 ? 0 : Math.PI;
    // Euler order XYZ: the Z lean (back against the wall) and X tilt act in the figure's own frame.
    e.set((rand() - 0.5) * 0.08, facing + (rand() - 0.5) * 0.25, 0.03 + rand() * 0.06);
    q.setFromEuler(e);
    p.set(seat.x, seat.y + SEAT_TOP, seat.z);
    const size = 0.95 + rand() * 0.1;          // men aren't all the same size
    s.set(size, size, size);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    // Slight shade differences; the jumpmaster a touch lighter so you can pick him out for now.
    const k = seat.role === 'jumpmaster' ? 1.35 : 0.9 + rand() * 0.2;
    mesh.setColorAt(i, tint.setRGB(k, k, k * 0.97));
    seat.position = p.clone();
    seat.quaternion = q.clone();
    seat.size = size;
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();

  mesh.frustumCulled = false;                 // the men move around later; don't let them pop out
  const standing = new THREE.InstancedMesh(standingGeo, material, seats.length);
  standing.name = 'stickStanding';
  standing.frustumCulled = false;
  standing.instanceColor = mesh.instanceColor.clone();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < seats.length; i++) standing.setMatrixAt(i, hidden);

  ctx.plane.add(mesh, standing, bundles(ctx, rand));
  const moves = createStickMoves(ctx, { seated: mesh, standing, seats });
  // Shared with other modules (read-only contract — see AGENTS.md).
  ctx.stick = { mesh, standing, seats, material, ...moves.api };

  if (params.has('glbman')) {
    const idx = seats.findIndex((st) => st.side > 0);
    if (idx >= 0) {
      import('./trooper-glb.js').then(({ loadGlbMan }) => loadGlbMan(ctx, seats[idx], () => {
        mesh.setMatrixAt(idx, hidden);
        mesh.instanceMatrix.needsUpdate = true;
      }));
    }
  }
  if (params.has('newman')) {
    const idx = seats.findIndex((st) => st.side < 0 && Math.abs(st.z + 1.30) < 0.25);
    if (idx >= 0) {
      import('./trooper-glb.js').then(({ loadNewMan }) => loadNewMan(ctx, seats[idx], rimUniforms, () => {
        mesh.setMatrixAt(idx, hidden);
        mesh.instanceMatrix.needsUpdate = true;
      }));
    }
  }

  return {
    update(dt, t) {
      moves.update(dt, t);
      const target = RIM_LOOKS[ctx.lighting?.look] || RIM_LOOKS.a;
      if (!ctx.started || dt <= 0) rimUniforms.uRimColor.value.copy(target);
      else rimUniforms.uRimColor.value.lerp(target, 1 - Math.exp(-dt * (story ? 0.45 : 4.0)));
    },
  };
}

// The whole stick breathes (?crew): 19 skinned men in ctx.stick.seats with cast faces,
// seeded idle loops, near/far LOD (6 nearest = man_near), and crew-layer.js code motion.
import * as THREE from 'three';
import { meshyVariant } from './meshy-man.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import {
  makeTrooperSkinMaterial,
  updateRimColor,
  loadRigAsset,
  loadClipsAsset,
} from './anim-lab.js';
import { createMenReadout, showTestRigBadge } from './anim-lab-ui.js';
import { createCrewLayer } from './crew-layer.js';
import { createSchedule } from './crew-schedule.js';
import { createCrewStick } from './crew-stick.js';

const NEAR_COUNT = 6;
const LOD_INTERVAL = 0.5;
const SHADOW_LAYER = 1;

// Cast table (PLAN.md "Cast"): C2b edits only this table to plug in new idle clips.
export const CAST = [
  { seat: 'Port 1', face: 'streak', idle: 'idle_nervous', oneOffs: ['once_glance_door', 'once_check_buckle'] },
  { seat: 'Port 2', face: 'clean', idle: 'idle_pray_rosary', oneOffs: ['once_cross_self'] },
  { seat: 'Port 3', face: 'full', idle: 'idle_eat', oneOffs: ['once_lean_word_r'] },
  { seat: 'Port 4', face: 'full', idle: 'idle_stoic', oneOffs: ['once_nod_reply_l', 'once_helmet_adjust'] },
  { seat: 'Port 5', face: 'streak', idle: 'idle_sleep', oneOffs: ['once_wake_jolt'] },
  { seat: 'Port 6', face: 'clean', idle: 'idle_fidget', oneOffs: ['once_wipe_face', 'once_tug_strap'] },
  { seat: 'Port 7', face: 'full', idle: 'idle_window', oneOffs: ['once_look_boots'] },
  { seat: 'Port 8', face: 'streak', idle: 'idle_nervous', oneOffs: ['once_wipe_mouth'] },
  { seat: 'Port 9', face: 'full', idle: 'idle_stoic', oneOffs: ['once_check_buckle', 'once_look_lights_r'] },
  { seat: 'Jumpmaster', face: 'streak', idle: 'idle_jumpmaster', oneOffs: ['once_check_watch'] },
  { seat: 'Starboard 1', face: 'full', idle: 'idle_fidget', oneOffs: ['once_pat_pockets', 'once_glance_you'] },
  { seat: 'Starboard 2', face: 'clean', idle: 'idle_stoic', oneOffs: ['once_lean_word_l'] },
  { seat: 'Starboard 3', face: 'streak', idle: 'idle_nervous', oneOffs: ['once_nod_reply_r'] },
  { seat: 'Starboard 4', face: 'full', idle: 'idle_pray', oneOffs: [] },
  { seat: 'Starboard 5', face: 'clean', idle: 'idle_sleep_back', oneOffs: ['once_wake_jolt'] },
  { seat: 'Starboard 6', face: 'streak', idle: 'idle_eat', oneOffs: [] },
  { seat: 'Starboard 7', face: 'full', idle: 'idle_fidget', oneOffs: ['once_wipe_face', 'once_helmet_adjust'] },
  { seat: 'Starboard 8', face: 'clean', idle: 'idle_window', oneOffs: [] },
  { seat: 'Starboard 9', face: 'full', idle: 'idle_nervous', oneOffs: ['once_look_lights_l'] },
];

function seeded(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

function enableShadowLayer(scene) {
  scene.traverse((obj) => {
    if (obj.isLight && obj.shadow?.camera) obj.shadow.camera.layers.enable(SHADOW_LAYER);
  });
}

function seatLabelMap(seats) {
  const port = [];
  const stbd = [];
  let jm = -1;
  for (let i = 0; i < seats.length; i++) {
    const s = seats[i];
    if (s.role === 'jumpmaster') jm = i;
    else if (s.side < 0) port.push(i);
    else stbd.push(i);
  }
  port.sort((a, b) => seats[a].z - seats[b].z);
  stbd.sort((a, b) => seats[a].z - seats[b].z);
  const byLabel = new Map();
  port.forEach((idx, k) => byLabel.set(`Port ${k + 1}`, idx));
  stbd.forEach((idx, k) => byLabel.set(`Starboard ${k + 1}`, idx));
  if (jm >= 0) byLabel.set('Jumpmaster', jm);
  return byLabel;
}

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  if (!params.has('crew')) return { update() {} };

  const seats = ctx.stick?.seats || [];
  const story = params.has('story');
  // Meshy men: default all since session 29 (&oldmen = code-built men, ?meshy=<seat> = only that seat). His CAST face
  // becomes his painted variant. With all, bodies rotate private/sergeant/lieutenant down each bench; Jumpmaster = lt.
  const meshy = params.has('oldmen') ? null : (params.get('meshy') ?? 'all');   // ship default: Meshy men everywhere
  const BODY = (c, i) => (c.seat === 'Jumpmaster' ? 3 : 1 + (i % 3));   // facing pairs never share a body
  const RUN = CAST.map((c, i) => (meshy !== null && (meshy === 'all' || c.seat === (meshy || 'Starboard 2'))
    ? { ...c, face: 'meshy' + (meshy === 'all' ? BODY(c, i) : 1), paint: c.face } : c));
  if (ctx.stick?.mesh) ctx.stick.mesh.visible = false;

  const { material, rimUniforms } = makeTrooperSkinMaterial(ctx);
  const readout = createMenReadout();
  const group = new THREE.Group();
  group.name = 'crewGroup';
  ctx.plane.add(group);

  const layer = createCrewLayer(ctx);
  let schedule = null, crewStick = null;
  const men = [];
  const order = [];
  const tmpMat = new THREE.Matrix4();
  let ready = false;
  let lodTimer = LOD_INTERVAL;
  let parity = false;
  let jsSum = 0, jsFrames = 0, jsTime = 0;

  ctx.crew = Object.freeze({ men });

  function applyLod(man, isNear) {
    man.isNear = isNear;
    if (man.nearMesh && man.farMesh) {
      man.nearMesh.visible = isNear;
      man.farMesh.visible = true;
      man.farMesh.layers.set(isNear ? SHADOW_LAYER : 0);
    }
  }

  function updateLod() {
    const camPos = ctx.camera.position;
    let visibleCount = 0;
    for (let i = 0; i < men.length; i++) {
      const m = men[i];
      m.distSq = m.holder.visible ? m.holder.position.distanceToSquared(camPos) : Infinity;
      order[i] = i;
      if (m.holder.visible) visibleCount++;
    }
    order.sort((a, b) => men[a].distSq - men[b].distSq);
    const nearLimit = Math.min(NEAR_COUNT, visibleCount);
    for (let rank = 0; rank < order.length; rank++) {
      applyLod(men[order[rank]], rank < nearLimit);
    }
  }

  function pickIdleClip(entries, idleName, rand) {
    const exact = entries.find((e) => e.name === idleName);
    if (exact) return exact.clip;
    // Seated idles only: idle_hooked (and any later idle_stand*) are standing clips (Claude, 044b merge).
    const idles = entries.filter((e) => e.name.startsWith('idle_') && !/^idle_(hooked|stand)/.test(e.name));
    if (idles.length) return idles[Math.floor(rand() * idles.length)].clip;
    return entries[0].clip;
  }

  (async () => {
    const faces = [...new Set(RUN.map((c) => c.face))];
    const rigList = await Promise.all(faces.map((f) => loadRigAsset(f, material)));
    const rigs = new Map(faces.map((f, i) => [f, rigList[i]]));
    if (rigList.some((r) => r.isTestRig)) showTestRigBadge();

    const entries = await loadClipsAsset(rigList[0].scene);
    const rand = seeded(1944);
    if (rigList.some((r) => r.nearMesh && r.farMesh)) enableShadowLayer(ctx.scene);

    const byLabel = seatLabelMap(seats);
    for (const cast of RUN) {
      const seatIndex = byLabel.get(cast.seat);
      if (seatIndex === undefined) continue;
      const seat = seats[seatIndex];
      const rig = rigs.get(cast.face);
      const cloned = cloneSkinned(rig.scene);
      cloned.rotation.y = Math.PI / 2;
      if (rig.isTestRig) cloned.position.y = -0.48;

      let nearMesh = null, farMesh = null;
      const skinned = [];
      cloned.traverse((obj) => {
        if (!obj.isSkinnedMesh) return;
        if (rig.isTestRig && (obj.name === 'Eyes' || obj.name === 'Eyebrows')) {
          obj.visible = false;
          return;
        }
        obj.material = obj.userData.w7Keep ? meshyVariant(rig.baseMaterial, cast.seat, cast.paint) : material;
        obj.frustumCulled = false;
        obj.receiveShadow = true;
        skinned.push(obj);
        if (obj.name === 'man_near') nearMesh = obj;
        else if (obj.name === 'man_far') farMesh = obj;
      });
      if (!nearMesh) nearMesh = skinned[0] || null;

      if (nearMesh && farMesh) {
        nearMesh.castShadow = false;
        nearMesh.layers.set(0);
        farMesh.castShadow = true;
        farMesh.layers.set(0);
      } else if (nearMesh) {
        nearMesh.castShadow = true;
        nearMesh.layers.set(0);
      }

      const holder = new THREE.Group();
      holder.name = `crew_${cast.seat.replace(/\s+/g, '_')}`;
      holder.position.copy(seat.position);
      holder.quaternion.copy(seat.quaternion);
      holder.scale.setScalar(seat.size || 1);
      holder.add(cloned);
      group.add(holder);

      const clip = pickIdleClip(entries, cast.idle, rand);
      const mixer = new THREE.AnimationMixer(cloned);
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.timeScale = 0.72 + rand() * 0.16;
      action.play();
      action.time = rand() * clip.duration;
      mixer.update(0);

      const man = {
        seat: cast.seat,
        seatIndex,
        face: cast.face,
        idle: cast.idle,
        oneOffs: cast.oneOffs || [],
        side: seat.side,
        holder,
        root: cloned,
        nearMesh,
        farMesh,
        mixer,
        action,
        idleTimeScale: action.timeScale,
        isNear: false,
        farDt: 0,
        distSq: 0,
      };
      layer.initMan(man, rand);
      layer.applyMan(man);
      man.root.updateMatrixWorld(true);
      men.push(man);
      order.push(men.length - 1);
    }

    schedule = createSchedule(ctx, men, entries, rand);
    crewStick = createCrewStick(ctx, men, entries);
    updateLod();
    ready = true;
    const nearN = Math.min(NEAR_COUNT, men.length);
    readout.set(`crew ${men.length} · near ${nearN} · js 0.00 ms · oneoffs ${schedule.activeCount}/${schedule.foundCount}`);
  })();

  return {
    update(dt) {
      if (ctx.stick?.mesh && ctx.stick.mesh.visible) ctx.stick.mesh.visible = false;
      updateRimColor(rimUniforms, ctx, dt, story);
      if (!ready || !men.length) return;

      lodTimer += dt;
      if (lodTimer >= LOD_INTERVAL) {
        lodTimer = 0;
        updateLod();
      }

      const t0 = performance.now();
      schedule.update(dt);
      layer.stepTimers(men, dt);
      parity = !parity;
      for (let i = 0; i < men.length; i++) {
        const m = men[i];
        if (!m.holder.visible) continue;
        if (m.isNear) {
          m.mixer.update(dt);
          layer.applyMan(m);
          m.root.updateMatrixWorld(true);
        } else {
          m.farDt += dt;
          if (parity) {
            m.mixer.update(m.farDt);
            m.farDt = 0;
            layer.applyMan(m);
            m.root.updateMatrixWorld(true);
          }
        }
      }
      crewStick?.update(dt);
      jsSum += performance.now() - t0;
      jsFrames++;
      jsTime += dt;
      if (jsTime >= 1.0) {
        const avg = jsSum / Math.max(1, jsFrames);
        const nearN = Math.min(NEAR_COUNT, men.filter((m) => m.holder.visible).length);
        readout.set(`crew ${men.length} · near ${nearN} · js ${avg.toFixed(2)} ms · oneoffs ${schedule.activeCount}/${schedule.foundCount}`);
        jsSum = 0; jsFrames = 0; jsTime = 0;
      }
    },
  };
}

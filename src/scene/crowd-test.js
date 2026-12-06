// Crowd stress test (&crowd=19): replaces the 19 stand-in men with 19 skinned animated men
// in ctx.stick.seats (works with ?animlab and ?story). 6 nearest use man_near (far casts shadows
// via layer 1 on shadow cameras); remaining 13 use man_far and update their mixer every 2nd frame.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import {
  makeTrooperSkinMaterial,
  updateRimColor,
  loadRigAsset,
  loadClipsAsset,
} from './anim-lab.js';
import { createMenReadout, showTestRigBadge } from './anim-lab-ui.js';

const NEAR_COUNT = 6;
const LOD_INTERVAL = 0.5;
const SHADOW_LAYER = 1;

function seeded(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

function enableShadowLayer(scene) {
  scene.traverse((obj) => {
    if (obj.isLight && obj.shadow?.camera) obj.shadow.camera.layers.enable(SHADOW_LAYER);
  });
}

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  if (!params.has('crowd')) return { update() {} };

  const seats = ctx.stick?.seats || [];
  const rawN = parseInt(params.get('crowd'), 10);
  const targetCount = Math.min(seats.length, Math.max(1, Number.isFinite(rawN) ? rawN : 19));
  const face = params.get('face') || 'streak';
  const story = params.has('story');

  // Hide old stand-in men (the one allowed write to ctx.stick).
  function hideOldStick() {
    if (ctx.stick?.mesh && ctx.stick.mesh.visible) ctx.stick.mesh.visible = false;
    if (ctx.stick?.standing && ctx.stick.standing.visible) ctx.stick.standing.visible = false;
  }
  hideOldStick();

  const { material, rimUniforms } = makeTrooperSkinMaterial(ctx);
  const readout = createMenReadout();
  const group = new THREE.Group();
  group.name = 'crowdTestGroup';
  ctx.plane.add(group);

  const men = [];
  const order = [];
  let ready = false;
  let lodTimer = LOD_INTERVAL;
  let parity = false;
  let jsSum = 0, jsFrames = 0, jsTime = 0;

  function applyLod(man, isNear) {
    man.isNear = isNear;
    if (man.nearMesh && man.farMesh) {
      man.nearMesh.visible = isNear;
      man.farMesh.visible = true;
      // Near men render man_near on layer 0 (no shadow) and cast shadow from man_far on layer 1.
      // Far men render and cast shadow from man_far on layer 0.
      man.farMesh.layers.set(isNear ? SHADOW_LAYER : 0);
    }
  }

  function updateLod() {
    const camPos = ctx.camera.position;
    for (let i = 0; i < men.length; i++) {
      men[i].distSq = men[i].holder.position.distanceToSquared(camPos);
      order[i] = i;
    }
    order.sort((a, b) => men[a].distSq - men[b].distSq);
    const nearLimit = Math.min(NEAR_COUNT, men.length);
    for (let rank = 0; rank < order.length; rank++) {
      applyLod(men[order[rank]], rank < nearLimit);
    }
  }

  (async () => {
    const rig = await loadRigAsset(face, material);
    if (rig.isTestRig) showTestRigBadge();
    const entries = await loadClipsAsset(rig.scene);
    const loopEntry = entries.find((e) => e.loop) || entries[0];
    const clip = loopEntry.clip;
    const rand = seeded(1944);

    if (rig.nearMesh && rig.farMesh) enableShadowLayer(ctx.scene);

    for (let i = 0; i < targetCount; i++) {
      const seat = seats[i];
      const cloned = cloneSkinned(rig.scene);
      cloned.rotation.y = Math.PI / 2; // align glTF +Z with stick.js local +X
      if (rig.isTestRig) cloned.position.y = -0.48;

      let nearMesh = null, farMesh = null;
      const skinned = [];
      cloned.traverse((obj) => {
        if (!obj.isSkinnedMesh) return;
        if (rig.isTestRig && (obj.name === 'Eyes' || obj.name === 'Eyebrows')) {
          obj.visible = false;
          return;
        }
        obj.material = material;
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
      holder.name = `crowdMan_${i}`;
      holder.position.copy(seat.position);
      holder.quaternion.copy(seat.quaternion);
      holder.scale.setScalar(seat.size || 1);
      holder.add(cloned);
      group.add(holder);

      const mixer = new THREE.AnimationMixer(cloned);
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.timeScale = 0.9 + rand() * 0.2;
      action.play();
      action.time = rand() * clip.duration;
      mixer.update(0);

      men.push({ holder, root: cloned, nearMesh, farMesh, mixer, isNear: false, farDt: 0, distSq: 0 });
      order.push(i);
    }

    updateLod();
    ready = true;
    const nearN = Math.min(NEAR_COUNT, men.length);
    const totalDraws = men.length * 2;
    readout.set(`men ${men.length} (near ${nearN}) · draws ${totalDraws} (${men.length}+${men.length}sh) · js 0.00 ms`);
  })();

  return {
    update(dt) {
      hideOldStick();
      updateRimColor(rimUniforms, ctx, dt, story);
      if (!ready || !men.length) return;

      lodTimer += dt;
      if (lodTimer >= LOD_INTERVAL) {
        lodTimer = 0;
        updateLod();
      }

      const t0 = performance.now();
      parity = !parity;
      for (let i = 0; i < men.length; i++) {
        const m = men[i];
        if (m.isNear) {
          m.mixer.update(dt);
          m.root.updateMatrixWorld(true);
        } else {
          m.farDt += dt;
          if (parity) {
            m.mixer.update(m.farDt);
            m.farDt = 0;
            m.root.updateMatrixWorld(true);
          }
        }
      }
      jsSum += performance.now() - t0;
      jsFrames++;
      jsTime += dt;
      if (jsTime >= 1.0) {
        const avg = jsSum / Math.max(1, jsFrames);
        const nearN = Math.min(NEAR_COUNT, men.length);
        const totalDraws = men.length * 2;
        readout.set(`men ${men.length} (near ${nearN}) · draws ${totalDraws} (${men.length}+${men.length}sh) · js ${avg.toFixed(2)} ms`);
        jsSum = 0; jsFrames = 0; jsTime = 0;
      }
    },
  };
}

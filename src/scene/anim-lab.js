// Clip lab (?animlab) + shared skinned-rig loader/material/clip helpers for crowd-test.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { createLabUI, createMenReadout } from './anim-lab-ui.js';

const DRACO_CDN = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/';
const FALLBACK_RIG = 'tools/blender/sources/quaternius/Superhero_Male_FullBody.gltf';
const CLIPS_JSON = 'assets/men/anims/clips.json';
const VALID_FACES = new Set(['clean', 'full', 'streak']);
const XFADE = 0.35;

const MAT_TONE = [[.46,.5,.52],[.58,.62,.66],[.76,.82,.84],[1.35,1.48,1.48],[.5,.58,.58],[.58,.64,.7],[.16,.2,.22],[2.2,2.3,2.3],[.55,.62,.68],[.38,.38,.38]];
const MAT_RIM = [.3,.68,.48,.96,.74,.14,.01,1.2,.25,.48];
const RIM_LOOKS = { a: new THREE.Color(0xe8b272), b: new THREE.Color(0xe83820), c: new THREE.Color(0x8ab4ea) };

function makeLoader() {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_CDN);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  return { loader, dispose: () => draco.dispose() };
}

export function makeTrooperSkinMaterial(ctx) {
  const rimUniforms = {
    uRimColor: { value: (RIM_LOOKS[ctx.lighting?.look] || RIM_LOOKS.a).clone() },
    uRimStrength: { value: 0.19 },
  };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rimUniforms.uRimColor;
    shader.uniforms.uRimStrength = rimUniforms.uRimStrength;
    shader.vertexShader = 'attribute float aRimWeight;\nvarying float vRimWeight;\nvarying float vObjNy;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRimWeight = aRimWeight;\n  vObjNy = objectNormal.y;');
    shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRimStrength;\nvarying float vRimWeight;\nvarying float vObjNy;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float w7NdV = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        float w7Fres = pow(1.0 - w7NdV, 3.5);
        float w7Up = 0.52 + 0.48 * smoothstep(-0.35, 0.45, vObjNy);
        outgoingLight += uRimColor * (w7Fres * w7Up * max(0.0, vRimWeight - 0.02) * uRimStrength);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'w7-trooper-skin-v1';
  return { material, rimUniforms };
}

export function updateRimColor(rimUniforms, ctx, dt, story = false) {
  const target = RIM_LOOKS[ctx.lighting?.look] || RIM_LOOKS.a;
  if (!ctx.started || dt <= 0) rimUniforms.uRimColor.value.copy(target);
  else rimUniforms.uRimColor.value.lerp(target, 1 - Math.exp(-dt * (story ? 0.45 : 4.0)));
}

function applyPalette(geo, isTestRig) {
  const n = geo.attributes.position.count, col = new Float32Array(n * 3), rim = new Float32Array(n);
  if (isTestRig) {
    const pos = geo.attributes.position;
    const cs = [0x7d7457, 0x4a2f1d, 0xb98a6e].map((h) => new THREE.Color(h).convertSRGBToLinear());
    for (let i = 0; i < n; i++) {
      const y = pos.getY(i), x = Math.abs(pos.getX(i));
      const idx = y > 1.53 || (y > 1.32 && x > 0.72) ? 6 : y < 0.24 ? 5 : 0;
      const b = cs[idx === 6 ? 2 : idx === 5 ? 1 : 0], t = MAT_TONE[idx];
      col[i * 3] = b.r * t[0]; col[i * 3 + 1] = b.g * t[1]; col[i * 3 + 2] = b.b * t[2]; rim[i] = MAT_RIM[idx];
    }
  } else {
    const vc = geo.attributes.color, uv = geo.attributes.uv1 || geo.attributes.uv2;
    for (let i = 0; i < n; i++) {
      const idx = uv ? Math.max(0, Math.min(9, Math.floor(uv.getX(i) * 16))) : 0, t = MAT_TONE[idx];
      col[i * 3] = (vc ? vc.getX(i) : .45) * t[0];
      col[i * 3 + 1] = (vc ? vc.getY(i) : .45) * t[1];
      col[i * 3 + 2] = (vc ? vc.getZ(i) : .35) * t[2];
      rim[i] = MAT_RIM[idx];
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aRimWeight', new THREE.BufferAttribute(rim, 1));
}

export async function loadRigAsset(faceParam, material) {
  const face = VALID_FACES.has(faceParam) ? faceParam : 'streak';
  const { loader, dispose } = makeLoader();
  let gltf = null, isTestRig = false;
  try {
    gltf = await loader.loadAsync(`assets/men/rig/trooper_${face}.glb`);
  } catch {
    isTestRig = true;
    gltf = await loader.loadAsync(FALLBACK_RIG);
  } finally {
    dispose();
  }
  let nearMesh = null, farMesh = null;
  const skinned = [];
  gltf.scene.traverse((obj) => {
    if (!obj.isSkinnedMesh) return;
    if (isTestRig && (obj.name === 'Eyes' || obj.name === 'Eyebrows')) { obj.visible = false; return; }
    applyPalette(obj.geometry, isTestRig);
    obj.material = material;
    obj.frustumCulled = false;
    obj.castShadow = true;
    obj.receiveShadow = true;
    skinned.push(obj);
    if (obj.name === 'man_near') nearMesh = obj;
    else if (obj.name === 'man_far') farMesh = obj;
  });
  return { scene: gltf.scene, isTestRig, nearMesh: nearMesh || skinned[0] || null, farMesh };
}

// Built-in 4 s seated head-turn test clip when assets/men/anims/clips.json is absent.
export function buildTestClip(root) {
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const rad = Math.PI / 180;
  const pose = [
    ['pelvis',-4,0,0],['spine_01',6,0,0],['spine_02',6,0,0],['spine_03',4,0,0],['neck_01',6,0,0],
    ['thigh_l',-86,0,-9],['calf_l',91,0,2],['foot_l',-5,0,0],['thigh_r',-86,0,9],['calf_r',91,0,-2],['foot_r',-5,0,0],
    ['clavicle_l',0,0,-8],['upperarm_l',20,14,-78,'ZYX'],['lowerarm_l',58,0,-18],['hand_l',-12,0,8],
    ['clavicle_r',0,0,8],['upperarm_r',20,-14,78,'ZYX'],['lowerarm_r',58,0,18],['hand_r',-12,0,-8],
  ];
  const tracks = [], dq = new THREE.Quaternion(), eu = new THREE.Euler();
  for (const [name, rx, ry, rz, order = 'XYZ'] of pose) {
    const b = bones[name];
    if (!b) continue;
    dq.setFromEuler(eu.set(rx * rad, ry * rad, rz * rad, order));
    const q = b.quaternion.clone().multiply(dq);
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, [0, 4], [q.x, q.y, q.z, q.w, q.x, q.y, q.z, q.w]));
  }
  if (bones.pelvis) {
    const p = bones.pelvis.position, z = p.z - 0.415;
    tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', [0, 4], [p.x, p.y, z, p.x, p.y, z]));
  }
  if (bones.Head) {
    const vals = [];
    for (const y of [0, 24, 0, -24, 0]) {
      dq.setFromEuler(eu.set(10 * rad, y * rad, 0, 'XYZ'));
      const q = bones.Head.quaternion.clone().multiply(dq);
      vals.push(q.x, q.y, q.z, q.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack('Head.quaternion', [0, 1, 2, 3, 4], vals));
  }
  const clip = new THREE.AnimationClip('idle_test_head', 4, tracks);
  return { name: 'idle_test_head', clip, loop: true, seconds: 4, from: null, endOffset: [0, 0], endYaw: 0, notes: 'Built-in test clip' };
}

export async function loadClipsAsset(root) {
  try {
    const res = await fetch(CLIPS_JSON, { cache: 'no-store' });
    if (!res.ok) throw 0;
    const manifest = await res.json();
    const list = Array.isArray(manifest) ? manifest : manifest.clips || [];
    if (!list.length) throw 0;
    const files = [...new Set(list.map((e) => e.file).filter(Boolean))];
    const clipMap = new Map();
    const { loader, dispose } = makeLoader();
    try {
      for (const file of files) {
        const gltf = await loader.loadAsync(file.startsWith('assets/') ? file : `assets/men/anims/${file}`);
        for (const c of gltf.animations || []) clipMap.set(c.name, c);
      }
    } finally { dispose(); }
    const entries = list.filter((m) => clipMap.has(m.name)).map((m) => ({
      name: m.name, clip: clipMap.get(m.name), loop: m.loop !== false,
      seconds: m.seconds || clipMap.get(m.name).duration, from: m.from || null,
      endOffset: Array.isArray(m.endOffset) ? m.endOffset : [0, 0], endYaw: Number(m.endYaw) || 0, notes: m.notes || '',
    }));
    if (entries.length) return entries;
  } catch { /* fallback below */ }
  return [buildTestClip(root)];
}

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  if (!params.has('animlab')) return { update() {} };

  const hasCrowd = params.has('crowd'), showFar = params.has('far');
  const face = params.get('face') || 'streak';
  const seqNames = (params.get('seq') || '').split(',').map((s) => s.trim()).filter(Boolean);

  const cabinSeat = ctx.cabin.seats.find((s) => s.side > 0 && s.index === 6) || { side: 1, x: 0.8, y: 0.46, z: -0.68 };
  const basePos = new THREE.Vector3(cabinSeat.x, cabinSeat.y + 0.02, cabinSeat.z);
  const baseYaw = Math.PI;

  const CAM_PRESETS = {
    side: { x: -0.18, y: 1.16, z: basePos.z + 1.15, yaw: Math.atan2(-(basePos.x + 0.18), 1.15), pitch: -0.10 },
    front: { x: -0.30, y: 1.16, z: basePos.z, yaw: -Math.PI / 2, pitch: -0.14 },
  };
  let yawOffset = 0, pitchOffset = 0, lastCtrlYaw = Math.PI, lastCtrlPitch = 0;

  function applyCamPreset(name) {
    const p = CAM_PRESETS[name];
    if (!p) return;
    ctx.camera.position.set(p.x, p.y, p.z);
    yawOffset = p.yaw - lastCtrlYaw;
    pitchOffset = p.pitch - lastCtrlPitch;
  }
  const initCam = params.get('cam');
  if (initCam && CAM_PRESETS[initCam]) applyCamPreset(initCam);

  if (hasCrowd) {
    return {
      update() {
        lastCtrlYaw = ctx.camera.rotation.y; lastCtrlPitch = ctx.camera.rotation.x;
        if (yawOffset || pitchOffset) {
          ctx.camera.rotation.y += yawOffset;
          ctx.camera.rotation.x = Math.max(-1.3, Math.min(1.3, ctx.camera.rotation.x + pitchOffset));
        }
      },
    };
  }

  if (ctx.stick?.mesh && ctx.stick?.seats) {
    const idx = ctx.stick.seats.findIndex((s) => s.side > 0 && Math.abs(s.z - cabinSeat.z) < 0.1);
    if (idx >= 0) {
      ctx.stick.mesh.setMatrixAt(idx, new THREE.Matrix4().makeScale(0, 0, 0));
      ctx.stick.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const { material, rimUniforms } = makeTrooperSkinMaterial(ctx);
  const readout = createMenReadout();
  const holder = new THREE.Group();
  holder.name = 'animLabHolder';
  holder.position.copy(basePos);
  holder.rotation.y = baseYaw;
  ctx.plane.add(holder);

  let mixer = null, rigRoot = null, entries = [], activeIdx = 0, activeAction = null;
  let playing = true, looping = true, speed = 1, seqList = [], seqPos = 0, ready = false;
  let jsSum = 0, jsFrames = 0, jsTime = 0;
  const tmpVec = new THREE.Vector3(), upAxis = new THREE.Vector3(0, 1, 0);

  const resetHolder = () => { holder.position.copy(basePos); holder.rotation.set(0, baseYaw, 0); };
  const hasRoot = (e) => Boolean(e.endOffset?.[0] || e.endOffset?.[1] || e.endYaw);

  function applyRootMotion(entry) {
    const [ox, oz] = entry.endOffset || [0, 0];
    if (ox || oz) {
      tmpVec.set(ox, 0, oz).applyAxisAngle(upAxis, holder.rotation.y);
      holder.position.add(tmpVec);
    }
    if (entry.endYaw) holder.rotation.y += entry.endYaw;
  }

  function playClip(idx, xfade = 0, isSeqStep = false) {
    if (!mixer || !entries.length) return;
    activeIdx = ((idx % entries.length) + entries.length) % entries.length;
    const entry = entries[activeIdx];
    const nextAction = mixer.clipAction(entry.clip);
    const shouldLoop = isSeqStep ? false : (looping && entry.loop);
    nextAction.setLoop(shouldLoop ? THREE.LoopRepeat : THREE.LoopOnce, shouldLoop ? Infinity : 1);
    nextAction.clampWhenFinished = !shouldLoop;
    nextAction.timeScale = speed;
    nextAction.reset().play();
    if (activeAction && activeAction !== nextAction) {
      if (xfade > 0) activeAction.crossFadeTo(nextAction, xfade, false);
      else activeAction.stop();
    }
    activeAction = nextAction;
    ui.setActiveClip(activeIdx);
  }

  function advanceSequence() {
    if (!seqList.length) return;
    const prev = entries[seqList[seqPos]];
    if (seqPos + 1 >= seqList.length) {
      if (!looping) return;
      resetHolder();
      seqPos = 0;
      ui.setSequenceStatus(`SEQ 1/${seqList.length}: ${entries[seqList[0]].name}`);
      playClip(seqList[0], XFADE, true);
      return;
    }
    applyRootMotion(prev);
    seqPos++;
    ui.setSequenceStatus(`SEQ ${seqPos + 1}/${seqList.length}: ${entries[seqList[seqPos]].name}`);
    playClip(seqList[seqPos], hasRoot(prev) ? 0 : XFADE, true);
  }

  const ui = createLabUI({
    onSelectClip(i) { seqList = []; ui.setSequenceStatus(''); resetHolder(); playClip(i, XFADE, false); },
    onPlayPause(p) { playing = p; },
    onLoopToggle(l) {
      looping = l;
      if (activeAction && !seqList.length) {
        const shouldLoop = looping && entries[activeIdx]?.loop !== false;
        activeAction.setLoop(shouldLoop ? THREE.LoopRepeat : THREE.LoopOnce, shouldLoop ? Infinity : 1);
        activeAction.clampWhenFinished = !shouldLoop;
        if (shouldLoop && !activeAction.isRunning()) activeAction.reset().play();
      }
    },
    onSpeedChange(s) { speed = s; if (activeAction) activeAction.timeScale = speed; },
    onNext() { if (seqList.length) advanceSequence(); else { resetHolder(); playClip(activeIdx + 1, XFADE, false); } },
    onCamPreset(name) { applyCamPreset(name); },
  });

  (async () => {
    const rig = await loadRigAsset(face, material);
    rigRoot = rig.scene;
    rigRoot.rotation.y = Math.PI / 2;
    if (rig.isTestRig) rigRoot.position.y = -0.48;
    if (rig.nearMesh && rig.farMesh) { rig.nearMesh.visible = !showFar; rig.farMesh.visible = showFar; }
    holder.add(rigRoot);
    ui.setTestRig(rig.isTestRig);

    entries = await loadClipsAsset(rigRoot);
    mixer = new THREE.AnimationMixer(rigRoot);
    ui.setClips(entries, 0);
    if (seqNames.length) seqList = seqNames.map((n) => entries.findIndex((e) => e.name === n)).filter((i) => i >= 0);
    if (seqList.length) {
      resetHolder(); seqPos = 0;
      ui.setSequenceStatus(`SEQ 1/${seqList.length}: ${entries[seqList[0]].name}`);
      playClip(seqList[0], 0, true);
    } else playClip(0, 0, false);

    ready = true;
    readout.set(`men 1 · near ${showFar ? 0 : 1} · draws 2 (1+1sh) · js 0.00 ms`);
  })();

  return {
    update(dt) {
      lastCtrlYaw = ctx.camera.rotation.y; lastCtrlPitch = ctx.camera.rotation.x;
      if (yawOffset || pitchOffset) {
        ctx.camera.rotation.y += yawOffset;
        ctx.camera.rotation.x = Math.max(-1.3, Math.min(1.3, ctx.camera.rotation.x + pitchOffset));
      }
      updateRimColor(rimUniforms, ctx, dt, false);
      if (!ready || !mixer) return;

      const t0 = performance.now();
      if (playing) {
        mixer.update(dt);
        if (seqList.length && activeAction) {
          const cur = entries[seqList[seqPos]];
          const trigger = hasRoot(cur) ? cur.clip.duration - 0.01 : Math.max(0.05, cur.clip.duration - XFADE);
          if (activeAction.time >= trigger) advanceSequence();
        }
      }
      rigRoot.updateMatrixWorld(true);
      jsSum += performance.now() - t0; jsFrames++; jsTime += dt;
      if (jsTime >= 1.0) {
        readout.set(`men 1 · near ${showFar ? 0 : 1} · draws 2 (1+1sh) · js ${(jsSum / Math.max(1, jsFrames)).toFixed(2)} ms`);
        jsSum = 0; jsFrames = 0; jsTime = 0;
      }
    },
  };
}

// src/scene/lighting.js — Neon (NEON-001), completed by Claude.
import * as THREE from 'three';
import { LOOKS, getInitialLookId, createLookSwitcher } from './looks.js';
import { createCabinLamps } from './lighting-lamps.js';
import { SL } from '../core/sldebug.js';

const DEFAULT_JUMP_LIGHT_POS = new THREE.Vector3(-1.0, 1.75, 2.3);
const DEFAULT_DOOR_POS = new THREE.Vector3(-1.15, 1.0, 2.6);
const JUMP_LIGHT_OFFSET = new THREE.Vector3(0.15, -0.02, 0.0);
// Low starboard moon (~7.5 deg): window patches + beams across onto the port men.
const MOON_REST_POS = new THREE.Vector3(6.8, 1.75, -1.8);
const MOON_REST_TARGET = new THREE.Vector3(0, 0.85, 0);
const JUMP_SPOT_TARGET = new THREE.Vector3(0.0, 0.04, -4.4);
const SEARCH_COLOR = new THREE.Color(0x9ec4ff);
const MOON_PATCH_GAIN = 1.75;
const JUMP_SPOT_GAIN = 52;
const BLEND_DURATION = 12;

const COLOR_KEYS = [
  'bg', 'fog', 'hemiSky', 'hemiGround', 'moon', 'doorFill', 'rearFill', 'red',
  'lamp', 'bulb', 'skin', 'metal', 'wood', 'glass', 'door', 'redLamp',
];
const NUM_KEYS = [
  'exposure', 'fogDensity', 'hemiInt', 'moonInt',
  'doorFillInt', 'doorFillDist', 'doorFillDecay', 'rearFillInt',
  'redInt', 'redDist', 'redDecay', 'redFlicker',
  'lampInt', 'lampDist', 'lampDecay',
];

function makeState() {
  const s = {};
  for (const k of COLOR_KEYS) s[k] = new THREE.Color();
  for (const k of NUM_KEYS) s[k] = 0;
  return s;
}

function loadLook(s, l) {
  const m = l.materials;
  s.bg.setHex(l.background); s.fog.setHex(l.fog.color);
  s.hemiSky.setHex(l.hemi.sky); s.hemiGround.setHex(l.hemi.ground);
  s.moon.setHex(l.moon.color); s.doorFill.setHex(l.doorFill.color);
  s.rearFill.setHex(l.rearFill?.color ?? 0x44608c);
  s.red.setHex(l.red.color); s.lamp.setHex(l.lamps.color); s.bulb.setHex(l.lamps.bulb);
  s.skin.setHex(m.skin); s.metal.setHex(m.metal); s.wood.setHex(m.wood);
  s.glass.setHex(m.glass); s.door.setHex(m.door); s.redLamp.setHex(m.redLamp);
  s.exposure = l.exposure; s.fogDensity = l.fog.density;
  s.hemiInt = l.hemi.intensity; s.moonInt = l.moon.intensity;
  s.doorFillInt = l.doorFill.intensity; s.doorFillDist = l.doorFill.distance; s.doorFillDecay = l.doorFill.decay;
  s.rearFillInt = l.rearFill?.intensity ?? 0.25;
  s.redInt = l.red.intensity; s.redDist = l.red.distance; s.redDecay = l.red.decay; s.redFlicker = l.red.flicker || 0;
  s.lampInt = l.lamps.intensity; s.lampDist = l.lamps.distance; s.lampDecay = l.lamps.decay ?? 2.0;
}

function copyState(dst, src) {
  for (const k of COLOR_KEYS) dst[k].copy(src[k]);
  for (const k of NUM_KEYS) dst[k] = src[k];
}

function lerpState(dst, a, b, u) {
  for (const k of COLOR_KEYS) dst[k].lerpColors(a[k], b[k], u);
  for (const k of NUM_KEYS) dst[k] = a[k] + (b[k] - a[k]) * u;
}

const NO_SLSPOT = /[?&]slspot=0/.test(location.search);
export function create(ctx) {
  const { scene, renderer, cabin } = ctx || {};
  const mats = cabin?.materials || {};

  const jumpPos = (
    cabin?.jumpLightPos ? cabin.jumpLightPos.clone() : DEFAULT_JUMP_LIGHT_POS.clone()
  ).add(JUMP_LIGHT_OFFSET);
  const doorPos = cabin?.doorPos ? cabin.doorPos.clone() : DEFAULT_DOOR_POS.clone();

  // Persistent light rig (reconfigured per preset, no recompiles)
  const hemi = new THREE.HemisphereLight(0x3e567d, 0x06080d, 0.36);
  const moon = new THREE.DirectionalLight(0xaec9f0, 1.35);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.radius = 2.5;
  const wb = cabin?.walkBounds;
  const halfLen = wb ? Math.max(Math.abs(wb.minZ), Math.abs(wb.maxZ)) + 2.4 : 6.8;
  Object.assign(moon.shadow.camera, { left: -halfLen, right: halfLen, top: 1.5, bottom: -1.5, near: 0.5, far: 14 });
  moon.shadow.bias = -0.0003;
  moon.shadow.normalBias = 0.004;

  const red = new THREE.PointLight(0xff2816, 1.3, 5.2, 2.0);
  const jumpSpotPos = jumpPos.clone().add(new THREE.Vector3(0.32, 0.02, -0.04));
  const jumpSpot = new THREE.SpotLight(0xff2816, 0, 13.5, Math.PI / 3.0, 0.30, 0.72);
  jumpSpot.position.copy(jumpSpotPos);
  jumpSpot.target.position.copy(JUMP_SPOT_TARGET);
  jumpSpot.castShadow = false;
  jumpSpot.shadow.mapSize.set(512, 512);
  jumpSpot.shadow.radius = 2.5;
  jumpSpot.shadow.camera.near = 0.25;
  jumpSpot.shadow.camera.far = 13.5;
  jumpSpot.shadow.bias = -0.0004;
  jumpSpot.shadow.normalBias = 0.006;

  const doorFill = new THREE.PointLight(0x8ab2e8, 2.4, 7.5, 1.8);
  const rearFill = new THREE.PointLight(0x4c6894, 0.30, 3.8, 1.6);
  rearFill.position.set(0, 1.05, 4.35);

  red.position.copy(jumpPos);
  scene.add(hemi, moon, moon.target);
  const cabinParent = ctx.plane || scene;
  cabinParent.add(red, jumpSpot, jumpSpot.target, doorFill, rearFill); // cabin lights move with the aircraft
  const cabinLamps = createCabinLamps(cabinParent);

  const fog = new THREE.FogExp2(0x060a14, 0.052);
  const bgColor = new THREE.Color(0x050912);
  scene.fog = fog;
  scene.background = bgColor;

  // Pre-allocated blend & flash states (zero per-frame allocations)
  const cur = makeState();
  const from = makeState();
  const to = makeState();
  const blend = { active: false, age: 0 };
  const lampSpec = { color: 0, bulb: 0, intensity: 0, distance: 0, decay: 2 };

  const flashMoonColor = new THREE.Color();
  const flashDoorFillColor = new THREE.Color();
  const flashHemiColor = new THREE.Color();
  const flashGlassColor = new THREE.Color();
  const flashDoorColor = new THREE.Color();
  const flashFogColor = new THREE.Color();
  const flashBgColor = new THREE.Color();

  // Jump lamp colours: red/green switch instantly via setJumpLight().
  const GREEN = new THREE.Color(0x30ff6a);
  const LAMP_OFF_RED = new THREE.Color(0x0c0302);
  const LAMP_OFF_GREEN = new THREE.Color(0x0a2410);
  let jumpLight = 'off';

  let activeLook = LOOKS.a;

  const flash = {
    active: false,
    type: 'flak',
    spec: null,
    age: 0,
    duration: 0.7,
    strength: 1,
    nextIn: Infinity,
    popAt: 0.24,
    popAmp: 0.45,
    startZ: 1.5,
    endZ: 1.5,
    posY: 3.5,
    side: -1,
  };

  const moonGoalPos = MOON_REST_POS.clone();
  const searchlight = { active: false, side: -1, z: 0, strength: 0 };

  function restoreJumpSpot() {
    jumpSpot.position.copy(jumpSpotPos);
    jumpSpot.target.position.copy(JUMP_SPOT_TARGET);
    jumpSpot.angle = Math.PI / 3.0;
    jumpSpot.penumbra = 0.30;
    jumpSpot.distance = 13.5;
    jumpSpot.decay = 0.72;
  }

  function showLamps() {
    if (mats.redLamp) mats.redLamp.color.copy(jumpLight === 'red' ? cur.redLamp : LAMP_OFF_RED);
    if (mats.greenLamp) mats.greenLamp.color.copy(jumpLight === 'green' ? GREEN : LAMP_OFF_GREEN);
    const col = jumpLight === 'green' ? GREEN : cur.red;
    red.color.copy(col);
    if (jumpLight !== 'off' || !searchlight.active) {
      restoreJumpSpot();
      jumpSpot.color.copy(col);
    }
    jumpSpot.castShadow = jumpLight !== 'off';

    // At green the overhead lamps stay on, dim and cold (dark, not black).
    const greenOff = jumpLight === 'green';
    lampSpec.color = greenOff ? 0x6a7c96 : cur.lamp.getHex();
    lampSpec.bulb = greenOff ? 0x2a3038 : cur.bulb.getHex();
    lampSpec.intensity = greenOff ? cur.lampInt * 0.45 : cur.lampInt;
    lampSpec.distance = cur.lampDist;
    lampSpec.decay = cur.lampDecay;
    cabinLamps.applyLook(lampSpec);
  }

  function applyDoorFillPos(look) {
    const [ox, oy, oz] = look.doorFill.offset;
    if (look.doorFill.attachToDoor) {
      doorFill.position.set(doorPos.x + ox, doorPos.y + oy, doorPos.z + oz);
    } else {
      doorFill.position.set(ox, oy, oz);
    }
  }

  function restorePresetBase() {
    hemi.color.copy(cur.hemiSky);
    hemi.groundColor.copy(cur.hemiGround);
    hemi.intensity = cur.hemiInt;

    moon.color.copy(cur.moon);
    moon.intensity = cur.moonInt * MOON_PATCH_GAIN;
    moonGoalPos.copy(MOON_REST_POS);
    moon.target.position.copy(MOON_REST_TARGET);

    doorFill.color.copy(cur.doorFill);
    doorFill.intensity = cur.doorFillInt;
    doorFill.distance = cur.doorFillDist;
    doorFill.decay = cur.doorFillDecay;

    rearFill.color.copy(cur.rearFill);
    rearFill.intensity = cur.rearFillInt;

    fog.color.copy(cur.fog);
    bgColor.copy(cur.bg);

    if (mats.glass?.color) mats.glass.color.copy(cur.glass);
    if (mats.door?.color) mats.door.color.copy(cur.door);
  }

  function applyCurrentState() {
    if (renderer) renderer.toneMappingExposure = cur.exposure;
    fog.density = cur.fogDensity;

    red.distance = cur.redDist;
    red.decay = cur.redDecay;
    red.position.copy(jumpPos);

    if (mats.skin?.color) mats.skin.color.copy(cur.skin);
    if (mats.metal?.color) mats.metal.color.copy(cur.metal);
    if (mats.wood?.color) mats.wood.color.copy(cur.wood);

    showLamps();
    if (!flash.active) restorePresetBase();
  }

  function applyLook(look) {
    activeLook = look;
    blend.active = false;
    blend.age = 0;
    loadLook(cur, look);
    applyDoorFillPos(look);

    flash.active = false;
    flash.spec = null;
    flash.age = 0;
    flash.nextIn = look.flash ? look.flash.initialDelay : Infinity;
    searchlight.active = false;
    searchlight.strength = 0;
    moon.position.copy(MOON_REST_POS);
    moonGoalPos.copy(MOON_REST_POS);

    applyCurrentState();
  }

  function blendToLook(look) {
    if (!blend.active && activeLook === look) return;
    copyState(from, cur);
    loadLook(to, look);
    activeLook = look;
    applyDoorFillPos(look);
    blend.active = true;
    blend.age = 0;

    if (look.flash) {
      if (!flash.active && !Number.isFinite(flash.nextIn)) flash.nextIn = look.flash.initialDelay;
    } else {
      flash.nextIn = Infinity;
    }
  }

  function triggerFlash(cfg, forceSl) {
    const isFlak = !forceSl && Math.random() < cfg.flakChance;
    const spec = isFlak ? cfg.flak : cfg.searchlight;

    flash.active = true;
    flash.type = isFlak ? 'flak' : 'searchlight';
    flash.spec = spec;
    flash.age = 0;
    flash.duration = spec.minDur + Math.random() * (spec.maxDur - spec.minDur);
    flash.strength = 0.8 + Math.random() * 0.35;
    flash.side = Math.random() < 0.6 ? -1 : 1;   // door side (-X) a bit more often
    flash.nextIn = cfg.minInterval + Math.random() * (cfg.maxInterval - cfg.minInterval);

    flashMoonColor.setHex(spec.moonColor);
    flashDoorFillColor.setHex(spec.doorFillColor);
    flashHemiColor.setHex(spec.hemiColor);
    flashGlassColor.setHex(spec.glassColor);
    flashDoorColor.setHex(spec.doorColor);
    flashFogColor.setHex(spec.fogColor);
    flashBgColor.setHex(spec.bgColor);

    if (isFlak) {
      const z = -1.5 + Math.random() * 5.5;
      flash.startZ = z;
      flash.endZ = z;
      flash.posY = 1.4 + Math.random() * 3.8;
      flash.popAt = 0.2 + Math.random() * 0.16;
      flash.popAmp = Math.random() < 0.65 ? 0.35 + Math.random() * 0.35 : 0;
    } else {
      const dir = Math.random() < 0.5 ? 1 : -1;
      flash.startZ = -4.6 * dir;
      flash.endZ = 4.6 * dir;
      flash.popAmp = 0;
    }
  }

  function evalFlashEnvelope(p) {
    if (flash.type === 'flak') {
      const primary = p < 0.07 ? p / 0.07 : Math.exp(-5.4 * (p - 0.07));
      const pop = flash.popAmp > 0 ? Math.exp(-Math.pow((p - flash.popAt) / 0.055, 2)) * flash.popAmp : 0;
      return Math.min(1.15, primary + pop);
    }
    return Math.pow(Math.sin(Math.PI * p), 0.75);
  }

  function updateBlackoutFlash(dt) {
    const cfg = activeLook.flash;
    if (SL.fireCabin && (!cfg || flash.type !== 'searchlight' || !flash.active)) {
      if (cfg) { restorePresetBase(); triggerFlash(cfg, true); }
      SL.fireCabin = false;
    }
    if (!flash.active) {
      if (!cfg) return;
      if ((flash.nextIn -= dt) <= 0) triggerFlash(cfg);
      else return;
    }

    flash.age += dt;
    const p = flash.age / flash.duration;
    if (p >= 1) {
      if (flash.type === 'searchlight') {
        searchlight.active = false;
        searchlight.strength = SL.cabinNow = 0;
        restoreJumpSpot();
        showLamps();
      }
      flash.active = false;
      flash.spec = null;
      restorePresetBase();
      return;
    }

    const spec = flash.spec;
    const z = flash.startZ + (flash.endZ - flash.startZ) * p;
    if (flash.type === 'searchlight') {
      const env = evalFlashEnvelope(p);
      const str = env * Math.min(1.15, flash.strength);
      searchlight.active = true;
      searchlight.side = flash.side;
      searchlight.z = z;
      searchlight.strength = str;
      SL.cabinNow = str;
      if (jumpLight === 'off' && !NO_SLSPOT && SL.spot) {   // ?slspot=0 / ?sldebug Spot
        jumpSpot.position.set(flash.side * 0.92, 1.18, z);
        jumpSpot.target.position.set(-flash.side * 1.15, 1.46, z + (flash.endZ > flash.startZ ? 0.12 : -0.12));
        jumpSpot.color.copy(SEARCH_COLOR);
        jumpSpot.angle = Math.PI / 14;
        jumpSpot.penumbra = 0.20;
        jumpSpot.distance = 3.6;
        jumpSpot.decay = 1.6;
        jumpSpot.intensity = 3.2 * str;
        jumpSpot.castShadow = false;
      } else if (jumpLight === 'off') jumpSpot.intensity = 0;
      if (mats.glass?.color) mats.glass.color.lerpColors(cur.glass, flashGlassColor, SL.glass ? env * 0.55 : 0);
      return;
    }

    const k = evalFlashEnvelope(p) * flash.strength;
    const c = Math.min(1, k);
    moonGoalPos.set(6 * flash.side, flash.posY, z * 0.4);
    moon.target.position.copy(MOON_REST_TARGET);
    moon.color.lerpColors(cur.moon, flashMoonColor, c);
    moon.intensity = cur.moonInt * MOON_PATCH_GAIN + spec.moonBoost * k;
    hemi.color.lerpColors(cur.hemiSky, flashHemiColor, c);
    hemi.intensity = cur.hemiInt + spec.hemiBoost * k;
    doorFill.color.lerpColors(cur.doorFill, flashDoorFillColor, c);
    doorFill.intensity = cur.doorFillInt + spec.doorFillBoost * k;
    fog.color.lerpColors(cur.fog, flashFogColor, c * 0.6);
    bgColor.lerpColors(cur.bg, flashBgColor, c);
    if (mats.glass?.color) mats.glass.color.lerpColors(cur.glass, flashGlassColor, c);
    if (mats.door?.color) mats.door.color.lerpColors(cur.door, flashDoorColor, c);
  }

  const story = new URLSearchParams(location.search).has('story');
  const initId = getInitialLookId();
  if (!story) jumpLight = initId === 'b' ? 'red' : 'off';
  applyLook(LOOKS[initId]);
  if (!story) createLookSwitcher(initId, (id) => {
    jumpLight = id === 'b' ? 'red' : 'off';
    applyLook(LOOKS[id]);
  });

  ctx.lighting = {
    setLook(id) {
      if (!LOOKS[id]) return;
      if (!ctx.started) applyLook(LOOKS[id]);
      else blendToLook(LOOKS[id]);
    },
    setJumpLight(state) { jumpLight = state; showLamps(); },
    get look() { return activeLook.id; },
    get moon() { return moon; },
    get searchlight() { return searchlight; },
  };

  return {
    update(dt, t) {
      if (blend.active) {
        blend.age += dt;
        const p = Math.min(1, blend.age / BLEND_DURATION);
        lerpState(cur, from, to, p * p * (3 - 2 * p));
        applyCurrentState();
        if (p >= 1) blend.active = false;
      }
      const f = cur.redFlicker;
      const wobble = Math.sin(t * 11.3) * 0.5 + Math.sin(t * 6.7 + 1.3) * 0.35 + Math.sin(t * 23.1) * 0.15;
      const mul = jumpLight === 'off' ? 0 : 1 + f * wobble;
      red.intensity = cur.redInt * 0.45 * mul;
      if (jumpLight !== 'off' || !searchlight.active) jumpSpot.intensity = cur.redInt * JUMP_SPOT_GAIN * mul;
      updateBlackoutFlash(dt);
      moon.position.lerp(moonGoalPos, 1 - Math.exp(-Math.min(dt, 0.1) * 3.2));
    },
  };
}

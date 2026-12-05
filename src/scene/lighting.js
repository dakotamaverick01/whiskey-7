// src/scene/lighting.js — written by Neon (NEON-001); completed by Claude (Neon's reply was cut off).
import * as THREE from 'three';
import { LOOKS, getInitialLookId, createLookSwitcher } from './looks.js';
import { createCabinLamps } from './lighting-lamps.js';

const DEFAULT_JUMP_LIGHT_POS = new THREE.Vector3(-1.0, 1.75, 2.3);
const DEFAULT_DOOR_POS = new THREE.Vector3(-1.15, 1.0, 2.6);
const JUMP_LIGHT_OFFSET = new THREE.Vector3(0.15, -0.02, 0.0);

function setMatColor(mat, hex) {
  if (mat && mat.color && hex != null) {
    mat.color.setHex(hex);
  }
}

export function create(ctx) {
  const { scene, renderer, cabin } = ctx || {};
  const mats = cabin?.materials || {};

  const jumpPos = (
    cabin?.jumpLightPos ? cabin.jumpLightPos.clone() : DEFAULT_JUMP_LIGHT_POS.clone()
  ).add(JUMP_LIGHT_OFFSET);
  const doorPos = cabin?.doorPos ? cabin.doorPos.clone() : DEFAULT_DOOR_POS.clone();

  // Persistent 8-light rig (4 base + 4 cabin lamps; reconfigured per preset to avoid shader recompiles)
  const hemi = new THREE.HemisphereLight(0x3e567d, 0x06080d, 0.36);
  const moon = new THREE.DirectionalLight(0xaec9f0, 1.35);
  const red = new THREE.PointLight(0xff2816, 1.3, 5.2, 2.0);
  const doorFill = new THREE.PointLight(0x8ab2e8, 2.4, 7.5, 1.8);

  red.position.copy(jumpPos);
  scene.add(hemi, moon, moon.target);
  const cabinParent = ctx.plane || scene;
  cabinParent.add(red, doorFill);            // cabin lights move with the aircraft (Claude)
  const cabinLamps = createCabinLamps(cabinParent);

  const fog = new THREE.FogExp2(0x060a14, 0.052);
  const bgColor = new THREE.Color(0x050912);
  scene.fog = fog;
  scene.background = bgColor;

  // Pre-allocated colors (zero per-frame allocations)
  const baseHemiSky = new THREE.Color();
  const baseMoonColor = new THREE.Color();
  const baseDoorFillColor = new THREE.Color();
  const baseFogColor = new THREE.Color();
  const baseBgColor = new THREE.Color();
  const baseGlassColor = new THREE.Color();
  const baseDoorColor = new THREE.Color();
  const baseRedLampColor = new THREE.Color();

  const flashMoonColor = new THREE.Color();
  const flashDoorFillColor = new THREE.Color();
  const flashHemiColor = new THREE.Color();
  const flashGlassColor = new THREE.Color();
  const flashDoorColor = new THREE.Color();
  const flashFogColor = new THREE.Color();
  const flashBgColor = new THREE.Color();

  let activeLook = LOOKS.a;
  let elapsed = 0;

  const flash = {
    active: false,
    type: 'flak',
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

  function restorePresetBase(look) {
    hemi.color.copy(baseHemiSky);
    hemi.groundColor.setHex(look.hemi.ground);
    hemi.intensity = look.hemi.intensity;

    moon.color.copy(baseMoonColor);
    moon.intensity = look.moon.intensity;
    moon.position.set(look.moon.pos[0], look.moon.pos[1], look.moon.pos[2]);
    moon.target.position.set(look.moon.target[0], look.moon.target[1], look.moon.target[2]);

    doorFill.color.copy(baseDoorFillColor);
    doorFill.intensity = look.doorFill.intensity;
    doorFill.distance = look.doorFill.distance;
    doorFill.decay = look.doorFill.decay;

    fog.color.copy(baseFogColor);
    bgColor.copy(baseBgColor);

    if (mats.glass?.color) mats.glass.color.copy(baseGlassColor);
    if (mats.door?.color) mats.door.color.copy(baseDoorColor);
  }

  function applyLook(look) {
    activeLook = look;

    if (renderer) {
      renderer.toneMappingExposure = look.exposure;
    }

    baseBgColor.setHex(look.background);
    baseFogColor.setHex(look.fog.color);
    fog.density = look.fog.density;

    baseHemiSky.setHex(look.hemi.sky);
    baseMoonColor.setHex(look.moon.color);
    baseDoorFillColor.setHex(look.doorFill.color);

    red.color.setHex(look.red.color);
    red.intensity = look.red.intensity;
    red.distance = look.red.distance;
    red.decay = look.red.decay;
    red.position.copy(jumpPos);

    const [ox, oy, oz] = look.doorFill.offset;
    if (look.doorFill.attachToDoor) {
      doorFill.position.set(doorPos.x + ox, doorPos.y + oy, doorPos.z + oz);
    } else {
      doorFill.position.set(ox, oy, oz);
    }

    const m = look.materials;
    setMatColor(mats.skin, m.skin);
    setMatColor(mats.metal, m.metal);
    setMatColor(mats.wood, m.wood);
    setMatColor(mats.glass, m.glass);
    setMatColor(mats.door, m.door);
    setMatColor(mats.redLamp, m.redLamp);

    baseGlassColor.setHex(m.glass);
    baseDoorColor.setHex(m.door);
    baseRedLampColor.setHex(m.redLamp);

    cabinLamps.applyLook(look.lamps);
    restorePresetBase(look);

    flash.active = false;
    flash.age = 0;
    flash.nextIn = look.flash ? look.flash.initialDelay : Infinity;
  }

  function triggerFlash(cfg) {
    const isFlak = Math.random() < cfg.flakChance;
    const spec = isFlak ? cfg.flak : cfg.searchlight;

    flash.active = true;
    flash.type = isFlak ? 'flak' : 'searchlight';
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
      flash.startZ = -3.8 * dir;
      flash.endZ = 4.6 * dir;
      flash.posY = 2.0 + Math.random() * 2.2;
      flash.popAmp = 0;
    }
  }

  function evalFlashEnvelope(p) {
    if (flash.type === 'flak') {
      const primary = p < 0.07 ? p / 0.07 : Math.exp(-5.4 * (p - 0.07));
      const pop =
        flash.popAmp > 0
          ? Math.exp(-Math.pow((p - flash.popAt) / 0.055, 2)) * flash.popAmp
          : 0;
      return Math.min(1.15, primary + pop);
    }
    return Math.pow(Math.sin(Math.PI * p), 1.55);
  }

  function updateBlackoutFlash(dt) {
    const cfg = activeLook.flash;
    if (!cfg) return;

    if (!flash.active) {
      flash.nextIn -= dt;
      if (flash.nextIn <= 0) {
        triggerFlash(cfg);
      } else {
        return;
      }
    }

    flash.age += dt;
    const p = flash.age / flash.duration;
    if (p >= 1) {
      flash.active = false;
      restorePresetBase(activeLook);
      return;
    }

    const spec = flash.type === 'flak' ? cfg.flak : cfg.searchlight;
    const k = evalFlashEnvelope(p) * flash.strength;   // 0 .. ~1.3
    const c = Math.min(1, k);

    // Carry the flash on the moon light, moved outside the windows on one side.
    const z = flash.startZ + (flash.endZ - flash.startZ) * p;
    moon.position.set(6 * flash.side, flash.posY, z);
    moon.target.position.set(0, 0.8, z * 0.6);
    moon.color.lerpColors(baseMoonColor, flashMoonColor, c);
    moon.intensity = activeLook.moon.intensity + spec.moonBoost * k;

    hemi.color.lerpColors(baseHemiSky, flashHemiColor, c);
    hemi.intensity = activeLook.hemi.intensity + spec.hemiBoost * k;

    doorFill.color.lerpColors(baseDoorFillColor, flashDoorFillColor, c);
    doorFill.intensity = activeLook.doorFill.intensity + spec.doorFillBoost * k;

    fog.color.lerpColors(baseFogColor, flashFogColor, c * 0.6);
    bgColor.lerpColors(baseBgColor, flashBgColor, c);
    if (mats.glass?.color) mats.glass.color.lerpColors(baseGlassColor, flashGlassColor, c);
    if (mats.door?.color) mats.door.color.lerpColors(baseDoorColor, flashDoorColor, c);
  }

  applyLook(LOOKS[getInitialLookId()]);
  const story = new URLSearchParams(location.search).has('story');
  if (!story) createLookSwitcher(getInitialLookId(), (id) => applyLook(LOOKS[id]));

  // Control for the story (director.js) — added by Claude. The jump lamp can be off, red or green;
  // the point light by the panel follows it. Free roam keeps it red, as before.
  const GREEN = new THREE.Color(0x30ff6a), LAMP_OFF_RED = new THREE.Color(0x1c0806), LAMP_OFF_GREEN = new THREE.Color(0x0a2410);
  let jumpLight = 'red';
  const showLamps = () => {
    if (mats.redLamp) mats.redLamp.color.copy(jumpLight === 'red' ? baseRedLampColor : LAMP_OFF_RED);
    if (mats.greenLamp) mats.greenLamp.color.copy(jumpLight === 'green' ? GREEN : LAMP_OFF_GREEN);
    if (jumpLight === 'green') red.color.copy(GREEN); else red.color.setHex(activeLook.red.color);
  };
  ctx.lighting = {
    setLook(id) { if (LOOKS[id]) { applyLook(LOOKS[id]); showLamps(); } },
    setJumpLight(state) { jumpLight = state; showLamps(); },
    get look() { return activeLook.id; },
  };

  return {
    update(dt, t) {
      elapsed += dt;
      // Slight, smooth flicker on the red jump lamp.
      const f = activeLook.red.flicker || 0;
      const wobble = Math.sin(t * 11.3) * 0.5 + Math.sin(t * 6.7 + 1.3) * 0.35 + Math.sin(t * 23.1) * 0.15;
      red.intensity = jumpLight === 'off' ? 0 : activeLook.red.intensity * (1 + f * wobble);
      updateBlackoutFlash(dt);
    },
  };
}

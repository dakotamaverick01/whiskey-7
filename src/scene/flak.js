// src/scene/flak.js — Exterior anti-aircraft flak bursts, tracers & searchlights (NEON-018)
// World-space (ctx.scene): 6 draw calls (beams+glows, smoke, flash/fireball, sparks, tracers), ~2.4k max tris.
import { createBursts } from './flak-bursts.js';
import { createTracers } from './flak-tracers.js';
import { createBeams } from './flak-beams.js';

const { max, min, random } = Math;
const AIR = 65;
const GY = -150;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + random() * (b - a);

export function create(ctx) {
  const { THREE } = ctx;
  const root = new THREE.Group();
  root.name = 'flakFx';
  root.visible = false;
  ctx.scene.add(root);

  const bursts = createBursts(THREE, root, AIR);
  const tracers = createTracers(THREE, root, AIR, GY);
  const beams = createBeams(THREE, root, AIR, GY);

  let active = false, ever = false, mF = 0, aF = 0, nextB = 0.45, flakAge = 0;
  const params = new URLSearchParams(location.search);
  const storyStart = params.has('story') ? Number(params.get('t')) || 0 : 0;

  ctx.flakFx = {
    setActive(on) {
      if (on) {
        if (!ever) {
          flakAge = max(0, storyStart - 135);
          tracers.prewarm(flakAge);
          for (let i = 0; i < 4; i++) bursts.spawn(rand(0.55, 1.15), true);
        }
        ever = active = true;
        mF = 1;
        root.visible = true;
      } else {
        active = false;
      }
    },
    burst(strength = 1) {
      if (ever && (active || mF > 0.02)) {
        root.visible = true;
        bursts.spawn(strength, false);
      }
    },
  };

  return {
    update(dt, t) {
      if (!root.visible) return;
      const step = clamp(dt, 0, 0.1);
      if (active) {
        mF = 1;
        aF = min(1, aF + step / 1.2);
        if (ctx.started) flakAge += step;
        if ((nextB -= step) <= 0) {
          bursts.spawn(rand(0.42, 1.05), true);
          nextB = random() < 0.28 ? rand(0.16, 0.36) : rand(0.55, 1.4);
        }
      } else {
        mF = max(0, mF - step / 3);
        aF = max(0, aF - step / 3);
        if (mF <= 0 && aF <= 0) {
          bursts.clear();
          tracers.clear();
          beams.clear();
          root.visible = false;
          return;
        }
      }
      beams.update(step, t, active, aF, bursts.bursts);
      bursts.update(step, mF);
      tracers.update(step, active, aF, flakAge);
    },
  };
}
// Whiskey 7 — entry point. Wires the core pieces together and runs the frame loop.
// Every scene part lives in its own file under src/scene/ and follows the module
// contract in briefs/README.md:  export function create(ctx) -> { update(dt, t) }.
import { createRenderer } from './core/renderer.js';
import { createControls } from './core/controls.js';
import { createPerf } from './core/perf.js';
import { createPost } from './core/post.js';
import { createBench } from './core/bench.js';
import { createAutoRes } from './core/autores.js';
import { createRideTest } from './core/ridetest.js';
import * as cabin from './scene/cabin.js';
import * as lighting from './scene/lighting.js';
import * as stick from './scene/stick.js';
import * as shadows from './scene/shadows.js';
import * as beams from './scene/beams.js';
import * as outside from './scene/outside.js';
import * as outsideLand from './scene/outside-land.js';
import * as flak from './scene/flak.js';
import * as motion from './scene/motion.js';
import * as sound from './scene/sound.js';
import * as director from './scene/director.js';

// Scene modules, in the order they are created. Add new parts here.
const SCENE_MODULES = [cabin, lighting, stick, shadows, beams, outside, outsideLand, flak, motion, sound, director];
// Phone fps tests: ?off=beams,flak,shadows skips those parts (nothing else reads them).
const OFF = new Set((new URLSearchParams(location.search).get('off') || '').split(','));
const SKIPPABLE = { beams, flak, shadows };

const ctx = createRenderer(document.getElementById('app'));
const modules = SCENE_MODULES
  .filter((m) => !Object.entries(SKIPPABLE).some(([k, v]) => v === m && OFF.has(k)))
  .map((m) => m.create(ctx));
// ?cam=x,z,yaw,pitch in the address puts you somewhere specific (used for review screenshots).
const cam = new URLSearchParams(location.search).get('cam')?.split(',').map(Number);
const start = cam?.length >= 3 ? { x: cam[0], z: cam[1], yaw: cam[2], pitch: cam[3] || 0 } : cabin.START;
const controls = createControls(ctx, cabin.WALK_BOUNDS, start);
const post = createPost(ctx);
window.addEventListener('resize', () => post.setSize(window.innerWidth, window.innerHeight));
const perf = createPerf(ctx);
const bench = createBench(ctx, post);   // ?bench: one-tap phone speed test
const autoRes = createAutoRes(ctx, post);   // steps sharpness down when the phone can't hold 60
const rideTest = createRideTest(ctx);   // ?ridetest: logs fps + sharpness through the ride, one line to copy
if (new URLSearchParams(location.search).has('debug')) window.__w7 = ctx;   // for review tools

document.getElementById('go').addEventListener('click', () => {
  document.getElementById('start').remove();
  ctx.started = true;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const t = now / 1000;
  controls.update(dt);
  for (const m of modules) m.update?.(dt, t);
  if (bench?.update(dt)) ctx.renderer.render(ctx.scene, ctx.camera); else post.render();
  perf.update(dt);
  autoRes.update();
  rideTest.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

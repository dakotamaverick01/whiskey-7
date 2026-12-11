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
import { initSlDebug } from './core/sldebug.js';
import * as cabin from './scene/cabin.js';
import * as lighting from './scene/lighting.js';
import * as stick from './scene/stick.js';
import * as staticLines from './scene/static-lines.js';
import * as shadows from './scene/shadows.js';
import * as beams from './scene/beams.js';
import * as outside from './scene/outside.js';
import * as outsideLand from './scene/outside-land.js';
import * as flak from './scene/flak.js';
import * as motion from './scene/motion.js';
import * as sound from './scene/sound.js';
import * as director from './scene/director.js';
import * as exitCam from './scene/exit-cam.js';
import * as shake from './scene/shake.js';
import * as storyUi from './scene/story-ui.js';

// Scene modules, in the order they are created. Add new parts here.
const SCENE_MODULES = [cabin, lighting, stick, staticLines, shadows, beams, outside, outsideLand, flak, motion, sound, director, exitCam, shake, storyUi];
// Phone fps tests: ?off=beams,flak,shadows skips those parts (nothing else reads them).
const OFF = new Set((new URLSearchParams(location.search).get('off') || '').split(','));
const SKIPPABLE = { beams, flak, shadows };

const ctx = createRenderer(document.getElementById('app'));
const MODULE_NAMES = ['cabin', 'lighting', 'stick', 'static-lines', 'shadows', 'beams', 'outside', 'outside-land', 'flak', 'motion', 'sound', 'director', 'exit-cam', 'shake', 'story-ui'];
const kept = SCENE_MODULES
  .map((m, i) => [m, MODULE_NAMES[i]])
  .filter(([m]) => !Object.entries(SKIPPABLE).some(([k, v]) => v === m && OFF.has(k)));
const modules = kept.map(([m]) => m.create(ctx));
const names = kept.map(([, n]) => n);
// Optional test modules (Crew plan C1): loaded only when their flag is in the address, so helpers can build them
// without touching this file, and a missing file never breaks the ride. ?animlab = Clip lab, &crowd=N = crowd test.
const OPTIONAL = [['animlab', 'anim-lab', './scene/anim-lab.js'], ['crowd', 'crowd-test', './scene/crowd-test.js'], ['crew', 'crew', './scene/crew.js'], ['props', 'crew-props', './scene/crew-props.js']];
for (const [flag, name, file] of OPTIONAL) {
  if (!new URLSearchParams(location.search).has(flag)) continue;
  import(file).then((m) => { modules.push(m.create(ctx)); names.push(name); })
    .catch((e) => console.warn(`[w7] optional module ${name} not loaded:`, e.message));
}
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
initSlDebug(ctx);   // ?sldebug: live on/off switches for each searchlight candidate
if (new URLSearchParams(location.search).has('debug')) window.__w7 = ctx;   // for review tools

document.getElementById('go').addEventListener('click', () => {
  document.getElementById('start').remove();
  ctx.started = true;
});

// ctx.frameCap = 30 (set by autores when the phone can't hold 60): draw every other screen refresh, a clean
// locked 30 instead of a 40-ish judder. Game time still follows the real clock.
let last = performance.now(), odd = false, shadowN = 0;
ctx.shadowEvery = 2;   // P1-C: shadow maps redraw every 2nd frame (30 a second); every frame at the 30 lock
const byModule = {};
function frame(now) {
  requestAnimationFrame(frame);
  if (ctx.frameCap === 30 && (odd = !odd)) return;
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const t = now / 1000;
  const c0 = performance.now();
  controls.update(dt);
  for (let i = 0; i < modules.length; i++) {
    if (!bench) { modules[i].update?.(dt, t); continue; }
    const m0 = performance.now();
    modules[i].update?.(dt, t);
    byModule[names[i]] = performance.now() - m0;
  }
  const cpuMs = performance.now() - c0;
  const every = ctx.frameCap === 30 ? 1 : ctx.shadowEvery;
  if (++shadowN >= every) { shadowN = 0; ctx.renderer.shadowMap.needsUpdate = true; }
  if (bench) {
    const mode = bench.update(cpuMs, byModule);
    bench.timeDraw(mode === 'plain' ? () => ctx.renderer.render(ctx.scene, ctx.camera) : () => post.render());
  } else post.render();
  perf.update(dt);
  autoRes.update();
  rideTest.update(dt);
}
requestAnimationFrame(frame);

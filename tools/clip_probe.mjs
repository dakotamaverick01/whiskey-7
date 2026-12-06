// Clip probe (review tool, not part of the site): plays clips on the real rig inside the Clip lab
// (?animlab, NEON-045) with a FIXED 30 fps clock, using the lab's own rules (AnimationMixer, 0.35 s
// crossfade, endOffset/endYaw applied to the holder, no crossfade after a root-motion clip), and
// measures what the owner would see: where the dressed mesh touches the floor, jumps at each clip switch,
// and how much head and hands move. Headless speed doesn't matter (fixed clock).
// One-time setup in a scratch folder (outside the repo, no package.json here):
//   mkdir -p /tmp/w7deps && cd /tmp/w7deps && npm init -y && npm i three@0.169.0 playwright-core
// Usage: node tools/clip_probe.mjs <repoDir> <clip1,clip2,...> [outPrefix]
//   outPrefix (optional) also saves <outPrefix>.json with every frame.
// Env: W7_DEPS (default /tmp/w7deps), W7_CHROME (Chrome path; Mac default tried automatically).
// Rules printed as PASS/FAIL:
//   floor   lowest point of the dressed mesh stays within 2 cm of the cabin floor in every frame
//           (seated men keep their boots on the floor; standing men neither float nor sink)
//   switch  no bone (pelvis, feet, head) jumps more than 3 cm at a clip switch beyond normal motion
//   loop    (info) start vs end of looping clips; motion: head/hand travel per clip in cm
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';
const DEPS = process.env.W7_DEPS || '/tmp/w7deps';
const require = createRequire(DEPS + '/');
const { chromium } = require('playwright-core');
const [repo, seqArg, out] = process.argv.slice(2);
if (!repo || !seqArg) { console.log('usage: node tools/clip_probe.mjs <repoDir> <clip1,clip2,...> [outPrefix]'); process.exit(1); }
const seq = seqArg.split(',').map((s) => s.trim()).filter(Boolean);
const CHROMES = [process.env.W7_CHROME, '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const chrome = CHROMES.find((p) => fs.existsSync(p));
const THREE_DIR = DEPS + '/node_modules/three';
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const file = u.startsWith('/three/') ? path.join(THREE_DIR, u.slice(7)) : path.join(repo, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) body = body.toString()
    .replace('https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js', '/three/build/three.module.js')
    .replace('https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/', '/three/examples/jsm/');
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(body);
}).listen(0);
const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
let pageErrors = 0;
page.on('pageerror', (e) => { pageErrors++; console.log('PAGE ERROR', e.message); });
await page.goto(`http://localhost:${srv.address().port}/?animlab&cam=side&debug`);
await page.click('#go').catch(() => {});
await page.waitForFunction(() => {
  const h = window.__w7?.plane?.getObjectByName('animLabHolder');
  return h && h.children.length && [...document.querySelectorAll('button')].some((b) => b.textContent === '⏸');
}, null, { timeout: 60000 });
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === '⏸').click()); // pause the lab's own mixer
const res = await page.evaluate(async (seq) => {
  const ctx = window.__w7, THREE = ctx.THREE, plane = ctx.plane, holder = plane.getObjectByName('animLabHolder');
  const lab = await import('/src/scene/anim-lab.js');
  const rigRoot = holder.children[0];
  const entries = await lab.loadClipsAsset(rigRoot);
  const missing = seq.filter((n) => !entries.some((e) => e.name === n));
  const list = seq.map((n) => entries.find((e) => e.name === n)).filter(Boolean);
  if (!list.length) return { missing, rows: [] };
  const bones = {}; let mesh = null;
  rigRoot.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh && o.visible && !mesh) mesh = o; });
  const mixer = new THREE.AnimationMixer(rigRoot);
  const basePos = holder.position.clone(), baseYaw = holder.rotation.y, up = new THREE.Vector3(0, 1, 0);
  const floorY = -basePos.y; // holder sits at the seat top; the cabin floor is y = 0 in the plane
  const hasRoot = (e) => Boolean(e.endOffset?.[0] || e.endOffset?.[1] || e.endYaw);
  let pos = 0, act = null;
  const play = (e, xf) => {
    const a = mixer.clipAction(e.clip); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.reset().play();
    if (act && act !== a) { if (xf > 0) act.crossFadeTo(a, xf, false); else act.stop(); }
    act = a;
  };
  play(list[0], 0);
  const v = new THREE.Vector3(), box = new THREE.Box3();
  const P = (b) => { b.getWorldPosition(v); plane.worldToLocal(v); v.sub(basePos); return [v.x, v.y, v.z]; };
  const rows = []; let t = 0;
  for (let guard = 0; guard < 3000; guard++) {
    mixer.update(1 / 30); t += 1 / 30;
    const cur = list[pos];
    const trig = hasRoot(cur) ? cur.clip.duration - 0.01 : Math.max(0.05, cur.clip.duration - 0.35);
    let ev = '';
    if (act.time >= trig) {
      if (pos + 1 >= list.length) break;
      const [ox, oz] = cur.endOffset || [0, 0];
      if (ox || oz) holder.position.add(new THREE.Vector3(ox, 0, oz).applyAxisAngle(up, holder.rotation.y));
      if (cur.endYaw) holder.rotation.y += cur.endYaw;
      pos++; play(list[pos], hasRoot(cur) ? 0 : 0.35); mixer.update(0); ev = list[pos].name;
    }
    rigRoot.updateMatrixWorld(true);
    mesh.computeBoundingBox(); box.copy(mesh.boundingBox).applyMatrix4(mesh.matrixWorld);
    v.set(0, box.min.y, 0); const low = plane.worldToLocal(v.clone()).y - basePos.y - floorY;
    rows.push({ t, clip: list[pos].name, ev, low, pel: P(bones.pelvis), fl: P(bones.foot_l), fr: P(bones.foot_r),
      hd: P(bones.Head), hl: P(bones.hand_l), hr: P(bones.hand_r) });
  }
  holder.position.copy(basePos); holder.rotation.set(0, baseYaw, 0);
  return { missing, rows, durs: list.map((e) => [e.name, +e.clip.duration.toFixed(2), hasRoot(e)]) };
}, seq);
await browser.close(); srv.close();
if (out) fs.writeFileSync(out + '.json', JSON.stringify(res));
const cm = (x) => (x * 100).toFixed(1);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
let fails = 0;
const line = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); };
if (res.missing.length) line(false, `clips not in clips.json: ${res.missing.join(', ')}`);
const R = res.rows;
for (const [k, [name, dur]] of (res.durs || []).entries()) {
  const all = R.filter((r) => r.clip === name);
  const faded = k > 0 && !res.durs[k - 1][2]; // lab crossfades in unless the clip before had root motion
  const own = faded ? all.slice(11) : all; // skip the 0.35 s crossfade-in (the switch rule covers it)
  if (!own.length) continue;
  const lows = own.map((r) => r.low);
  const lo = Math.min(...lows), hi = Math.max(...lows);
  line(lo >= -0.02 && hi <= 0.02, `floor  ${name} (${dur}s): lowest mesh point ${cm(lo)} .. ${cm(hi)} cm from the floor (allowed ±2)`);
  const travel = (k) => cm(Math.max(...[0, 1, 2].map((i) => Math.max(...own.map((r) => r[k][i])) - Math.min(...own.map((r) => r[k][i])))));
  console.log(`info   ${name}: travel head ${travel('hd')} · hand_l ${travel('hl')} · hand_r ${travel('hr')} · feet ${travel('fl')}/${travel('fr')} · pelvis ${travel('pel')} cm`);
}
for (let i = 1; i < R.length; i++) {
  if (!R[i].ev) continue;
  const norm = (k) => Math.max(...[i - 2, i - 1, i + 1, i + 2].filter((j) => j > 0 && j < R.length).map((j) => dist(R[j][k], R[j - 1][k])));
  const worst = ['pel', 'fl', 'fr', 'hd'].map((k) => [k, dist(R[i][k], R[i - 1][k]) - norm(k)]).sort((a, b) => b[1] - a[1])[0];
  line(worst[1] <= 0.03, `switch ${R[i - 1].clip} -> ${R[i].ev}: worst jump ${worst[0]} ${cm(worst[1])} cm beyond normal motion (allowed 3)`);
}
if (pageErrors) line(false, `${pageErrors} page error(s)`);
console.log(fails ? `CLIP_PROBE: FAIL (${fails})` : 'CLIP_PROBE: PASS');
process.exit(fails ? 1 : 0);

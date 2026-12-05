// Phone speed test v2 (?bench). Claude-owned (core). Performance plan P0, 5 Dec.
// One link, phone down ~5 min: ?story&t=215&bench
// 1. Heat soak: the full scene runs ~3 min so we measure the WARM phone (the one that matters).
// 2. Then each part is switched off in turn (story frozen, flak still live). For each it records:
//    fps (avg / slowest 5%), CPU ms (our JavaScript per frame) and draw ms (drawing, with the GPU forced to
//    finish on every 4th frame by reading back one pixel). ms numbers don't have Safari's 60/30 cliff.
// 3. Result: Save to the review page (perf/ collection) or Copy. ?bench=short is Claude's headless run.
const PHASES = [
  ['all', 'Everything on'],
  ['beams', 'Light beams off'],
  ['flak', 'Flak outside off'],
  ['shadows', 'Shadow updates off'],
  ['men', 'Men hidden'],
  ['post', 'Film look off'],
  ['pr175', 'Sharpness 1.75'],
  ['pr15', 'Sharpness 1.5'],
  ['all2', 'Everything on again'],
];
const REVIEW = 'https://claude.ai/artifact/Pc5h9NwVJH5R9fZH3Ra3NR';
const SYNC_EVERY = 4;

export function createBench(ctx, post) {
  const q = new URLSearchParams(location.search);
  if (!q.has('bench')) return null;
  const short = q.get('bench') === 'short';
  const SOAK = short ? 4 : Number(q.get('soak') ?? 180), SETTLE = short ? 1 : 3, MEASURE = short ? 2 : 8;
  const { renderer, scene, camera } = ctx;
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  const basePr = renderer.getPixelRatio();

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;max-width:86vw;' +
    'padding:14px 18px;border-radius:12px;background:rgba(0,0,0,.78);color:#f0e6d0;font:15px/1.5 system-ui,sans-serif;text-align:center;pointer-events:none;';
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.textContent = 'Speed test v2: tap start, then put the phone down for about 5 minutes (Low Power Mode off, not charging).';
  document.body.append(panel);

  let phase = -1, clock = 0, done = false, last = 0, n = 0, syncN = 0, compiled = false;
  let acc = null; const results = []; let cpuBy = {};
  const fresh = () => ({ frames: [], cpu: [], draw: [], draws: 0, tris: 0 });

  function apply(key) {
    renderer.shadowMap.autoUpdate = key !== 'shadows';
    const pr = key === 'pr175' ? Math.min(1.75, basePr) : key === 'pr15' ? Math.min(1.5, basePr) : basePr;
    if (renderer.getPixelRatio() !== pr) { renderer.setPixelRatio(pr); post.setSize(innerWidth, innerHeight); }
  }
  // Re-applied every frame, after the scene modules (they may set their own visibility each frame).
  function hide(key) {
    const b = ctx.plane?.getObjectByName('lightBeams'); if (b) b.visible = key !== 'beams';
    const f = scene.getObjectByName('flakFx'); if (f && key === 'flak') f.visible = false;
    for (const m of [ctx.stick?.mesh, ctx.stick?.standing]) if (m?.isObject3D) m.visible = key !== 'men';
  }
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const r1 = (x) => Math.round(x * 10) / 10;

  function close() {
    const f = acc.frames, sorted = [...f].sort((a, b) => b - a);
    const key = PHASES[phase][0];
    results.push({
      k: key,
      fps: Math.round(f.length / f.reduce((a, b) => a + b, 0)),
      low: Math.round(1 / sorted[Math.floor(sorted.length * 0.05)]),
      cpu: r1(avg(acc.cpu)), draw: r1(avg(acc.draw)),
      pr: Number(renderer.getPixelRatio().toFixed(2)), draws: acc.draws, tris: Math.round(acc.tris / 1000),
    });
  }

  function finish() {
    done = true; apply('all'); hide('none');
    const top = Object.entries(cpuBy).sort((a, b) => b[1] - a[1]).slice(0, 4)
      .map(([k, v]) => `${k} ${r1(v / Math.max(1, n))}`).join(', ');
    const ua = navigator.userAgent.match(/iPhone OS [\d_]+/)?.[0] || 'not iPhone';
    const line = `Bench v2 (soak ${SOAK}s; fps avg/low, cpu ms, draw ms, pr): ` +
      results.map((r) => `${r.k} ${r.fps}/${r.low} c${r.cpu} d${r.draw} pr${r.pr}`).join(' · ') +
      ` · draws ${results[0].draws} tris ${results[0].tris}k · cpu top: ${top} · ${ua}`;
    const record = { v: 2, at: new Date().toISOString(), soak: SOAK, ua, results, cpuTop: top, url: location.search };
    window.__bench = { line, record };   // for Claude's headless check

    panel.innerHTML = ''; panel.style.pointerEvents = 'auto';
    const h = document.createElement('div'); h.textContent = 'Done. Tap Save (opens the review page and saves it), or Copy.';
    const pre = document.createElement('div'); pre.textContent = line;
    pre.style.cssText = 'margin:10px 0;font:12px ui-monospace,monospace;word-break:break-word;user-select:all;max-height:40vh;overflow:auto;';
    const btn = (label, fn) => {
      const b = document.createElement('button'); b.textContent = label;
      b.style.cssText = 'min-height:44px;margin:0 6px;padding:0 22px;border-radius:22px;border:1px solid #f0e6d0;background:none;color:#f0e6d0;font-size:16px;';
      b.onclick = () => fn(b); return b;
    };
    const save = btn('Save', () => { location.href = `${REVIEW}#perf=${encodeURIComponent(JSON.stringify(record))}`; });
    const copy = btn('Copy', (b) => navigator.clipboard?.writeText(line)
      .then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Select the line and copy'; }));
    panel.append(h, pre, save, copy);
  }

  return {
    // Called once per frame after the scene modules, with this frame's CPU timings from main.js.
    // Returns 'plain' when the plain renderer should draw instead of the film look.
    update(cpuMs, byModule) {
      const now = performance.now() / 1000, dt = last ? now - last : 0;   // real frame time, not the capped dt
      last = now;
      if (done || !ctx.started) return null;
      if (!compiled) { compiled = true; try { renderer.compile(scene, camera); } catch { /* best effort */ } }
      if (phase < 0) { phase = 0; clock = -SOAK; acc = fresh(); apply('all'); }
      clock += dt;
      const key = PHASES[phase][0];
      if (clock < 0) {
        panel.textContent = `Speed test v2: warming the phone up, ${Math.ceil(-clock)} s. Leave it still.`;
      } else {
        if (clock > SETTLE && dt > 0) {
          acc.frames.push(dt); acc.cpu.push(cpuMs);
          if (key === 'all') { n++; for (const k in byModule) cpuBy[k] = (cpuBy[k] || 0) + byModule[k]; }   // CPU split per part
        }
        if (clock >= SETTLE + MEASURE) {
          close(); phase++; clock = 0; acc = fresh();
          if (phase >= PHASES.length) { finish(); return null; }
          apply(PHASES[phase][0]);
        }
        panel.textContent = `Speed test v2, ${phase + 1} of ${PHASES.length}: ${PHASES[phase][1]}. Leave the phone still.`;
      }
      hide(PHASES[phase][0]);
      return PHASES[phase][0] === 'post' ? 'plain' : 'film';
    },
    // Called around the draw. Every SYNC_EVERY-th frame it forces the GPU to finish, so draw ms is real.
    timeDraw(drawFn) {
      if (done || !ctx.started || phase < 0 || clock < SETTLE) { drawFn(); return; }
      const sync = (++syncN % SYNC_EVERY) === 0;
      const t0 = performance.now();
      drawFn();
      if (!sync) return;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      acc.draw.push(performance.now() - t0);
      const info = renderer.info.render; acc.draws = info.calls; acc.tris = info.triangles;
    },
  };
}

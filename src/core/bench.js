// Phone speed test (?bench). One link, no reloads: the story freezes at its heaviest moment, then this
// switches one part off at a time, measures for 8 s each, and shows a single result line to copy.
// Claude-owned (core). Use: ?story&t=215&bench, tap start, put the phone down for ~80 s.
const PHASES = [
  ['all', 'Everything on'],
  ['beams', 'Light beams off'],
  ['flak', 'Flak outside off'],
  ['shadows', 'Shadow updates off'],
  ['post', 'Film look off'],
  ['pr', 'Slightly less sharp (1.5)'],
  ['all2', 'Everything on again'],
];

export function createBench(ctx, post) {
  const q = new URLSearchParams(location.search);
  if (!q.has('bench')) return null;
  const MEASURE = Number(q.get('bench')) || 8, SETTLE = 2;   // ?bench=2 = short run (Claude's headless check)
  const { renderer, scene, camera } = ctx;
  const basePr = renderer.getPixelRatio();
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;max-width:86vw;' +
    'padding:14px 18px;border-radius:12px;background:rgba(0,0,0,.78);color:#f0e6d0;font:15px/1.5 system-ui,sans-serif;text-align:center;';
  panel.textContent = 'Speed test: tap start, then put the phone down for about 80 seconds.';
  document.body.append(panel);

  let phase = -1, clock = 0, frames = [], results = [], done = false, last = 0;

  function apply(key) {
    renderer.shadowMap.autoUpdate = key !== 'shadows';
    const pr = key === 'pr' ? 1.5 : basePr;
    if (renderer.getPixelRatio() !== pr) { renderer.setPixelRatio(pr); post.setSize(innerWidth, innerHeight); }
  }
  // Re-applied every frame, after the scene modules (flak sets its own visibility each frame).
  function hide(key) {
    const b = ctx.plane?.getObjectByName('lightBeams'); if (b) b.visible = key !== 'beams';
    const f = scene.getObjectByName('flakFx'); if (f && key === 'flak') f.visible = false;
  }
  function finish() {
    done = true; apply('all');
    const line = results.map((r) => `${r.k}:${r.avg}/${r.low}`).join(' ');
    panel.innerHTML = '';
    const h = document.createElement('div'); h.textContent = 'Done. Tap Copy, then paste it in the review page note box.';
    const pre = document.createElement('div'); pre.textContent = line;
    pre.style.cssText = 'margin:10px 0;font:13px ui-monospace,monospace;word-break:break-all;user-select:all;';
    const btn = document.createElement('button'); btn.textContent = 'Copy';
    btn.style.cssText = 'min-height:44px;padding:0 26px;border-radius:22px;border:1px solid #f0e6d0;background:none;color:#f0e6d0;font-size:16px;';
    btn.onclick = () => navigator.clipboard?.writeText('Speed test (avg/low fps): ' + line + ' · ' + navigator.userAgent.match(/iPhone OS [\d_]+/)?.[0])
      .then(() => { btn.textContent = 'Copied'; }, () => { btn.textContent = 'Select the line and copy'; });
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    panel.append(h, pre, btn);
  }

  return {
    // Called once per frame after the scene modules; returns true when the plain renderer should draw.
    update() {
      const now = performance.now() / 1000, dt = last ? now - last : 0;   // real frame time, not the capped dt
      last = now;
      if (done || !ctx.started) return false;
      if (phase < 0) { phase = 0; clock = 0; frames = []; apply(PHASES[0][0]); }
      const key = PHASES[phase][0];
      clock += dt;
      if (clock > SETTLE && dt > 0) frames.push(dt);
      if (clock >= SETTLE + MEASURE) {
        const sorted = [...frames].sort((a, b) => b - a);
        const avg = Math.round(frames.length / frames.reduce((a, b) => a + b, 0));
        const low = Math.round(1 / sorted[Math.floor(sorted.length * 0.05)]);   // the slowest 5% of frames
        results.push({ k: key, avg, low });
        phase++; clock = 0; frames = [];
        if (phase >= PHASES.length) { finish(); return false; }
        apply(PHASES[phase][0]);
      }
      if (!done) panel.textContent = `Speed test ${phase + 1} of ${PHASES.length}: ${PHASES[phase][1]}. Leave the phone still.`;
      hide(PHASES[phase]?.[0]);
      return PHASES[phase]?.[0] === 'post';
    },
  };
}

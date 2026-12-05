// Automatic resolution (Claude, from the owner's ?bench result, 5 Dec): the iPhone holds 60 fps at pixel ratio 2 until
// it warms up, then halves to 30; at 1.5 it holds 60. So when the frame rate sags, step the pixel ratio down
// (2 → 1.75 → 1.5 → 1.25). Once per 30 s it tries one step back up and keeps it only if fps holds.
// Off with ?pr=… (fixed ratio) or during ?bench.
const ALL_STEPS = [2, 1.75, 1.5, 1.25];
const WINDOW = 2, LOW_FPS = 50, RETRY_AFTER = 30;

export function createAutoRes(ctx, post) {
  const q = new URLSearchParams(location.search);
  if (q.has('pr') || q.has('bench') || q.get('autores') === '0') return { update() {} };
  const { renderer } = ctx;
  const start = renderer.getPixelRatio();
  const STEPS = [start, ...ALL_STEPS.filter((s) => s < start - 1e-6)];   // never above the starting ratio
  if (STEPS.length < 2) return { update() {} };
  let level = 0;
  let frames = 0, time = 0, sinceChange = 0, failedUp = new Set(), triedUp = -1, last = 0;

  function set(i) {
    level = i; sinceChange = 0; frames = 0; time = 0;
    renderer.setPixelRatio(STEPS[i]);
    post.setSize(innerWidth, innerHeight);
  }

  return {
    update() {
      const now = performance.now() / 1000, dt = last ? now - last : 0;
      last = now;
      if (!ctx.started || dt <= 0 || dt > 0.5) return;   // skip loading hitches and background tabs
      frames++; time += dt; sinceChange += dt;
      if (time < WINDOW) return;
      const fps = frames / time;
      frames = 0; time = 0;
      if (fps < LOW_FPS && level < STEPS.length - 1 && sinceChange > WINDOW) {
        if (triedUp === level) failedUp.add(level);   // the last step up didn't hold: don't try it again
        triedUp = -1;
        set(level + 1);
      } else if (fps >= 58 && level > 0 && sinceChange > RETRY_AFTER && !failedUp.has(level - 1)) {
        triedUp = level - 1;
        set(level - 1);
      }
    },
  };
}

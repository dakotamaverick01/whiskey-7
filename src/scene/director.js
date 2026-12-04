// The story: about five minutes from the Channel crossing to the green light. Only runs with
// ?story in the address (free roam with the Look button stays the default until the owner signs off).
// Add &t=200 to jump ahead (seconds) when testing.
// It drives other modules through their small controls: ctx.lighting (look, jump lamp),
// ctx.motion (intensity, bumps) and its own captions and fade. Stage 5–6 add the stick standing,
// hooking up and shuffling to the door; the timings here are the skeleton they hang on.

// [time in seconds, what happens]. Times follow the real night loosely (reference/cabin-and-night.md).
const SCRIPT = [
  [0, { look: 'a', lamp: 'off', motion: 1, title: ['5 June 1944, 23:00', 'RAF Cottesmore → Drop Zone O, Normandy'] }],
  [14, { caption: 'Whiskey 7, lead aircraft of Serial 18. Five hundred feet over the Channel.' }],
  [32, { caption: 'Eighteen men of H Company, 505th Parachute Infantry, and their jumpmaster.' }],
  [80, { caption: 'Past the Channel Islands. Ahead, the Cotentin coast.' }],
  [105, { motion: 1.8, caption: 'Cloud. The formation loosens.' }],
  [135, { look: 'c', motion: 2.6, flak: true, caption: 'Flak.' }],
  [200, { look: 'b', lamp: 'red', caption: 'Red light. Four minutes.' }],
  [208, { command: 'STAND UP!' }],
  [216, { command: 'HOOK UP!' }],
  [224, { command: 'CHECK EQUIPMENT!' }],
  [234, { command: 'SOUND OFF FOR EQUIPMENT CHECK!' }],
  [238, { soundOff: true }],
  [252, { command: 'STAND IN THE DOOR!' }],
  [262, { lamp: 'green', command: 'GO!', motion: 2, flak: false, goToDoor: true }],
];
const END_AFTER = 40;        // seconds after the green light before the scene ends anyway

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  if (!params.has('story')) return { update() {} };

  const el = (css) => { const d = document.createElement('div'); d.style.cssText = css; document.body.append(d); return d; };
  const font = 'font-family:Georgia,serif;color:#d8d0bf;text-shadow:0 1px 6px #000;pointer-events:none;';
  const title = el(`position:fixed;left:0;right:0;top:22%;text-align:center;z-index:7;opacity:0;transition:opacity 2s;${font}`);
  const caption = el(`position:fixed;left:8%;right:8%;bottom:max(18px,env(safe-area-inset-bottom));text-align:center;z-index:7;font-size:16px;opacity:0;transition:opacity 1.2s;${font}`);
  const command = el(`position:fixed;left:0;right:0;top:40%;text-align:center;z-index:7;font:700 30px/1.1 Georgia,serif;letter-spacing:.06em;color:#f0e6d0;text-shadow:0 0 12px #000;opacity:0;transition:opacity .25s;pointer-events:none;`);
  const fade = el('position:fixed;inset:0;background:#000;z-index:8;opacity:0;transition:opacity 2.5s;pointer-events:none;');
  const end = el(`position:fixed;inset:0;z-index:9;display:none;align-items:center;justify-content:center;flex-direction:column;padding:8%;text-align:center;${font}font-size:17px;line-height:1.6;`);

  let t = Number(params.get('t')) || 0, next = 0, timers = [];
  let flak = false, flakIn = 2, greenAt = null, ended = false;
  const later = (sec, fn) => timers.push([t + sec, fn]);

  const show = (node, text, seconds) => {
    node.textContent = text; node.style.opacity = '1';
    if (seconds) later(seconds, () => { node.style.opacity = '0'; });
  };

  function run(step) {
    if (step.look) ctx.lighting?.setLook(step.look);
    if (step.lamp) ctx.lighting?.setJumpLight(step.lamp);
    if (step.motion !== undefined && ctx.motion) ctx.motion.intensity = step.motion;
    if (step.flak !== undefined) flak = step.flak;
    if (step.title) {
      title.innerHTML = '';
      const a = document.createElement('div'); a.textContent = step.title[0]; a.style.cssText = 'font-size:24px;letter-spacing:.08em;';
      const b = document.createElement('div'); b.textContent = step.title[1]; b.style.cssText = 'font-size:14px;opacity:.75;margin-top:6px;';
      title.append(a, b); title.style.opacity = '1';
      later(9, () => { title.style.opacity = '0'; });
    }
    if (step.caption) show(caption, step.caption, 8);
    if (step.command) { show(command, step.command, 3); ctx.motion?.bump(0.3); }
    if (step.soundOff) {
      // Sound-off runs from the back of the stick forward; you are in it.
      const calls = ['Eighteen OK!', 'Seventeen OK!', 'Sixteen OK!', '…', 'Three OK!', 'Two OK!', 'One OK!', 'Stick OK!'];
      calls.forEach((c, i) => later(i * 1.3, () => show(command, c, 1.1)));
    }
    if (step.goToDoor) { greenAt = t; later(3.5, () => show(caption, 'Go to the door.', 10)); }
  }

  function finish() {
    if (ended) return;
    ended = true;
    ctx.motion?.bump(3);
    fade.style.transition = 'opacity .6s';
    fade.style.opacity = '1';
    const s = ctx.sound?.context;
    if (s) setTimeout(() => s.suspend?.(), 2600);
    setTimeout(() => {
      end.innerHTML = '';
      const lines = [
        'Whiskey 7 dropped its stick over Drop Zone O, near Sainte-Mère-Église, at about 01:40 on 6 June 1944.',
        'The aircraft still flies today with the National Warplane Museum in Geneseo, New York.',
        'The men in this scene are fictional. The night was not.',
      ];
      for (const l of lines) { const p = document.createElement('p'); p.textContent = l; p.style.margin = '.5em 0'; end.append(p); }
      end.style.display = 'flex';
    }, 1800);
  }

  // Skipping ahead (?t=…): apply every step already passed, quietly.
  while (next < SCRIPT.length && SCRIPT[next][0] < t) {
    const step = { ...SCRIPT[next][1] };
    delete step.caption; delete step.command; delete step.title; delete step.soundOff;
    run(step); next++;
  }

  return {
    update(dt) {
      if (!ctx.started || ended) return;
      t += dt;
      while (next < SCRIPT.length && SCRIPT[next][0] <= t) run(SCRIPT[next++][1]);
      timers = timers.filter(([at, fn]) => (at <= t ? (fn(), false) : true));

      if (flak) {                      // random jolts while the flak is up; the looks make the flashes
        flakIn -= dt;
        if (flakIn <= 0) { ctx.motion?.bump(0.4 + Math.random() * 1.2); flakIn = 1.5 + Math.random() * 4; }
      }
      if (greenAt !== null) {
        const door = ctx.cabin.doorPos, cam = ctx.camera.position;
        if (Math.hypot(cam.x - door.x, cam.z - door.z) < 1.0 || t - greenAt > END_AFTER) finish();
      }
    },
  };
}

// The story: about five minutes from the Channel crossing to the green light. Only runs with
// ?story in the address (free roam with the Look button stays the default until the owner signs off).
// Add &t=200 to jump ahead (seconds) when testing.
// It drives other modules through their small controls: ctx.lighting (look, jump lamp),
// ctx.motion (intensity, bumps) and its own captions and fade. Stage 5–6 add the stick standing,
// hooking up and shuffling to the door; the timings here are the skeleton they hang on.

// [time in seconds, what happens]. Times follow the real night loosely (reference/cabin-and-night.md).
import { buildCreditsBlock } from './story-ui.js';

const SCRIPT = [
  [0, { look: 'a', lamp: 'off', motion: 1, title: ['5 June 1944, 23:00', 'RAF Cottesmore → Drop Zone O, Normandy'] }],
  [14, { caption: 'Whiskey 7, lead aircraft of Serial 18. Five hundred feet over the Channel.' }],
  [32, { caption: 'Eighteen men of H Company, 505th Parachute Infantry, and their jumpmaster.' }],
  [80, { coast: 128, caption: 'Past the Channel Islands. Ahead, the Cotentin coast.' }],
  [105, { motion: 1.8, caption: 'Cloud. The formation loosens.' }],
  [135, { look: 'c', motion: 2.6, flak: true, caption: 'Flak.' }],
  [200, { look: 'b', lamp: 'red', caption: 'Red light. Four minutes.' }],
  [204, { command: 'STAND UP!', standUp: true }],
  [216, { command: 'HOOK UP!' }],
  [218, { task: ['Hook up', 'Your static line snaps onto the anchor cable.'] }],
  [226, { command: 'CHECK EQUIPMENT!' }],
  [228, { task: ['Check the man in front', 'His static line runs clear over his shoulder. You slap his pack.'] }],
  [238, { command: 'SOUND OFF FOR EQUIPMENT CHECK!' }],
  [241, { soundOff: true }],
  [248, { command: 'STAND IN THE DOOR!' }],
  [264, { lamp: 'green', command: 'GO!', motion: 2, flak: false, goToDoor: true }],
];
const END_AFTER = 50;        // seconds after the green light before the scene ends anyway

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  if (!params.has('story')) return { update() {} };

  const el = (css) => { const d = document.createElement('div'); d.style.cssText = css; document.body.append(d); return d; };
  const font = 'font-family:Georgia,serif;color:#d8d0bf;text-shadow:0 1px 6px #000;pointer-events:none;';
  const title = el(`position:fixed;left:0;right:0;top:22%;text-align:center;z-index:7;opacity:0;transition:opacity 2s;${font}`);
  const caption = el(`position:fixed;left:8%;right:8%;bottom:max(18px,env(safe-area-inset-bottom));text-align:center;z-index:7;font-size:16px;opacity:0;transition:opacity 1.2s;${font}`);
  const command = el(`position:fixed;left:0;right:0;top:40%;text-align:center;z-index:7;font:700 30px/1.1 Georgia,serif;letter-spacing:.06em;color:#f0e6d0;text-shadow:0 0 12px #000;opacity:0;transition:opacity .25s;pointer-events:none;`);
  const taskBtn = document.createElement('button');
  taskBtn.type = 'button';
  taskBtn.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:max(58px,calc(env(safe-area-inset-bottom) + 46px));z-index:7;' +
    'min-height:48px;padding:0 22px;border-radius:24px;border:1px solid rgba(240,230,208,.6);background:rgba(0,0,0,.55);' +
    'color:#f0e6d0;font:17px Georgia,serif;display:none;touch-action:manipulation;';
  taskBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.append(taskBtn);
  const fade = el('position:fixed;inset:0;background:#000;z-index:8;opacity:0;transition:opacity 2.5s;pointer-events:none;');
  const end = document.createElement('div');
  end.id = 'end-card';
  end.className = 'w7-card';
  end.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.append(end);

  const bench = params.has('bench');
  let t = Number(params.get('t')) || 0, next = 0, timers = [];
  let task = null;                         // { done, expires } while a tap prompt is showing
  const bounds = ctx.cabin.walkBounds, openMaxZ = bounds.maxZ;
  let following = false;                   // true once the stick stands: you stay behind the last man
  let flak = false, flakIn = 2, greenAt = null, ended = false;
  const later = (sec, fn) => timers.push([t + sec, fn]);
  // Read-only story clock for other modules (session 29: sound bed, exit): t, jump light, ended.
  let lamp = 'off';
  ctx.story = { get t() { return t; }, get lamp() { return lamp; }, get greenAt() { return greenAt; }, get ended() { return ended; } };

  const show = (node, text, seconds) => {
    node.textContent = text; node.style.opacity = '1';
    if (seconds) later(seconds, () => { node.style.opacity = '0'; });
  };

  // A small job for you: a button to tap. If you don't, the story carries on after a few seconds.
  function offerTask(label, response, onDone, seconds = 7) {
    taskBtn.textContent = label; taskBtn.style.display = 'block';
    const done = (tapped) => {
      if (!task) return;
      task = null; taskBtn.style.display = 'none';
      if (tapped && response) show(caption, response, 5);
      onDone?.(tapped);
    };
    task = { done, expires: t + seconds };
    taskBtn.onclick = () => { ctx.motion?.bump(0.15); done(true); };
  }

  function soundOff() {
    // Sound-off runs from the back of the stick forward, and you are the back: you start it.
    const calls = ['Nineteen OK!', 'Eighteen OK!', 'Seventeen OK!', '…', 'Three OK!', 'Two OK!', 'One OK!', 'Stick OK!'];
    offerTask('Sound off: "Twenty OK!"', null, (tapped) => {
      if (tapped) show(command, 'TWENTY OK!', 1.1);
      calls.forEach((c, i) => later(0.65 + i * 0.65, () => show(command, c, 1.0)));
    }, 4);
  }

  function run(step) {
    if (step.look) ctx.lighting?.setLook(step.look);
    if (step.coast) ctx.coast?.cross(step.coast - t);   // land slides in under us (outside-land.js)
    if (step.lamp) { lamp = step.lamp; ctx.lighting?.setJumpLight(step.lamp); }
    if (step.motion !== undefined && ctx.motion) ctx.motion.intensity = step.motion;
    if (step.flak !== undefined) { flak = step.flak; ctx.flakFx?.setActive(flak); }
    if (step.title) {
      title.innerHTML = '';
      const a = document.createElement('div'); a.textContent = step.title[0]; a.style.cssText = 'font-size:24px;letter-spacing:.08em;';
      const b = document.createElement('div'); b.textContent = step.title[1]; b.style.cssText = 'font-size:14px;opacity:.75;margin-top:6px;';
      title.append(a, b); title.style.opacity = '1';
      later(9, () => { title.style.opacity = '0'; });
    }
    if (step.caption) show(caption, step.caption, 8);
    if (step.command) { show(command, step.command, 3); ctx.motion?.bump(0.3); }
    if (step.standUp) { ctx.stick?.standUp?.(); following = true; }
    if (step.task) offerTask(step.task[0], step.task[1]);
    if (step.soundOff) soundOff();
    if (step.goToDoor) { greenAt = t; ctx.stick?.go?.(); later(3, () => show(caption, 'Follow the stick to the door.', 10)); }
  }

  function finish() {
    if (ended) return;
    ended = true;
    const d = ctx.exitCam?.start ? Math.max(0, Number(ctx.exitCam.start()) || 0) : 0;
    const beginFade = () => {
      ctx.motion?.bump(3);
      fade.style.transition = 'opacity .6s';
      fade.style.opacity = '1';
      const s = ctx.sound?.context;
      if (s) setTimeout(() => s.suspend?.(), 2600);
      setTimeout(() => {
        end.innerHTML = '';
        const inner = document.createElement('div');
        inner.className = 'w7-card-inner';

        const history = document.createElement('div');
        history.className = 'w7-history';
        const lines = [
          'Whiskey 7 dropped its stick over Drop Zone O, near Sainte-Mère-Église, at about 01:40 on 6 June 1944.',
          'The aircraft still flies today with the National Warplane Museum in Geneseo, New York.',
          'The men in this scene are fictional. The night was not.',
        ];
        for (const l of lines) { const p = document.createElement('p'); p.textContent = l; history.append(p); }

        const rule = document.createElement('hr');
        rule.className = 'rule';

        const actions = document.createElement('div');
        actions.className = 'w7-actions';
        const again = document.createElement('a');
        again.className = 'w7-btn';
        again.href = location.pathname;
        again.textContent = 'Ride again';
        const free = document.createElement('a');
        free.className = 'w7-btn w7-btn-muted';
        free.href = `${location.pathname}?free`;
        free.textContent = 'Free roam';
        actions.append(again, free);

        inner.append(history, rule, buildCreditsBlock(), actions);
        end.append(inner);
        end.scrollTop = 0;
        end.classList.add('open');
      }, 1800);
    };
    if (d > 0) setTimeout(beginFade, d * 1000);
    else beginFade();
  }

  // Skipping ahead (?t=…): apply every step already passed, quietly.
  while (next < SCRIPT.length && SCRIPT[next][0] < t) {
    const step = { ...SCRIPT[next][1] };
    delete step.caption; delete step.command; delete step.title; delete step.soundOff; delete step.task;
    run(step); next++;
  }

  return {
    update(dt) {
      if (!ctx.started || ended) return;
      if (!bench) t += dt;               // ?bench freezes the story for the speed test
      while (next < SCRIPT.length && SCRIPT[next][0] <= t) run(SCRIPT[next++][1]);
      timers = timers.filter(([at, fn]) => (at <= t ? (fn(), false) : true));

      if (flak) {                      // random jolts while the flak is up; the looks make the flashes
        flakIn -= dt;
        if (flakIn <= 0) {
          const k = 0.4 + Math.random() * 1.2;
          const near = Math.max(0, Math.min(1, (k - 0.4) / 1.2));
          const pan = (Math.random() * 2 - 1) * 0.8;
          const delay = near > 0.7 ? Math.random() * 0.08 : 0.15 + (1 - near) * 0.25 * (0.6 + Math.random() * 0.4);
          timers.push([t + delay, () => ctx.motion?.bump(k, { near, pan })]);   // the jolt lands with the sound, after the flash (Claude, 056 review)
          ctx.sound?.thump?.(k, delay, pan);
          ctx.flakFx?.burst(k, pan);                // the visible burst outside (flak.js, NEON-004)
          if (Math.random() < 0.4) ctx.sound?.thump?.(k * 0.5, 0.3 + Math.random() * 0.5, (Math.random() * 2 - 1) * 0.8);   // a second, further off
          flakIn = 1.5 + Math.random() * 4;
        }
      }
      if (task && t >= task.expires) task.done(false);

      // While the stick is standing you're the last man: you can't walk through the line.
      if (following) {
        const left = ctx.stick?.remaining?.() ?? 0;
        const target = left > 0 ? Math.min(openMaxZ, ctx.stick.lastZ() - 0.45) : openMaxZ;
        if (left === 0) bounds.minX = -0.65;          // the line is gone: you can step right up to the door
        bounds.maxZ += (target - bounds.maxZ) * Math.min(1, dt * 2.5);
        if (bounds.maxZ < bounds.minZ) bounds.maxZ = bounds.minZ;
      }

      if (greenAt !== null) {
        const door = ctx.cabin.doorPos, cam = ctx.camera.position;
        const clear = (ctx.stick?.remaining?.() ?? 0) === 0;
        if ((clear && Math.hypot(cam.x - door.x, cam.z - door.z) < 1.2) || t - greenAt > END_AFTER) finish();
      }
    },
  };
}

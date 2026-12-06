// Clip lab overlay UI (?animlab): bottom thumb-sized bar (>= 44 px buttons),
// clip picker drawer, play/pause, loop, speed 1x/0.5x/0.25x, Next crossfade, cam presets,
// and TEST RIG badge when running on the Quaternius fallback mesh.

const SPEEDS = [1, 0.5, 0.25];

function stopTouch(el) {
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
}

function makeBtn(label, title) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  if (title) b.title = title;
  b.style.cssText =
    'min-height:44px;min-width:44px;padding:0 11px;border-radius:8px;' +
    'border:1px solid rgba(232,226,213,.28);background:rgba(16,20,26,.82);' +
    'color:#ebe4d5;font:600 13px/1.1 system-ui,-apple-system,sans-serif;' +
    'touch-action:manipulation;cursor:pointer;white-space:nowrap;flex-shrink:0;';
  return b;
}

export function createLabUI(handlers) {
  const root = document.createElement('div');
  root.id = 'w7-animlab-ui';
  root.style.cssText =
    'position:fixed;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));z-index:20;' +
    'display:flex;flex-direction:column;gap:6px;pointer-events:none;font-family:system-ui,-apple-system,sans-serif;';

  // TEST RIG badge (top-right, hidden unless fallback rig is loaded).
  const badge = document.createElement('div');
  badge.id = 'w7-test-rig-badge';
  badge.textContent = 'TEST RIG';
  badge.style.cssText =
    'position:fixed;top:max(6px,env(safe-area-inset-top));right:8px;z-index:20;display:none;' +
    'padding:4px 9px;border-radius:5px;background:rgba(180,105,16,.88);color:#fff7e6;' +
    'border:1px solid rgba(255,220,140,.55);font:700 11px/1.2 ui-monospace,Menlo,monospace;' +
    'letter-spacing:.08em;pointer-events:none;';
  document.body.appendChild(badge);

  // Sequence status pill (shown above bar when &seq= is active).
  const seqBanner = document.createElement('div');
  seqBanner.style.cssText =
    'display:none;align-self:flex-start;padding:4px 9px;border-radius:6px;' +
    'background:rgba(12,16,22,.82);border:1px solid rgba(232,226,213,.22);' +
    'color:#d8cfa8;font:12px/1.25 ui-monospace,Menlo,monospace;pointer-events:auto;';
  stopTouch(seqBanner);

  // Clip picker drawer (opens above the bottom bar).
  const drawer = document.createElement('div');
  drawer.id = 'w7-clip-drawer';
  drawer.style.cssText =
    'display:none;flex-direction:column;gap:4px;max-height:52vh;overflow-y:auto;' +
    'padding:8px;border-radius:10px;background:rgba(10,13,18,.92);' +
    'border:1px solid rgba(232,226,213,.28);pointer-events:auto;-webkit-overflow-scrolling:touch;';
  stopTouch(drawer);

  // Bottom control bar.
  const bar = document.createElement('div');
  bar.style.cssText =
    'display:flex;align-items:center;gap:6px;overflow-x:auto;padding:6px;' +
    'border-radius:11px;background:rgba(8,10,14,.78);border:1px solid rgba(232,226,213,.22);' +
    'pointer-events:auto;backdrop-filter:blur(6px);';
  stopTouch(bar);

  const pickBtn = makeBtn('Clips ▾', 'Open clip picker');
  pickBtn.style.cssText += 'flex:1 1 auto;min-width:128px;text-align:left;overflow:hidden;text-overflow:ellipsis;';
  const playBtn = makeBtn('⏸', 'Play / Pause');
  const loopBtn = makeBtn('Loop: ON', 'Toggle loop');
  const speedBtn = makeBtn('1×', 'Playback speed');
  const nextBtn = makeBtn('Next ⏭', 'Crossfade to next clip');
  const sideBtn = makeBtn('Side', 'Side camera preset');
  const frontBtn = makeBtn('Front', 'Front camera preset');

  bar.append(pickBtn, playBtn, loopBtn, speedBtn, nextBtn, sideBtn, frontBtn);
  root.append(seqBanner, drawer, bar);
  document.body.appendChild(root);

  let drawerOpen = false;
  let speedIdx = 0;
  let playing = true;
  let looping = true;
  let clipEntries = [];
  let activeIndex = 0;

  function setDrawer(open) {
    drawerOpen = open;
    drawer.style.display = open ? 'flex' : 'none';
    updatePickLabel();
  }

  function updatePickLabel() {
    const entry = clipEntries[activeIndex];
    const name = entry ? entry.name : 'Loading…';
    pickBtn.textContent = `${name} ${drawerOpen ? '▴' : '▾'}`;
  }

  function renderDrawer() {
    drawer.innerHTML = '';
    const hdr = document.createElement('div');
    hdr.textContent = `Clips (${clipEntries.length})`;
    hdr.style.cssText = 'font:700 11px/1.2 ui-monospace,Menlo,monospace;color:#a8b2be;padding:2px 4px 4px;';
    drawer.appendChild(hdr);

    clipEntries.forEach((entry, i) => {
      const row = document.createElement('button');
      row.type = 'button';
      const active = i === activeIndex;
      row.style.cssText =
        'min-height:44px;width:100%;padding:6px 10px;border-radius:7px;text-align:left;' +
        'display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;' +
        `border:1px solid ${active ? 'rgba(159,232,140,.7)' : 'rgba(232,226,213,.16)'};` +
        `background:${active ? 'rgba(54,84,48,.55)' : 'rgba(22,27,34,.75)'};` +
        'color:#ebe4d5;font:13px/1.25 system-ui,-apple-system,sans-serif;touch-action:manipulation;';

      const left = document.createElement('span');
      left.style.cssText = 'font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      left.textContent = entry.name;

      const right = document.createElement('span');
      right.style.cssText = 'font:11px/1.2 ui-monospace,Menlo,monospace;color:#b5bec9;white-space:nowrap;';
      const dur = entry.seconds ?? entry.clip?.duration ?? 0;
      const tag = entry.loop ? 'loop' : 'once';
      right.textContent = `${dur.toFixed(1)}s · ${tag}`;

      row.append(left, right);
      row.addEventListener('click', () => {
        handlers.onSelectClip?.(i);
        setDrawer(false);
      });
      drawer.appendChild(row);
    });
  }

  pickBtn.addEventListener('click', () => setDrawer(!drawerOpen));
  playBtn.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? '⏸' : '▶';
    handlers.onPlayPause?.(playing);
  });
  loopBtn.addEventListener('click', () => {
    looping = !looping;
    loopBtn.textContent = looping ? 'Loop: ON' : 'Loop: OFF';
    loopBtn.style.borderColor = looping ? 'rgba(159,232,140,.55)' : 'rgba(232,226,213,.22)';
    handlers.onLoopToggle?.(looping);
  });
  speedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % SPEEDS.length;
    const s = SPEEDS[speedIdx];
    speedBtn.textContent = `${s}×`;
    handlers.onSpeedChange?.(s);
  });
  nextBtn.addEventListener('click', () => handlers.onNext?.());
  sideBtn.addEventListener('click', () => handlers.onCamPreset?.('side'));
  frontBtn.addEventListener('click', () => handlers.onCamPreset?.('front'));

  return {
    setTestRig(isTest) {
      badge.style.display = isTest ? 'block' : 'none';
    },
    setClips(entries, currentIdx = 0) {
      clipEntries = entries;
      activeIndex = currentIdx;
      updatePickLabel();
      renderDrawer();
    },
    setActiveClip(idx) {
      activeIndex = idx;
      updatePickLabel();
      if (drawerOpen) renderDrawer();
    },
    setPlaying(p) {
      playing = p;
      playBtn.textContent = playing ? '⏸' : '▶';
    },
    setLooping(l) {
      looping = l;
      loopBtn.textContent = looping ? 'Loop: ON' : 'Loop: OFF';
    },
    setSequenceStatus(text) {
      if (!text) { seqBanner.style.display = 'none'; return; }
      seqBanner.textContent = text;
      seqBanner.style.display = 'block';
    },
    openPicker() { setDrawer(true); },
  };
}

export function createMenReadout() {
  if (new URLSearchParams(location.search).get('perf') === '0') return { set() {} };
  let el = document.getElementById('w7-men-perf');
  if (!el) {
    el = document.createElement('div');
    el.id = 'w7-men-perf';
    el.style.cssText =
      'position:fixed;top:calc(env(safe-area-inset-top, 0px) + 42px);left:8px;z-index:5;' +
      'font:11px/1.35 ui-monospace,Menlo,monospace;color:#9f9;background:rgba(0,0,0,.45);' +
      'padding:3px 6px;border-radius:4px;white-space:pre;pointer-events:none;';
    document.body.appendChild(el);
  }
  return { set(text) { el.textContent = text; } };
}

export function showTestRigBadge() {
  let badge = document.getElementById('w7-test-rig-badge');
  if (!badge) {
    badge = document.createElement('div');
    badge.id = 'w7-test-rig-badge';
    badge.textContent = 'TEST RIG';
    badge.style.cssText =
      'position:fixed;top:max(6px,env(safe-area-inset-top));right:8px;z-index:20;' +
      'padding:4px 9px;border-radius:5px;background:rgba(180,105,16,.88);color:#fff7e6;' +
      'border:1px solid rgba(255,220,140,.55);font:700 11px/1.2 ui-monospace,Menlo,monospace;' +
      'letter-spacing:.08em;pointer-events:none;';
    document.body.appendChild(badge);
  }
  badge.style.display = 'block';
}

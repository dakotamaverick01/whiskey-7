// src/scene/looks.js — the three look presets (NEON-001) and the button that switches them.
// Neon's reply was cut off before this file; written by Claude to match Neon's lighting.js.
// Colours are hex numbers; intensities are Three.js physical units.

const FLASH = {
  initialDelay: 2.5,
  minInterval: 4,
  maxInterval: 8,
  flakChance: 0.7,
  flak: {          // short orange-white burst, sometimes a second pop
    minDur: 0.5, maxDur: 0.9,
    moonColor: 0xffc890, moonBoost: 5.0,
    doorFillColor: 0xffb070, doorFillBoost: 9.0,
    hemiColor: 0x6a5040, hemiBoost: 0.6,
    glassColor: 0xffd0a0, doorColor: 0xe0a070,
    fogColor: 0x3a2a20, bgColor: 0x2a1c14,
  },
  searchlight: {   // slower cold sweep along the fuselage
    minDur: 1.4, maxDur: 2.4,
    moonColor: 0xd8e6ff, moonBoost: 3.0,
    doorFillColor: 0xc8dcff, doorFillBoost: 5.0,
    hemiColor: 0x405070, hemiBoost: 0.3,
    glassColor: 0xc0d4f0, doorColor: 0x8aa0c8,
    fogColor: 0x1c2638, bgColor: 0x182234,
  },
};

const DOOR_FILL = { offset: [0.7, 0.1, 0.0], attachToDoor: true, distance: 6, decay: 1.8 };

export const LOOKS = {
  a: {
    id: 'a', name: 'Moonlight',
    exposure: 1.3,
    background: 0x0a1220,
    fog: { color: 0x0a1220, density: 0.04 },
    hemi: { sky: 0x5a74a0, ground: 0x0c0e14, intensity: 2.6 },
    moon: { color: 0xb4cdf2, intensity: 1.1, pos: [-6, 5, 1.5], target: [0, 0.5, 0] },
    doorFill: { ...DOOR_FILL, color: 0x9cbbe8, intensity: 3.5 },
    red: { color: 0xff2a18, intensity: 0.6, distance: 3.5, decay: 2, flicker: 0.04 },
    materials: { skin: 0x707868, metal: 0x5c6258, wood: 0x3a3c36, glass: 0x2c3c58, door: 0x8aa0c0, redLamp: 0xff3a24 },
    flash: null,
  },
  b: {
    id: 'b', name: 'Red light',
    exposure: 1.0,
    background: 0x060810,
    fog: { color: 0x140506, density: 0.05 },
    hemi: { sky: 0x3a3048, ground: 0x050303, intensity: 0.45 },
    moon: { color: 0x8aa4d0, intensity: 0.35, pos: [-6, 5, 1.5], target: [0, 0.5, 0] },
    doorFill: { ...DOOR_FILL, color: 0x7c98c8, intensity: 1.0 },
    red: { color: 0xff2412, intensity: 6, distance: 14, decay: 1.3, flicker: 0.06 },
    materials: { skin: 0x6c6a5e, metal: 0x585650, wood: 0x34322c, glass: 0x1c2638, door: 0x5a6c88, redLamp: 0xff4030 },
    flash: null,
  },
  c: {
    id: 'c', name: 'Blackout',
    exposure: 1.0,
    background: 0x020306,
    fog: { color: 0x020306, density: 0.06 },
    hemi: { sky: 0x1a2232, ground: 0x020203, intensity: 0.25 },
    moon: { color: 0x7088b0, intensity: 0.15, pos: [-6, 5, 1.5], target: [0, 0.5, 0] },
    doorFill: { ...DOOR_FILL, color: 0x506890, intensity: 0.35 },
    red: { color: 0xff2412, intensity: 0.35, distance: 3, decay: 2, flicker: 0.05 },
    materials: { skin: 0x646a5c, metal: 0x50544c, wood: 0x30302a, glass: 0x101828, door: 0x283448, redLamp: 0xc02818 },
    flash: FLASH,
  },
};

export function getInitialLookId() {
  const q = new URLSearchParams(location.search).get('look');
  return q && LOOKS[q.toLowerCase()] ? q.toLowerCase() : 'a';
}

// Bottom-right button that cycles A → B → C. Calls onChange(id) on every tap.
export function createLookSwitcher(initialId, onChange) {
  const ids = Object.keys(LOOKS);
  let i = Math.max(0, ids.indexOf(initialId));

  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));' +
    'z-index:6;display:flex;flex-direction:column;align-items:flex-end;gap:3px;font:12px/1.2 ui-monospace,Menlo,monospace;';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.style.cssText = 'min-width:96px;min-height:44px;padding:0 12px;border-radius:6px;border:1px solid rgba(255,255,255,.3);' +
    'background:rgba(0,0,0,.45);color:#ddd;font:inherit;font-size:14px;touch-action:manipulation;';
  const label = document.createElement('div');
  label.style.cssText = 'color:rgba(255,255,255,.6);';
  wrap.append(btn, label);
  document.body.append(wrap);

  const show = () => {
    const look = LOOKS[ids[i]];
    btn.textContent = `Look ${look.id.toUpperCase()} ▸`;
    label.textContent = look.name;
  };
  // Stop the tap reaching the canvas, so it isn't taken as a look-around drag.
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', () => {
    i = (i + 1) % ids.length;
    show();
    onChange(ids[i]);
    const url = new URL(location.href);
    url.searchParams.set('look', ids[i]);
    history.replaceState(null, '', url);
  });
  show();
  return wrap;
}

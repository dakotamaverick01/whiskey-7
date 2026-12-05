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
    moonColor: 0xffa858, moonBoost: 2.6,
    doorFillColor: 0xff9444, doorFillBoost: 2.8,
    hemiColor: 0x5c3e2c, hemiBoost: 0.30,
    glassColor: 0xffc088, doorColor: 0xc88450,
    fogColor: 0x2e1e14, bgColor: 0x20140c,
  },
  searchlight: {   // slower cold sweep along the fuselage
    minDur: 1.4, maxDur: 2.4,
    moonColor: 0xbcd4fa, moonBoost: 1.5,
    doorFillColor: 0xa8c4f4, doorFillBoost: 1.7,
    hemiColor: 0x304260, hemiBoost: 0.18,
    glassColor: 0xa8c2e8, doorColor: 0x6e88b4,
    fogColor: 0x141d2c, bgColor: 0x101826,
  },
};

const DOOR_FILL = { offset: [0.35, 0.05, 0], attachToDoor: true, distance: 2.2, decay: 2.0 };
const RIM_POS = [-2.2, 9.5, 0.8];
const RIM_TARGET = [0, 1.1, 0];

export const LOOKS = {
  a: {
    id: 'a', name: 'Moonlight',
    exposure: 1.16,
    background: 0x050912,
    fog: { color: 0x050912, density: 0.032 },
    hemi: { sky: 0x425c86, ground: 0x16100a, intensity: 0.28 },
    moon: { color: 0xc0dcff, intensity: 8.2, pos: RIM_POS, target: RIM_TARGET },
    doorFill: { ...DOOR_FILL, color: 0x7ca4dc, intensity: 0.30 },
    red: { color: 0xff2816, intensity: 0.07, distance: 1.35, decay: 2, flicker: 0.04 },
    lamps: { color: 0xe69e56, bulb: 0xe8a862, intensity: 2.85, distance: 3.10, decay: 1.40, angle: 0.96, penumbra: 0.65 },
    materials: { skin: 0x707868, metal: 0x5c6258, wood: 0x242622, glass: 0x2c3c58, door: 0x8aa0c0, redLamp: 0xff3a24 },
    flash: null,
  },
  b: {
    id: 'b', name: 'Red light',
    exposure: 1.26,
    background: 0x04050a,
    fog: { color: 0x0e0304, density: 0.034 },
    hemi: { sky: 0x5c1c18, ground: 0x300806, intensity: 0.44 },
    moon: { color: 0xff3e28, intensity: 12.2, pos: RIM_POS, target: RIM_TARGET },
    doorFill: { ...DOOR_FILL, color: 0x5c7498, intensity: 0.12 },
    red: { color: 0xff2210, intensity: 0.08, distance: 1.3, decay: 2, flicker: 0.06 },
    lamps: { color: 0xf2321a, bulb: 0xf44428, intensity: 8.20, distance: 3.35, decay: 1.30, angle: 0.98, penumbra: 0.65 },
    materials: { skin: 0x6c6a5e, metal: 0x585650, wood: 0x201e1c, glass: 0x1c2638, door: 0x5a6c88, redLamp: 0xff4030 },
    flash: null,
  },
  c: {
    id: 'c', name: 'Blackout',
    exposure: 1.18,
    background: 0x020306,
    fog: { color: 0x020306, density: 0.034 },
    hemi: { sky: 0x3c547e, ground: 0x0c1220, intensity: 0.30 },
    moon: { color: 0xa4caff, intensity: 8.2, pos: RIM_POS, target: RIM_TARGET },
    doorFill: { ...DOOR_FILL, color: 0x4c6894, intensity: 0.20 },
    red: { color: 0xff2412, intensity: 0.06, distance: 1.3, decay: 2, flicker: 0.05 },
    lamps: { color: 0x86ace2, bulb: 0x90aed8, intensity: 3.60, distance: 3.10, decay: 1.40, angle: 0.96, penumbra: 0.65 },
    materials: { skin: 0x646a5c, metal: 0x50544c, wood: 0x1e201e, glass: 0x101828, door: 0x283448, redLamp: 0xc02818 },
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

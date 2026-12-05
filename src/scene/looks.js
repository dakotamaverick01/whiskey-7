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
  searchlight: {   // slower cold sweep along the fuselage (focused shafts + patch only; no cabin-wide boost)
    minDur: 1.4, maxDur: 2.4,
    moonColor: 0xbcd4fa, moonBoost: 0,
    doorFillColor: 0xa8c4f4, doorFillBoost: 0,
    hemiColor: 0x304260, hemiBoost: 0,
    glassColor: 0xa8c2e8, doorColor: 0x6e88b4,
    fogColor: 0x141d2c, bgColor: 0x101826,
  },
};

const DOOR_FILL = { offset: [0.42, 0.15, 0.15], attachToDoor: true, distance: 4.2, decay: 1.5 };
const RIM_POS = [-1.6, 8.5, 1.8];
const RIM_TARGET = [0, 1.1, 0];

// rearFill ×4.5 (Claude, 5 Dec, the owner r17: the tail behind the door read black until you walked up to it).
// Steady night outside across all looks (NEON-009): dark moonlit sky, no twilight.
// Hemi ground is cold floor-bounce so the ceiling & upper walls read as dark, never flat black.
const NIGHT = {
  exposure: 1.14,
  background: 0x03050a,
  fog: { color: 0x050810, density: 0.026 },
  hemi: { sky: 0x3a5076, ground: 0x182234, intensity: 0.42 },
  moon: { color: 0x86a8dc, intensity: 2.5, pos: RIM_POS, target: RIM_TARGET },
};
const NIGHT_SKY = { glass: 0x101828, door: 0x283448 };

export const LOOKS = {
  a: {
    id: 'a', name: 'Moonlight',
    ...NIGHT,
    doorFill: { ...DOOR_FILL, color: 0x7ca4dc, intensity: 0.90 },
    rearFill: { color: 0x4c6894, intensity: 1.90 },
    red: { color: 0xff2816, intensity: 0.08, distance: 1.4, decay: 2, flicker: 0.04 },
    lamps: { color: 0xe29c58, bulb: 0xe8a862, intensity: 0.80, distance: 3.80, decay: 1.80 },
    materials: { skin: 0x707868, metal: 0x5c6258, wood: 0x3a3c36, ...NIGHT_SKY, redLamp: 0xff3a24 },
    flash: null,
  },
  b: {
    id: 'b', name: 'Red light',
    ...NIGHT,
    hemi: { sky: 0x363c50, ground: 0x1c161c, intensity: 0.38 },
    moon: { color: 0x5876a4, intensity: 0.45, pos: RIM_POS, target: RIM_TARGET },
    doorFill: { ...DOOR_FILL, color: 0x5c78a4, intensity: 0.55 },
    rearFill: { color: 0x485e82, intensity: 1.70 },
    red: { color: 0xff2210, intensity: 0.16, distance: 1.6, decay: 2, flicker: 0.06 },
    lamps: { color: 0xdc2614, bulb: 0xe83c24, intensity: 1.18, distance: 3.60, decay: 1.80 },
    materials: { skin: 0x6c6a5e, metal: 0x585650, wood: 0x34322c, ...NIGHT_SKY, redLamp: 0xff4030 },
    flash: null,
  },
  c: {
    id: 'c', name: 'Blackout',
    ...NIGHT,
    doorFill: { ...DOOR_FILL, color: 0x5272a2, intensity: 0.70 },
    rearFill: { color: 0x44608c, intensity: 1.60 },
    red: { color: 0xff2412, intensity: 0.06, distance: 1.3, decay: 2, flicker: 0.05 },
    lamps: { color: 0x7c9ed0, bulb: 0x90aed8, intensity: 0.82, distance: 3.70, decay: 1.80 },
    materials: { skin: 0x646a5c, metal: 0x50544c, wood: 0x30302a, ...NIGHT_SKY, redLamp: 0xc02818 },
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

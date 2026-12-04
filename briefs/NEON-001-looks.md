<!-- The owner: on your phone, open the raw link, select all, copy, and paste it into a NEW chat in
Google AI Studio. Then copy Neon's whole reply and paste it back to Claude. -->
# NEON-001 — Three "look" presets for the cabin

You have no access to the project files; everything you need is below. Write the code, then
reply in the exact format at the end.

## The project
Whiskey 7 is a short, phone-first 3D web scene: riding inside a C-47 transport plane with a stick
of paratroopers on the night of 5–6 June 1944. Plain JavaScript ES modules + **Three.js r169**
(from a CDN, no build step), on GitHub Pages. Atmosphere and visuals are the point. It must run
smoothly on an iPhone.

## Your task
The owner is choosing the visual look of the whole project. Give him **three switchable lighting and
colour presets** on the existing rough "blockout" cabin, so he can compare them on his iPhone.
The chosen direction is *moody realism*: dark, cinematic, like a war film at night. The shapes
are crude stand-ins: tune the **light, colour, darkness and atmosphere**, not the geometry.

| Preset | Name | Idea |
| --- | --- | --- |
| A | Moonlight | Cold blue-silver moonlight through the door and windows is the main light. The red jump light is a small accent. You can make out shapes along the cabin. |
| B | Red light | The red jump light dominates and the cabin is bathed in deep red; moonlight shows only in the windows and door. The "minutes before the jump" mood. |
| C | Blackout | Nearly black. You see almost nothing until a distant flash (flak or a searchlight) lights the cabin through the windows and door for a moment, every 4–8 s at random. |

## Allowed files
- `src/scene/lighting.js` (rewrite it: lights, fog, exposure for each preset)
- `src/scene/looks.js` (new: the three preset definitions as plain data + the switcher)

## Requirements
1. Choose the preset with `?look=a`, `?look=b` or `?look=c` in the address; the default is A.
2. A small button in the bottom-right corner ("Look A ▸") cycles A → B → C. Create it from
   JavaScript inside `looks.js` (style it inline; there's no CSS file you may edit). Keep it out
   of the left 45% of the screen (the walk joystick lives there) and inside the iPhone safe area
   (`env(safe-area-inset-right/bottom)`). Under it, one line of small text with the preset's name.
   The button must not let taps fall through to the canvas (`pointerdown` → `stopPropagation`).
3. Set the cabin's material colours per preset through `ctx.cabin.materials` (listed below).
   Don't add, remove or move any geometry.
4. Each preset may set: `renderer.toneMappingExposure`, fog colour and density, `scene.background`,
   light colours, intensities and positions, and material `color` / `emissive`.
5. A smooth, slight flicker on the red lamp is welcome; nothing bigger.

## What already exists (you can't see these files; here's what you need)
- **Module contract.** Every scene file exports `create(ctx)` and returns `{ update(dt, t) }`
  (`dt` = seconds since last frame, `t` = seconds). `lighting.js` is already registered and is
  created after `cabin.js`, before `stick.js`. `looks.js` is yours to import from `lighting.js`.
- `ctx` = `{ THREE, renderer, scene, camera, started, cabin, ... }`. Everything you didn't create
  is read-only except the material colours/emissive you're asked to set.
- **Renderer:** ACES filmic tone mapping, exposure 1.0, sRGB output, background `#020306`,
  no shadows, pixel ratio capped at 1.5.
- **Cabin** (9 m long tube, round section radius 1.2 m, floor at y = 0, cockpit towards −Z, jump
  door on the left/−X side near the tail). `ctx.cabin.jumpLightPos` = Vector3 of the red lamp
  (about −1.0, 1.75, 2.3); `ctx.cabin.doorPos` = Vector3 of the door opening (about −1.1, 0.9, 3.1).
  `ctx.cabin.materials`:
  `skin` (inside of the fuselage, MeshStandard, `#6f7563`), `metal` (ribs, benches, bulkheads,
  MeshStandard, `#5a5e55`), `wood` (floor, MeshStandard, `#3b3a30`), `glass` (windows,
  MeshBasic, `#2a3a55`), `door` (the night seen through the open door, MeshBasic, `#0b1424`),
  `redLamp` (the red bulb, MeshBasic, `#ff2a1a`).
- **The stick:** 19 seated stand-in figures (one InstancedMesh, MeshStandard, olive drab) on the
  benches down both sides. Your lights fall on them too; no need to touch them.
- **Camera** starts at (0, 1.6, 3.2) near the tail, looking towards the cockpit.

Current `src/scene/lighting.js` (a placeholder you replace):

```js
import * as THREE from 'three';

export function create(ctx) {
  const { scene } = ctx;
  scene.add(new THREE.HemisphereLight(0x3a4a6a, 0x050505, 0.5));
  const moon = new THREE.DirectionalLight(0x9fb4d8, 0.8);
  moon.position.set(-5, 6, 2);
  scene.add(moon);
  const red = new THREE.PointLight(0xff3020, 1.0, 6, 2);
  red.position.copy(ctx.cabin?.jumpLightPos ?? new THREE.Vector3(-1, 1.75, 2.3));
  red.position.x += 0.15;
  scene.add(red);
  scene.fog = new THREE.FogExp2(0x05070c, 0.06);
  return { update() {} };
}
```

## Rules
1. Change only the two allowed files. If something else should change, say so in your notes.
2. Imports only `three`, `three/addons/...` or relative paths (`./looks.js`). No other libraries.
3. Each file under 15 KB. Plain, commented code a non-programmer can follow.
4. **Budget:** at most +4 draw calls over the current scene (now about 14–22 depending on view)
   in any preset; **no post-processing** (no EffectComposer, bloom or second render pass);
   no shadows; no textures; at most 4 lights in the scene at once. Switching presets must reuse
   the same lights (change their settings), not add new ones.
5. Don't add anything outside this brief: no sky, sounds, camera shake or new objects.

## Reply format (exactly this)
For each file, a line with its path, then one code block with the **complete** file:

src/scene/lighting.js
```js
...whole file...
```

src/scene/looks.js
```js
...whole file...
```

Then at most five lines: what you did, and anything you're unsure about. Nothing else.

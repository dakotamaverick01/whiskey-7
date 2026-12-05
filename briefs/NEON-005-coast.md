<!-- The owner: open the raw link, select all, copy, paste into a NEW chat in Google AI Studio.
Copy Neon's whole reply (all parts) and paste it back to Claude: "Neon's reply to NEON-005". -->
# NEON-005 — The Cotentin coast and the land below

You have no access to the project files; everything you need is below. Write the code, then
reply in the exact format at the end.

## The project
Whiskey 7 is a short, phone-first 3D web scene: riding inside the C-47 "Whiskey 7" with a stick
of paratroopers on the night of 5–6 June 1944. Plain JavaScript ES modules + **Three.js r169**
(from a CDN, no build step), on GitHub Pages. It must run smoothly on an iPhone. You see the
outside through the open jump door (port side) and small windows along both walls, looking
down and out at the ground ~150 m below.

## The problem
Right now the whole ride is over open sea. Historically the formation crossed the low, dark
west coast of the Cotentin peninsula, and the flak, the red light and the jump all happened
**over land**. Build the land in one new module, `src/scene/outside-land.js`.

## Your task
1. **The coastline** arrives from ahead and passes under the aircraft: an irregular (not straight)
   line, a thin pale strip of beach and low dunes catching the moonlight, small surf line on the sea side.
2. **The land** beyond it fills everything ahead of the coastline: Normandy bocage at night —
   small irregular fields (dark green-greys, a few lighter ones), darker hedgerow lines along
   the field edges, a few faint pale roads, small dark clusters of farm buildings.
3. **Flooded fields**: two or three large irregular flooded areas (the Germans flooded the river
   valleys) that mirror the moonlight like water. These are the brightest thing on the ground.
4. **A few fires**: two or three tiny flickering orange points far off (a burning building).
   Small and distant, no smoke columns.
5. Nothing at all shows until the story calls `cross()`. Moonlit, dark, believable; not a map.

The story controls it through this API, which your module must create in `create(ctx)`:
```js
ctx.coast = {
  cross(inSeconds) {}, // the coastline will be directly under the aircraft in `inSeconds`.
                       // May be negative: the coast passed under us that many seconds ago
                       // (the story can skip ahead). Called once per run.
};
```

## Allowed files
- `src/scene/outside-land.js` (new)

## Facts about the rest of the scene (read-only)
- `create(ctx)` returns `{ update(dt, t) }` (dt = seconds since last frame, t = seconds).
  `ctx` has `THREE`, `renderer`, `scene`, `camera`, `plane`, `cabin`. Add objects to **`ctx.scene`**.
- Axes: the aircraft flies towards **-Z** at **65 m/s** (the world slides towards +Z). The sea
  surface is the plane **y = -150**. So the coastline starts `inSeconds × 65` metres ahead (at
  z = -inSeconds × 65) and moves +Z at 65 m/s; the land is everything at smaller (more negative) z.
- **How the sea is drawn** (copy this technique): a lower hemisphere mesh of radius **375**
  centred on the camera, whose fragment shader casts a ray from `cameraPosition` through the
  fragment and intersects the plane y = -150 to get world x,z, then shades from that. A sky
  sphere of radius 400 surrounds everything. Make your land the same way with radius **370**
  (inside the sea, so it draws over it), and `discard` wherever there is still sea.
  Keep the mesh centred on the camera each frame (copy `camera.getWorldPosition`).
- Moon direction: `new THREE.Vector3(-300, 130, -90).normalize()` (low, ~22°, on the port side).
  Moonlight on land: faint blue-grey; flooded fields and the beach reflect it.
- **Fog:** `scene.fog` is for the 10 m cabin and would hide everything outside: set `fog: false`
  on every material. Tone mapping is ACESFilmic, sRGB output: keep colours very dark
  (land values around 0.01–0.04) so it reads as night, with the floods and fires as highlights.
- Imports: `three` only. Use procedural noise in the shader for fields and floods (value noise
  or cellular/Voronoi for field shapes is fine).

## Budget (phone)
- **+2 draw calls** at most, **+5,000 triangles** at most, no textures or one generated in code
  ≤ 256×256. No lights, no shadows, no post-processing. Keep the fragment shader cheap: it covers
  everything you see through the windows (≤ 4 noise lookups per pixel is a good target).
- File **under 15 KB**.

## Rules
- Touch only `src/scene/outside-land.js`. If something else should change, say so in your notes.
- Plausible, not Hollywood. No text, no map markings.

## Reply format
The complete `src/scene/outside-land.js` in one code block, with the path on the line above it,
then at most 5 lines of notes. No partial snippets. If you run out of room, stop at the end of a
function, write **CONTINUE NEXT**, and wait; the owner will say "continue".

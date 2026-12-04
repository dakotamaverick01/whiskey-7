<!-- The owner: run this AFTER NEON-002 has been merged. Open the raw link, select all, copy, paste into a
NEW chat in Google AI Studio. Copy Neon's whole reply (all parts) and paste it back to Claude. -->
# NEON-004 — Flak, tracers and searchlights outside

You have no access to the project files; everything you need is below. Write the code, then
reply in the exact format at the end.

## The project
Whiskey 7 is a short, phone-first 3D web scene: riding inside the C-47 "Whiskey 7" with a stick
of paratroopers on the night of 5–6 June 1944. Plain JavaScript ES modules + **Three.js r169**
(from a CDN, no build step), on GitHub Pages. It must run smoothly on an iPhone. You see the
outside only through the open jump door (port side) and small windows along both walls.

## Your task
Over the Cotentin peninsula the formation flew into **anti-aircraft fire**. Build the visible
side of it in one new module, `src/scene/flak.js`:

1. **Flak bursts**: a sudden bright orange-white flash in the sky, then a dark grey-brown puff of
   smoke that lingers and drifts aft (towards +Z) for a few seconds. Most bursts 30–200 m away,
   at all heights around the aircraft; some close enough to fill the doorway with light.
2. **Tracers**: streams of glowing red-orange dots rising from far below in shallow curving arcs,
   several in a stream, fading as they climb; most on the port side so they show in the door.
3. **Searchlights**: 2–4 pale blue-white beams from the ground far below, slowly sweeping, with soft
   edges; occasionally one crosses near the aircraft and briefly washes the windows.

The story controls it through this API, which your module must create in `create(ctx)`:
```js
ctx.flakFx = {
  setActive(on) {},   // true when the aircraft enters the flak zone, false after the green light.
                      // While active: tracers and searchlights run on their own, plus your own
                      // occasional distant bursts. When false: everything fades out over ~3 s.
  burst(strength) {}, // a burst near the aircraft right now (strength 0.4–1.6: bigger = closer,
                      // brighter). The story already shakes the plane and plays the sound.
};
```
Nothing should show until `setActive(true)` is called.

## Allowed files
- `src/scene/flak.js` (new)

## How the code fits (facts about files you can't see)
- Module contract: `export function create(ctx) { ...; return { update(dt, t) {} }; }`
  (`dt` = seconds since last frame, `t` = seconds since start).
- `ctx` has `THREE`, `renderer`, `scene`, `camera`, `plane`, `cabin`, `motion`, `sound`, `lighting`.
  Add your objects to **`ctx.scene`** (the world), not `ctx.plane` (the aircraft group, which rolls).
- The cabin is centred on the origin: ~10 m long along Z (cockpit at z = -4.9), floor y = 0. The
  door is on the port side (x ≈ -0.8), z 2.85–3.75. The aircraft flies towards -Z at ~65 m/s; the
  ground/sea is ~150 m below (y ≈ -150). A sky sphere of radius 400 surrounds everything: stay inside ~380.
- **Fog:** `scene.fog` (FogExp2, density ~0.04) is for the 10 m cabin and would hide anything
  outside: **every material you make must set `fog: false`**.
- Don't add lights (the cabin's light already flashes on bursts). Use `MeshBasicMaterial`,
  `SpriteMaterial`, `Points` or small `ShaderMaterial`s; additive blending is fine for glows.
- Tone mapping: ACESFilmic, sRGB output. Imports: `three` and `three/addons/...` only.

## Budget (phone)
- At most **+6 draw calls** and **+15,000 triangles** in total (use `Points` or `InstancedMesh`; pool
  and reuse bursts and tracers, never create objects inside `update`).
- At most one texture, ≤ 128×128, generated in code (e.g. a soft round glow). No image files.
- No post-processing, no shadows, no lights, no libraries. File **under 15 KB**.

## Rules
- Touch only `src/scene/flak.js`. Note anything else that should change in your notes.
- Plausible, not Hollywood: no explosions on our own aircraft, no fire, no debris, no gore.

## Reply format
The complete `src/scene/flak.js` in one code block, with the path on the line above it, then at
most 5 lines of notes. No partial snippets. If you run out of room, stop at the end of a
function, write **CONTINUE NEXT**, and wait; the owner will say "continue".

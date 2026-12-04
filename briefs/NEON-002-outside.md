<!-- The owner: open the raw link on your phone, select all, copy, and paste it into a NEW chat in
Google AI Studio. Then copy Neon's whole reply (all parts, if it says CONTINUE) and paste it back to Claude. -->
# NEON-002 — The night outside: sea, clouds and the formation

You have no access to the project files; everything you need is below. Write the code, then
reply in the exact format at the end.

## The project
Whiskey 7 is a short, phone-first 3D web scene: riding inside the C-47 "Whiskey 7" with a stick
of paratroopers on the night of 5–6 June 1944, flying low over the Channel towards Normandy.
Plain JavaScript ES modules + **Three.js r169** (from a CDN, no build step), on GitHub Pages.
Atmosphere and visuals are the point. It must run smoothly on an iPhone.

## Your task
Right now, looking out of the open jump door or the windows shows only a sky gradient. Build
**the world outside the aircraft** in one new module, `src/scene/outside.js`:

1. **The sea** about 150 m below (the formation flew at ~500 ft). Near-black water with a
   **moonlit glitter path** stretching towards the moon. It must **move**: the aircraft flies
   towards -Z at about 65 m/s, so the water's pattern (and everything below) slides towards +Z.
2. **Cloud banks**: broken, moonlit cloud at different distances, some below the aircraft, some
   level with it, drifting past towards +Z and wrapping around (recycled) so they never run out.
   Soft, grey-blue, lit from the moon side. Not cartoon puffs.
3. **The formation**: **8 other C-47s** flying with us in loose "V of Vs" order, mostly on the
   port (left, -X) side and behind or level, 40–250 m away, so several are visible from the door.
   Simple low-poly silhouettes: fuselage, wings, twin engines, tail fin and tailplane. Near-black
   with a faint moon sheen on top. On each: **small dim blue formation lights** along the top of the
   wings and fuselage, and a **faint orange exhaust glow** behind each engine. Each aircraft rises,
   falls and banks very slightly on its own slow rhythm.

This is a placeholder-free version: make it look as good as the budget allows.

## Allowed files
- `src/scene/outside.js` (new)

## How the code fits (facts about files you can't see)
- Each scene part is a module: `export function create(ctx) { ...; return { update(dt, t) {} }; }`
  where `dt` = seconds since last frame, `t` = seconds since start.
- `ctx` has: `THREE`, `renderer`, `scene`, `camera`, `plane`, `cabin`, `motion`.
  - Add your objects to **`ctx.scene`** (the world). Do NOT add them to `ctx.plane`: that group is
    the aircraft (cabin, paratroopers, the viewer's camera) and it rolls and shakes.
  - The cabin is centred on the origin: about 10 m long along Z (cockpit at z = -4.9), 2 m wide,
    floor at y = 0. The jump door is on the **port side (x ≈ -0.8), z from 2.85 to 3.75**.
    Windows run along both sides at y ≈ 1.2. The viewer's eye is at y ≈ 1.6, inside.
- The sky already exists: a sphere of **radius 400** centred near the origin with a dark-blue
  top, a pale moonlit haze at the horizon and near-black below. The **moon** is a disc in the
  direction **(-300, 230, -90)** (port side, high, a little ahead). Put everything inside radius
  ~380 so the sky stays behind it. Sea and clouds should blend into the horizon haze at distance.
- **Fog:** the scene has `scene.fog` (FogExp2, density ~0.04) tuned for the 10 m cabin. At 100 m it
  would hide everything, so **every material you make must set `fog: false`**, and do your own
  fading with distance if you need it (e.g. colour or opacity by distance in a small shader).
- **Lights:** the scene's lights are tuned for the cabin and change between three "looks". Don't
  add lights. Prefer `MeshBasicMaterial` or small custom `ShaderMaterial`s with the colours you want,
  so the outside looks the same in every look.
- The renderer uses ACESFilmic tone mapping and sRGB output.
- Allowed imports: `three` and `three/addons/...` only.

## Budget (phone)
- At most **+12 draw calls** and **+60,000 triangles** in total. Use `InstancedMesh` and merged
  geometry (e.g. all 8 aircraft = one or two draw calls; all clouds = one draw call).
- Textures: at most **two**, each ≤ 256×256, **generated in code** (canvas or data), no image files.
- No post-processing, no shadows, no lights, no new libraries. Per-frame work: no allocations in
  `update` (reuse vectors/matrices).
- The file stays **under 15 KB**. Current scene: ~16 draw calls, ~20k triangles.

## Rules
- Touch only `src/scene/outside.js`. If something else should change, say so in your notes.
- Original work only: no copied models or textures.
- Keep it historically plausible: no searchlights or flak in this task (that's a later stage).

## Reply format
The complete `src/scene/outside.js` in one code block, with the path on the line above it, then
at most 5 lines of notes: what you did and anything you're unsure about. No partial snippets.
If you run out of room, stop at the end of a function, write **CONTINUE NEXT**, and wait; the owner
will say "continue" and you carry on from exactly that point.

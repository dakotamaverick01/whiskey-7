# NEON-009 — One steady night outside; cabin changes fade, not snap

**Branch:** `neon/009-night-sky` (new, from `main`) · Follow `AGENTS.md` (how a job runs, never-list, hard rules).

## Goal
From take-off to the green light it is plainly **night outside**: a dark sky lit only by a low
moon (about 22° up), the same brightness all the way. It must never read as twilight. When the
story moves from look A to C (flak, 2:15) and C to B (red light, 3:20), the **cabin** changes
(warm lamps early, darker blackout later, red at the end: The owner likes this) but it **fades over
about 12 seconds** instead of jumping in one frame. The world outside doesn't visibly change.

## Why
The owner (iPhone, round 5): "Before crossing over the coast the sky feels kind of bright, is that
supposed to be twilight? Then once you cross the coast it all of a sudden gets dark."
Cause: `director.js` calls `ctx.lighting.setLook(id)`, and `applyLook()` in `lighting.js` swaps
everything at once: `background` (A `0x050912` → C `0x020306`), fog colour/density, hemisphere
and moon light, exposure. Look A's sky is noticeably lighter and bluer than C's.
History: the coast was crossed after midnight on 6 June; sunset was hours earlier. No twilight.

## Your task
1. In `looks.js`, give all three looks the **same outside values**: background, fog colour and
   density, moon colour/intensity/direction, hemisphere sky/ground. Use look C's darker sky as
   the base, but keep the moon strong enough that the sea glitter, cloud edges and hedgerows still
   read (compare with `?story&t=150` on `main` before you start). Looks still differ inside:
   lamps, door fill, red light, materials, flash.
2. In `lighting.js`, make `setLook(id)` **blend** from the current values to the new look over
   ~12 s (colours lerp, numbers lerp; exposure too if it still differs). Free roam's Look button
   may keep switching instantly. A `?story&t=…` jump straight to a time applies that time's look
   instantly (no fade on load).
3. Don't touch the jump lamp (`setJumpLight`) timing: red and green still switch at once.
4. No change to the sea, land, cloud or flak shaders.

## Allowed files
- `src/scene/looks.js`
- `src/scene/lighting.js`
- `review/NEON-009/*` (your screenshots)

## Read first (don't change)
- `src/scene/director.js`: the story timeline (`SCRIPT`), where `look` steps are sent.
- `src/scene/lighting-lamps.js`: the cabin lamps that each look sets.
- `src/scene/outside.js`, `outside-land.js`: the sea and land shaders that read the moon/fog.

## Budget (phone)
Current: 26 draw calls, 65.4k triangles in the story at 4:10. Allowed after your change:
**+0 draw calls, +0 lights, +0 textures.** Each `.js` file under 15 KB (`lighting.js` is close: check).

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Save to `review/NEON-009/`:
1. `120.jpg`: `?story&t=120` (sea, just before the coast), after ~5 s.
2. `150.jpg`: `?story&t=150` (over land, flak). The sky in 1 and 2 should match.
3. `fade.jpg`: load `?story&t=128`, wait ~13 s (mid-fade), screenshot.
4. `210.jpg`: `?story&t=210` (red light, standing).

## Done when
- The sky brightness in shots 1, 2 and 4 is the same; it's dark night, not dusk.
- Cabin changes at 2:15 and 3:20 fade smoothly; nothing pops.
- `node tools/check.mjs NEON-009` prints PASS; no console errors.
- Final notes (≤ 5 lines): what changed, draws/tris, anything unsure, "Pushed neon/009-night-sky".

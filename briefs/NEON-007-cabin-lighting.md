# NEON-007 — Dim, dramatic cabin lighting, even front to back

**Branch:** `neon/007-cabin-lighting` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).

## Goal
The cabin should look like a moody film still of troopers lined up in a dark fuselage at night:
**low-key and dramatic**. A few small, dim lamps make **pools of light** with **deep shadow**
between them. Helmet rims, shoulders, packs and the metal ribs catch a **thin edge of light**;
faces stay mostly dark. Small things glow: the jump lamps, a couple of tiny indicator lights.
The front and back of the cabin are **equally dim**. Much darker overall than now, but you can
still read the shapes of the men and the fuselage.

## Why (what's wrong now)
Average screen brightness (0–255) measured by Claude at 844×390:

| Look | `start` view (front, looking aft) | `fwd` view (back, looking forward) |
| --- | --- | --- |
| a Moonlight | 9.5 | **64.4** |
| c Blackout | 3.8 | **23.6** |
| b Red light | 3.2 | **48.5** |

The back is 7–15× brighter. Causes in `lighting.js` + `looks.js`:
- `doorFill` (point light by the jump door) and `red` (jump lamp) both sit at the **back**
  (door is at z ≈ 2.85–3.75; cabin front is negative z), and moonlight also enters through the door.
- `hemi` intensity (2.6 in look a, 2.0 in c) is a flat all-over fill: it lights everything evenly
  and kills shadows, so the scene is murky rather than dramatic.
- Look b's red lamp (intensity 6, distance 14) floods the whole back half red.

## Your task
1. **Cut the flat fill.** Drop `hemi` to a low base so shadows go deep (it can stay a whisper so
   nothing is pure black). Tune `exposure` to suit.
2. **Add a few small dim cabin lamps** spread along the cabin (for example 3–4 small blackout
   lamps on the ceiling or upper walls, alternating sides, dim blue-white or amber). Short range,
   so each makes its own pool. **No continuous strip of light down the centre.** A small
   glowing bulb mesh for each lamp is fine (one `InstancedMesh`, emissive or unlit material).
3. **Rim light:** a dim, cool light that catches edges of helmets, packs and ribs (for example a
   low-intensity directional light from overhead and slightly behind the viewer's usual line, or
   from the windows' side). Faces stay mostly dark.
4. **Tame the back:** the door light becomes a soft, cool spill near the door only (short range),
   and the red jump lamp lights its own corner, not half the cabin. In look **b** the red should
   still dominate the scene's colour but as a glow from the lamp, not a flood.
5. **Small indicators:** 2–3 tiny glowing dots (amber/green) near the front bulkhead or the
   jump-lamp panel. Glow only; they don't need to cast light.
6. Keep all three looks working with their character: **a** moonlit cruise, **c** blackout with
   the flak/searchlight flashes (flashes may now feel stronger against the darker base; keep them
   from blowing out to white), **b** red light. Keep `ctx.lighting`'s API exactly as it is.

## Allowed files
- `src/scene/lighting.js`
- `src/scene/looks.js`
- `src/scene/lighting-lamps.js` (new, if you need the room: lamps + bulbs + indicators. Export a
  function `lighting.js` calls; don't make it a separate scene module.)
- `review/NEON-007/*` (your screenshots)

## Read first (don't change)
- `src/scene/cabin.js`, `src/scene/cabin-shape.js`: cabin size, `DOOR`, `WALK_BOUNDS`, materials.
- `src/scene/director.js`: when the story switches looks (a at 0 s, c at 135 s, b at 200 s).
- `src/main.js`: module order; lighting runs right after the cabin.

## Budget (phone)
Current: 20 draw calls, 63.6k triangles at the start view. Allowed after your change:
**+2 draw calls**, +2k triangles. **At most 8 lights in total**, all created once at start;
never add or remove lights later (that recompiles every shader and stutters the iPhone): switch
them by changing intensity. **No shadow maps**, no post-processing, no new textures.
Each `.js` file under 15 KB.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Wait ~3 s after load. Save as JPG to `review/NEON-007/`:
1. `a-start.jpg`: `http://localhost:8000/?look=a` (front, looking aft)
2. `a-fwd.jpg`: `http://localhost:8000/?look=a&cam=0,3.3,0,0` (back, looking forward)
3. `c-start.jpg` and `c-fwd.jpg`: same two with `look=c`
4. `b-start.jpg` and `b-fwd.jpg`: same two with `look=b`
5. `story-flak.jpg`: `http://localhost:8000/?story&t=150` (during flak)

Put each `start` / `fwd` pair side by side in your head: **neither end should read brighter.**
Aim for both views of a pair to be within about 1.5× of each other in overall brightness, and
both roughly in the 8–20 range (out of 255): dark, but with bright small accents.

## Done when
- The screenshots show pools of light, deep shadow and edge light, equally dim front and back,
  no centre strip, faces mostly dark, small glowing indicators. All three looks and the flak
  flashes still work; no console errors.
- Within budget on the on-screen readout.
- `node tools/check.mjs NEON-007` prints PASS, branch pushed, ≤ 5 lines of notes (see AGENTS.md).

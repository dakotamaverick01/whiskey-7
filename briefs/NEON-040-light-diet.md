# NEON-040 — Light diet: cheaper shadows, one fill light fewer, same look

**Branch:** `neon/040-light-diet` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).
Performance job (Performance plan P2, option E). The **performance chat** reviews it, not the strategy chat.

## Goal
The cabin looks the same as today (moon window patches, men's shadows, the red/green jump-light shadows, the dim
cold tail pool), but the phone draws it much faster. Nothing new appears; nothing visible disappears.

## Why
The owner's warm-phone speed test (`?bench` v4, r21, pr 1.5) measured the frame at **~23 ms**; the limit for 60 fps is
16.7 ms. Switching **shadows off saved ~11 ms**, the 4 fill lights ~3 ms, the moon light ~4 ms (incl. its shadow),
the 4 lamps and the red light ~0. So the cost is shadows **sampled on every lit pixel**: soft filter
(`PCFSoftShadowMap`, `src/core/renderer.js`) × two shadow maps (moon 2048², jump spot 1024², `src/scene/lighting.js`
~line 75–95) × almost every cabin mesh receiving (`src/scene/shadows.js`). The owner picked "cheaper real shadows".

## Your task
1. **Cheaper filter and smaller maps.** In `src/core/renderer.js` change **only** the shadow type line:
   `PCFSoftShadowMap` → `PCFShadowMap` (hardware-filtered, much cheaper per pixel). Use `shadow.radius` (2–3) on the
   moon and jump spot so edges stay soft enough to match the trailer shots. Moon map **2048 → 1024**, jump spot
   **1024 → 512**; keep the moon's shadow box tight around the cabin (it already is; don't widen it).
2. **Fewer receivers and casters** (`src/scene/shadows.js`). Turn `receiveShadow` **off** on every mesh where a
   shadow never visibly lands: the ceiling/upper hull above the windows, ribs/stringers, rails, cables, placards,
   small kit, lamp housings. Keep receiving: floor, benches/seats, the lower walls under the windows, the door
   frame, the men. Casters: keep the hull, window frames, men and door; drop casting on small detail. Check at the
   four story times below that no patch or man-shadow you kept has vanished. List what you turned off in your notes.
   The jump spot casts shadows **only while the jump light is red or green**; make sure it is `castShadow = false` in
   cruise and whenever the searchlight borrows it (`lighting.js`, `showLamps` / searchlight code; don't change how
   the searchlight looks or moves, the review desk owns that).
3. **One fill light fewer.** Remove `frontFill` (`lighting.js` ~line 99) and fold its glow into the hemisphere
   light per look (`looks.js`: hemi colour/intensity), so the front of the cabin isn't darker than today. **Keep**
   `rearFill` (it is the tail's dim cold pool the owner asked for in r17), `doorFill`, the 4 lamps and the red light.

## Allowed files
- `src/core/renderer.js` (the one shadow-type line only)
- `src/scene/lighting.js` (must not grow: it is at the 15 KB limit; removing frontFill frees room)
- `src/scene/shadows.js`
- `src/scene/looks.js`
- `review/NEON-040/*` (your screenshots)

## Read first (don't change)
- `PLAN.md`, "Performance plan" (budget table, r19–r21 numbers).
- `src/core/bench.js`: The owner's phone test; its `fills` group finds lights by colour, so keep light colours as they are.
- `src/main.js`: shadow maps redraw every 2nd frame (`ctx.shadowEvery`); `renderer.shadowMap.autoUpdate` is off on
  purpose. Don't turn it back on.

## Budget (phone)
**Cost ticket: shadows ≤ 4 ms (from ~11), frame ≤ 16 ms warm at pr 1.5** (measured by the owner's `?bench` after merge).
Draw calls and triangles must not go up. No new lights, no new files, no new textures.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. `node tools/shoot.mjs . review/NEON-040/after trailer` shoots the six
trailer shots (as `after-t1_aisle.png` …); convert to JPG ≤ 300 KB. Compare each with `reference/trailer-shots/08-surfaces/` side by side.
Also save these story moments (same before/after check):
1. `s060.jpg`: `http://localhost:8000/?story&t=60` (cruise, window patches on the men)
2. `s150.jpg`: `?story&t=150` (flak, searchlight pass)
3. `s215.jpg`: `?story&t=215` (red light, jump-spot shadows)
4. `s260.jpg`: `?story&t=260` (green, door)

## Done when
- The six trailer shots and four moments look the same as `08-surfaces` to a viewer: window patches, men's shadows,
  jump shadows and the tail pool all still there; edges may be a touch crisper, never blocky or flickering.
- No shadow "acne" (striped surfaces) or light leaking through the hull seams.
- `node tools/check.mjs NEON-040` prints PASS, branch pushed, ≤ 5 lines of notes (what was turned off in part 2).

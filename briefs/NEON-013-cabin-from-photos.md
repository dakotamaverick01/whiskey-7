# NEON-013 — The cabin from the owner's photos: seat rows, walls and bulkhead, floor

**Branch:** `neon/013-cabin` · Follow `AGENTS.md`. Runs in parallel with NEON-012 (men); the files don't overlap.

## Goal
The cabin looks like the C-47 in the owner's photos: continuous rows of pressed-metal bucket seats down
both walls, a dense cage of ribs and stringers with riveted panels, square round-cornered windows,
a forward bulkhead with pressed oval panels, the crew door and placards, floor rails down the aisle,
and the men's kit bags on the floor between their boots.

## Why
The cabin is a plain tube with simple seats. The viewer spends most of the ride looking at it.

## Your task (three parts)
1. **Seat rows** (`cabin-parts.js` `seats()`): replace the separate seats with **continuous
   pressed-metal troughs**: one long row per side, a dished pan per seat position, a raised lip at
   the front with **tie-down rings** along it, a panel down to the floor in front, a back plate
   against the wall. See `reference/photos/c47-cabin-troop-seats-wartime.jpg`. Keep the seat
   positions and height from `cabin-shape.js` exactly (`SEAT_Y`, `SEAT_X`, `SEAT_GAP`), because the
   men sit on them.
2. **Walls and bulkhead** (new `cabin-detail.js`, built from `cabin.js`): ribs closer together
   (~one per 0.5 m) with a flange edge, more stringers, faint riveted panel lines (vertex colour or a
   small procedural texture, no image files), window frames square with rounded corners at the
   current window positions. **Forward bulkhead:** pressed oval panels, the crew door (dark opening,
   a hint of the radio rack beyond), two "NO SMOKING" placards and a red-cross first-aid box (simple
   canvas-drawn texture, original lettering). Look at `paras-seated-in-c47-june-1944.jpg` for the
   bulkhead.
3. **Floor and kit** (new `cabin-kit.js`, built from `cabin.js`): two floor rails down the aisle,
   tie-down rings, and **kit bags on the floor** in front of the seated men (lumpy canvas bags and a
   few rolled items, varied, one instanced mesh), kept clear of the walk area (`WALK_BOUNDS`).
   Hide them when the stick stands (read `ctx.stick.standing.visible` or the story's stand-up; ask
   in your notes if unclear rather than changing other files).

Keep the cabin's materials and the NEON-007b lighting as they are: no new lights, don't brighten.

## Allowed files
- `src/scene/cabin-parts.js`
- `src/scene/cabin.js` (call the new builders; keep `ctx.cabin`'s shared values unchanged)
- `src/scene/cabin-detail.js` (new)
- `src/scene/cabin-kit.js` (new)
- `review/NEON-013/*`

## Read first (don't change)
- `src/scene/cabin-shape.js`: all sizes, the wall curve (`wallX`), windows, door, seat list.
- `reference/interior-and-kit.md` (cabin table, review note) and `reference/photos/`.
- `src/scene/lighting-lamps.js`: where the lamps are, so detail lands where light falls.

## Budget (phone)
Now: 26 draws, ~119k tris. After: **+4 draw calls at most, +30k triangles at most**, textures ≤ 512 px
and drawn in code, no new lights. Each `.js` under 15 KB.

## Look at it
`node tools/serve.mjs`, 844×390. Save to `review/NEON-013/`:
1. `start.jpg`: `http://localhost:8000/` (start view, looking aft)
2. `fwd.jpg`: `?cam=0,3.3,0,0` (looking forward at the bulkhead)
3. `seats.jpg`: `?cam=-0.05,-1.3,1.57,-0.45&boxmen` (seat row and floor kit, plain men)
4. `fwd-b.jpg`: `?cam=0,3.3,0,0&look=b`

## Done when
- Shots 2–3 read like the photos: trough seat rows with rings, dense ribs, bulkhead panels, door and
  placards, floor rails, kit bags. Nothing floats or clips through the wall; the aisle stays clear.
- Lighting still dim and even front to back; draws ≤ 30, triangles within the limit above.
- `node tools/check.mjs NEON-013` PASS, branch pushed, ≤ 5 lines of notes.

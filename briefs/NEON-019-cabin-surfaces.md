# NEON-019 — Tier 3: real photo-scanned surfaces in the cabin

**Branch:** `neon/019-cabin-surfaces` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).
Runs at the same time as NEON-015b and NEON-021 to 024: stay inside your allowed files.

## Goal
The cabin stops looking like painted plastic. Walls show **worn green paint over aluminium** with chips and
scuffs; ribs, seat rows and floor rails show **scratched primer-green metal** whose edges catch the light; the
floor is **scuffed tread plate**; the kit bags are **heavy canvas**. Grime breaks up every big surface so nothing
visibly repeats. Under our dark, low-key light this shows mostly where light grazes a surface: in window
patches, at the red lamp, and in flak flashes. The owner's note on the aisle was: "they look like the yet-unfinished
components of a SEPTA bus." This pass is the "finished" part.

## Why
Every cabin material is a flat colour (`src/scene/cabin.js` around lines 70–80). Only the walls have a small
painted canvas texture (`applySkinDetail` in `cabin-detail.js`: panel tones and rivets). Picks and phone
advice are in `reference/textures-tier3.md` (read Claude's review note at the top of it too).

## Your task (a pack of 3)
1. **Get the textures.** Download the 1K JPG versions (CC0) into `assets/textures/<ID>/`: colour, normal (GL)
   and roughness only. **Open each page first and confirm the ID exists**; if one doesn't, take the nearest
   asset in the same category and say so. Starting picks:
   - walls: ambientCG `PaintedMetal014` (backup `PaintedMetal011`)
   - ribs, seat rows, floor rails (they share the `metal` material): ambientCG `PaintedMetal017` (backup `Metal016`)
   - floor: ambientCG `DiamondPlate003` (backup `MetalPlates012`)
   - kit bags: ambientCG `Fabric078` (a canvas weave; **not** `cotton_jersey`, which is a knit)
   - grime: ambientCG `Ground065` or a "Grunge"/"Dirt" asset; colour (or one channel) only.
   Make the colour maps **neutral** (desaturate them; the game tints them). Add each set to `assets/CREDITS.md`
   (**Textures** section only).
2. **Apply them**, in a new `src/scene/surfaces.js`: `export function applySurfaces(ctx)`, called once at the end
   of `create()` in `cabin.js` (an import and one call; nothing else in `cabin.js`). It patches the cabin
   materials through `onBeforeCompile`:
   - **Triplanar mapping in the plane's own space** (the mesh's local position, **not** world position: the plane
     rolls, and world-space textures would swim across the walls). About 1 m per tile on walls and metal, 0.5 m
     on the floor.
   - **Keep each look's brightness**: `lighting.js` sets the material colours per look. Use the colour map as
     detail around 1.0 (divide by its average), so a look's overall brightness doesn't change. Normal and roughness
     maps do the real work: the light should pick out chips, scratches and tread.
   - Walls already have a canvas map from `applySkinDetail` (panel tones and rivets on the
     mesh's UVs): **keep it**, multiplied with the new detail.
   - The kit bags use vertex colours (`cabin-kit.js`): keep them, add the canvas weave.
   - **`?tex=0`** turns the whole pass off, for comparison and phone fps tests.
3. **Hide the tiling.** A second, larger-scale sample of the same normal map at low strength, and the **grime map**
   at about 3–4 m scale darkening colour and raising roughness (more grime low on the walls, along the floor
   edges and around the door). Nothing should visibly repeat in the trailer shots.

## Allowed files
- `src/scene/surfaces.js` (new; split into `surfaces-shader.js` if it passes 15 KB)
- `src/scene/cabin.js` (the import and the one call only)
- `assets/textures/*` (1K JPG, ≤ 2 MB each, ≤ 8 MB total)
- `assets/CREDITS.md` (the **Textures** section only)
- `review/NEON-019/*`

## Read first (don't change)
- `reference/textures-tier3.md`: picks and phone advice (1K JPG, triplanar cost, tinting).
- `src/scene/cabin.js`, `cabin-detail.js`, `cabin-kit.js`, `cabin-parts.js`: which meshes use which material.
- `src/scene/lighting.js`, `looks.js`: per-look material colours. `src/core/post.js`: grade 1 is the default.

## Budget (phone)
Draws +0 (same meshes). Up to 15 textures at 1K, ≤ 8 MB download. Triplanar costs three texture reads per map on
large surfaces: keep it to colour + normal + roughness + grime. The owner checks fps on his iPhone with `?tex=0` vs on.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390, wait about 5 s after "board". Save to `review/NEON-019/` the six
trailer shots from `tools/shoot.mjs` (`t1_aisle` … `t6_door`, addresses in that file), plus:
- `t1_notex.jpg`: the `t1_aisle` address with `&tex=0`
- `close-wall.jpg`: `/?cam=0.2,-1.0,1.57,0.05&look=a` (close on a wall, ribs and seats in warm light)
- `close-floor.jpg`: `/?story&t=214&cam=0,0.5,3.14,-0.6` (floor in red light: it read "pale grey" before)

## Done when
- Next to `t1_notex.jpg`, the walls, metal, floor and bags clearly read as real worn materials; nothing swims as the
  plane rolls; no visible repeats; each look is about as bright as before (just richer).
- `node tools/check.mjs NEON-019` prints PASS, branch pushed, ≤ 5 lines of notes (which IDs you actually used).

# NEON-042 — Baked cabin light, mock-up behind `?baked`

**Branch:** `neon/042-baked-light` (new, from `main`) · Follow `AGENTS.md` and its "Blender route".
**Model:** Gemini 4 Neon. Runs alongside 025b, 022b and 041 (no shared files). **Mock-up only:** nothing
changes without `?baked`.

## Goal
Two questions answered with pictures, before we commit to it:
1. **Looks:** does light worked out in advance in Blender ("baked") make the cabin read more like a AAA game?
   The big win expected is **soft contact shadow** (ambient occlusion, "AO"): the dark creases where seats meet the
   wall, under the benches, around the ribs, between floor rails. Right now every corner is evenly lit.
2. **Speed:** can the **four small cabin lamps** be baked instead of computed live on every pixel? If yes, that's
   4 fewer live lights, the main cost on the phone (PLAN.md, "Performance plan", option G).

## Plan of the pipeline (you may improve it; explain any change in your notes)
1. **Export** the static cabin (everything in `ctx.cabin.group` that never moves: hull, ribs, seats, floor, bulkheads,
   placards, kit bags; **not** the men, lamps' glow meshes or anything animated) to `tools/blender/sources/cabin.glb`
   with stable object names. Use a small exporter script `tools/export-cabin.mjs` that opens the page headless with
   `?debug` (exposes `window.__w7`) and runs `GLTFExporter` from `three/addons`, or do it from your browser with a
   short dev-only page `tools/export-cabin.html`. Re-runnable in one command.
2. **Bake** in Blender, one script `tools/blender/bake_cabin.py` (headless, Cycles, one command):
   - a second UV set (`uv2`, lightmap unwrap, small margin) on every exported object;
   - **AO bake** into one atlas `assets/cabin/cabin_ao.jpg` (2K, ≤ 1 MB);
   - **lamp bake**: the 4 cabin lamps (positions, colour, strength from `src/scene/lighting-lamps.js` / `looks.js`
     look A) baked as light only into `assets/cabin/cabin_lamps.jpg` (2K, ≤ 1.5 MB);
   - export the geometry with `uv2` as `assets/cabin/cabin_baked.glb` (Draco, ≤ 2 MB).
3. **Use it**, new module `src/scene/baked.js` (only active with `?baked`): load `cabin_baked.glb`, copy `uv2` onto
   the matching live cabin meshes by name (or swap the meshes if that's cleaner; materials and photo textures must
   stay the current ones), set `aoMap` (with `aoMapIntensity` ~1) and `lightMap` (`channel = 1`), and with
   `&bakedlamps` also **switch the 4 live lamps off** so the baked ones replace them. Export
   `create(ctx)` per the module contract. **Don't edit `src/main.js`**: say in your notes that it needs registering
   (Claude does it); to test, add it locally and leave that edit out of the commit, or put a 3-line note in
   `review/NEON-042/HOW-TO-TEST.md`.

## Allowed files
- `tools/export-cabin.mjs` (new) or `tools/export-cabin.html` (new)
- `tools/blender/bake_cabin.py` (new)
- `tools/blender/sources/cabin.glb` (new)
- `assets/cabin/*` (new)
- `assets/CREDITS.md` (only if you add an outside file; you shouldn't need to)
- `src/scene/baked.js` (new)
- `review/NEON-042/*`

## Read first (don't change)
- `src/scene/cabin.js`, `cabin-shape.js`, `cabin-parts.js`, `cabin-detail.js`, `cabin-kit.js`: what the static cabin is.
- `src/scene/surfaces.js`: photo textures are mapped in plane-local space, not from UVs, so your `uv2` is free to use.
- `src/scene/lighting.js`, `lighting-lamps.js`, `looks.js`: lamp positions/colours; red/green/flash still live.
- `tools/blender/README.md`: how our Blender scripts are run and reviewed.

## Budget (phone)
`?baked`: **+0 draw calls** (same meshes), +2 textures (2K), download +≤ 4 MB total. `&bakedlamps`: **−4 live
lights**. The look must stay the War-film grade: dark, low-key, pools of light, not brighter overall.

## Look at it
Browser 844×390. Save to `review/NEON-042/`:
1. The six trailer shots three ways: `trailer/now-t1…t6.jpg` (no flag), `trailer/baked-t1…t6.jpg` (`&baked`),
   `trailer/lamps-t1…t6.jpg` (`&baked&bakedlamps`).
2. `ao-close.jpg`: a close look at the seat row meeting the wall, `?baked&cam=0.1,-1.6,1.9,-0.35`, and the same
   without the flag (`ao-close-now.jpg`).
3. `bake-preview.jpg`: the AO and lamp atlases side by side (from the Blender script).

## Done when
- With `?baked` the creases (under seats, rib roots, floor rails, bulkhead corners) are visibly darker and softer;
  nothing gets brighter overall; no seams, blotches or stretched stains on flat panels at cabin distance.
- With `&bakedlamps` the lamp pools look close to live (same places, similar size); note any big miss.
- Without the flag nothing changes (`now-*` shots identical to `reference/trailer-shots/08-surfaces`).
- Both scripts rerun in one command each; `node tools/check.mjs NEON-042` prints PASS; branch pushed; notes include
  the **self-check** (see `AGENTS.md`) and the file sizes.

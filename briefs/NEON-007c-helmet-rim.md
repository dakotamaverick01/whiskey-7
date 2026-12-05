# NEON-007c — Cabin lighting, last pass: light the helmets, darken the ceiling

**Branch:** new branch from `main`: `git checkout main && git pull && git checkout -b neon/007c-helmet-rim`.
(NEON-007b is merged, so start fresh.) Follow `AGENTS.md`. Commits start with `NEON-007c:`.

## Goal
NEON-007b is merged and live: good work. The men now emerge from the dark by their shoulders and
harness, and front/back brightness is even. Two things are still missing from the target shot:
the **helmet tops** catching a rim of light, and the **ceiling** staying dark.

**The owner likes the 007b look.** Change only what the task lists; keep the overall mood, warmth and
brightness the same. If in doubt, do less.

## What Claude saw on main (844×390, average brightness)
a 17.2 / 17.0 · b 9.3 / 10.9 · c 10.3 / 9.1 (start / fwd), 22 draws, 64.1k triangles. All good; keep them.
In `?look=a&cam=0.3,-1.2,1.57,-0.25` you can count five men, but by shoulders and window silhouettes.
The helmets are flat black domes, and the upper half of the frame (warm orange ceiling) is the brightest area.

## Your task
1. **Stop the lamps lighting the ceiling.** Swap each lamp's `PointLight` for a `SpotLight` aimed down
   and slightly toward the men on its side (angle ≈ 0.8–1.0 rad, penumbra ≈ 0.6, no shadows). Same
   number of lights. Each lamp should make a pool on helmets, shoulders, laps and a patch of floor,
   with the ceiling above it left mostly dark.
2. **Light the helmet tops.** Re-aim or add to the existing cool rim light (`moon` in looks a and c) so it
   comes steeply from above and from the window side, grazing helmet domes and shoulders. Helmet tops
   should show a thin cool highlight on most men in the close-up. Faces stay mostly dark.
3. **Look b:** the same helmet edge, but red-tinted from the red lamp. Keep the red owning the scene.
4. Keep everything else: brightness pairs within 1.5× and in the 8–20 range, no centre strip, the
   indicators, `ctx.lighting` API unchanged, at most 8 lights, never add or remove lights after start.

## Allowed files
- `src/scene/lighting.js`
- `src/scene/lighting-lamps.js`
- `src/scene/looks.js`
- `review/NEON-007c/*` (your screenshots)

## Read first (don't change)
- `src/scene/stick.js`: `seats` (where to aim the pools).
- `src/scene/cabin-shape.js`: `wallX(y)`, cabin width and height.

## Budget (phone)
+0 draw calls, +0 triangles, ≤ 8 lights, no shadow maps, no post-processing. Each `.js` under 15 KB.

## Look at it
`node tools/serve.mjs`, browser 844×390, wait ~3 s. Save to `review/NEON-007c/`:
`a-start`, `a-fwd`, `b-start`, `b-fwd`, `c-start`, `c-fwd` (as in NEON-007), and
`a-closeup.jpg`: `http://localhost:8000/?look=a&cam=0.3,-1.2,1.57,-0.25`.

## Done when
- In `a-closeup` you can count the men **by their lit helmet tops**; faces mostly dark.
- In every view the ceiling is darker than the men's shoulders.
- `node tools/check.mjs NEON-007c` prints PASS, branch pushed, ≤ 5 lines of notes.

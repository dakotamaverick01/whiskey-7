# NEON-011 — One trooper that reads as a 1944 paratrooper (seated + standing)

**Branch:** `neon/011-trooper` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).

## Goal
A new paratrooper figure that, in the dim cabin light, instantly reads as a D-Day 82nd Airborne
trooper, not a generic soldier: netted helmet, square chest reserve, deep back pack with crossing
harness straps, bulging pockets, gear hanging off him. Seated and standing poses. All 19 men use it
(they share one instanced mesh), but **the owner is judging one man up close** before we go further,
so the close-up screenshots matter most.

## Why
The ride is spent looking around the cabin, and the men are the weakest part. The current figure
(`src/scene/trooper-figure.js`, NEON-003) is a fair start but too smooth and slim: the outline is
a plain soldier, and the file is at the 15 KB limit, so it can't grow. Build a new one beside it.

## Your task
1. **Read the references first:** `reference/interior-and-kit.md` (review note at the top; the
   "Silhouette features" ranking and the kit table) and the photos in `reference/photos/`.
   `505-f-company-quorn-1944.jpg` is the uniform and helmet; `paras-seated-in-c47-june-1944.jpg`
   is the seated posture (British kit, so ignore their missing reserve).
2. **New figure in new files** `src/scene/trooper2.js` (+ `src/scene/trooper2-parts.js` if you need
   the room). Export the same two functions with the **exact same conventions, origin, scale and
   vertex-colour palette approach** as `trooper-figure.js` (read its header and the NEON-003 brief's
   "Coordinate convention" and "Standing convention"): `buildTrooperGeometry()` and
   `buildStandingTrooperGeometry()`.
3. **Outline, in priority order** (sizes from the kit table):
   1. **Helmet with net and scrim:** M1C shape (deeper than a dome, slight brim), a net that breaks
      the smooth outline with a few small tufts of scrim. Chin strap down at the jaw.
   2. **Chest reserve:** a square box ~30×25 cm on the belly/lower chest, sticking out 10–15 cm.
   3. **Main T-5 pack on the back** (~50×35×15 cm) and **harness straps** over both shoulders, down
      the chest round the reserve, and between the legs. Straps should read as raised bands.
   4. **Bulging pockets:** big soft lumps on both thighs and the chest (M1942 jacket and trousers).
   5. **Hanging gear:** canteen and entrenching tool at the hips, gas-mask bag under one arm, musette
      bag hanging below the reserve between the legs, knife on the right calf. In the seated pose,
      a **Griswold rifle bag** (long padded case, ~1 m) upright between the knees, held with both hands.
   Plus: blackened face (dark, no features needed), gloves, bloused trousers over jump boots.
4. **Posture:** seated men sit **forward on the seat edge** (the main pack stops them leaning back),
   knees high and apart, head slightly bowed. Standing men lean slightly forward, knees soft, right
   hand up on the static-line snap at the anchor cable (as now).
5. **Small light-catchers:** the cabin is lit by a few dim lamps and rim light. Give the helmet
   shell, the harness buckles / quick-release box and the reserve's edges slightly lighter vertex
   colours so a rim of light catches them. Keep the rest dark and matte.
6. **Switch it on** in `src/scene/stick.js`: import from `trooper2.js` instead of
   `trooper-figure.js`, and keep the old figure reachable with `?oldmen` (same pattern as the
   existing `?boxmen` line). **Change nothing else in `stick.js`.** Don't delete `trooper-figure.js`.

## Allowed files
- `src/scene/trooper2.js` (new)
- `src/scene/trooper2-parts.js` (new, only if needed)
- `src/scene/stick.js` (import + `?oldmen` switch only)
- `review/NEON-011/*` (your screenshots)

## Read first (don't change)
- `src/scene/trooper-figure.js`: conventions, palette, the builder pattern to reuse.
- `src/scene/stick.js` + `stick-moves.js`: how the figures are placed, tinted, stood up.
- `src/scene/cabin-shape.js`: seat height and spacing (seats are 0.62 m apart, so men must stay
  within ~0.55 m wide or they'll clip into each other).

## Budget (phone)
Current: ~26 draw calls, ~65k triangles at the start view. Allowed: **+0 draw calls**, up to
**5,000 triangles per pose** (both poses are drawn for all 19 men, so that's up to +190k; total must
stay under 300k). No new lights, no textures. Each `.js` file under 15 KB.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Save to `review/NEON-011/`:
1. `closeup-seated.jpg`: `http://localhost:8000/?cam=0.25,-1.3,1.57,-0.3` (standing in the aisle
   looking at a port-side man; if the framing misses him, adjust the numbers until one man fills
   about half the screen, and **tell me the values you used**).
2. `closeup-seated-lookb.jpg`: same `cam` plus `&look=b` (red light).
3. `row.jpg`: `http://localhost:8000/?cam=0,3.3,0,0` (the whole stick, looking forward).
4. `standing.jpg`: `http://localhost:8000/?story&t=225` (men stood up and hooked up).
5. `compare-old.jpg`: shot 1's address plus `&oldmen`.

## Done when
- In shots 1–2 the man reads as a 1944 paratrooper by outline alone: netted helmet, chest reserve,
  back pack and straps, lumpy pockets, gear. Clearly better than shot 5.
- No clipping into neighbours or the seat in shot 3; standing men's hands at the cable in shot 4.
- Draw calls unchanged, triangles under 300k on the readout.
- `node tools/check.mjs NEON-011` prints PASS, branch pushed, ≤ 5 lines of notes (include the
  `cam` values and triangles per pose).

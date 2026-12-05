# NEON-010 — Put the real map under the plane: roads, villages, railway, Merderet

**Branch:** `neon/010-real-layout` (new, from `main`) · Follow `AGENTS.md` (how a job runs, never-list, hard rules).

## Goal
The land keeps NEON-008's look (black hedge lattice, pale fields, blackout villages, silver
floods, the fire) but its **layout becomes the real one**: real villages where they were, roads
that run between them, the Paris–Cherbourg railway, the Merderet floods just before the drop
zone, and Sainte-Mère-Église where it really is. Nothing should look drawn at random.

## Why
The owner (iPhone, round 5): "We ride in parallel to a road that arbitrarily cuts across fields... it
feels like rural Iowa... it should at least feel real and not arbitrarily drawn." Today the three
roads (`outside-land.js` §2) are sine waves, the villages (§3) are 3 made-up spots and the floods
(§4) sit at 6,200–7,800 m. The real places are in `reference/real-ground.md` (Grok, checked by
Claude). Claude has already converted them to game coordinates below.

## Coordinates (already converted: use these numbers)
Game metres: `y` = along the path from the coast (the plane flies +y; green light at y ≈ 8,840),
`x` = sideways, **−x = port = door side (north)**, +x = starboard. The real 37 km is squeezed to
8.84 km along the path (×0.239) and to half size sideways (×0.5). That squash is intended.

**Villages** (x, y; size 1 = like NEON-008's villages):
Le Rozel (−403, 353) 0.6 · Les Pieux (−2055, 590) 1.1 · Saint-Germain-le-Gaillard (−792, 1145) 0.6 ·
Grosville (−2278, 1710) 0.6 · Bricquebec (−749, 3757) 1.3 · Magneville (−60, 5317) 0.6 ·
Hautteville-Bocage (646, 6826) 0.6 · Orglandes (721, 7094) 0.7 · Gourbesville (864, 7648) 0.6 ·
Amfreville (1001, 8219) 0.6 · Neuville-au-Plain (−453, 9014) 0.6 · Sainte-Mère-Église (700, 9403) 1.3.
Off the visible strip but used as road ends: Valognes (−3839, 6347), Saint-Sauveur-le-Vicomte
(3232, 5841), Montebourg (−3234, 7988), Sottevast (−3877, 4208), Chef-du-Pont (2175, 9030).

**Roads** (draw as gently curving lines through these points, in order; main = wider and paler):
1. main: Le Rozel → Les Pieux (coast road; extend past both ends roughly parallel to the coast).
2. main: Les Pieux → Saint-Germain-le-Gaillard → Bricquebec.
3. main: Bricquebec → Valognes.
4. main: Valognes → Saint-Sauveur-le-Vicomte (crosses under the path around y ≈ 6,100).
5. main, **N13**: Montebourg → Neuville-au-Plain → Sainte-Mère-Église → continue +x/+y.
6. lanes (narrow, faint): Bricquebec → Magneville → Hautteville-Bocage; Orglandes → Gourbesville →
   Amfreville → La Fière (1180, 8671); Grosville → Saint-Germain; Le Rozel → Saint-Germain.
   Lanes wind; they must not run long and straight alongside the path.
**Railway** (straight-ish, thin dark line with a faint pale bed, no verge hedges):
- Paris–Cherbourg: Montebourg (−3234, 7988) → (−300, 8550) → Chef-du-Pont (2175, 9030). It stays on
  the far (east, +y) side of the Merderet.
- Branch: Sottevast (−3877, 4208) → Bricquebec (−749, 3757) → Saint-Sauveur (3232, 5841).
**Merderet** (river centre line, approximate): (−2370, 7601) → (−1126, 8050) → (−112, 8358) →
La Fière (1180, 8671) → (2036, 8949). Floods: about 250–450 m either side, ragged edges, the
causeway at La Fière as a thin pale raised line across. So the floods now pass under at
roughly t ≈ 245–258 s, right before the green light. The drop zone (0, 8840) is just past them.
**Fire:** move it to Sainte-Mère-Église (700, 9403) (the house is by the church).

## Your task
1. New file `src/scene/outside-land-map.js`: the lists above as data, plus a function that paints
   them **once at load** into one texture with a 2D canvas (e.g. R = road, G = railway,
   B = flood mask, A = village footprint), covering about x −4,500…+4,500, y −300…+10,000.
   Max 1024×2048. Soft line edges so the shader's linear sampling gives smooth roads.
2. In the land shader, replace the sine-wave roads, the three made-up villages and the old flood
   band with lookups into that texture. Keep NEON-008's colours, hedge lattice, farm dots, sheen,
   drowned hedges and the small burning aircraft. Villages: keep `evalVillage`'s look, but only
   evaluate the nearest one or two per pixel (don't loop over all 12).
3. Fields near roads don't need to line up with them; just don't let a hedge line sit on a road.
4. Keep render order, tone mapping and the colour includes exactly as they are.

## Allowed files
- `src/scene/outside-land-map.js` (new)
- `src/scene/outside-land.js`
- `src/scene/outside-land-shader.js`
- `review/NEON-010/*` (your screenshots)

## Read first (don't change)
- `reference/real-ground.md`: what the places are (Grok's notes, Claude's review at the top).
- `src/scene/director.js`: coast passes under at t = 128 s; green light 264 s.
- `src/scene/flak.js`: draws after the land; the searchlights must stay visible over it.

## Budget (phone)
Current: 26 draw calls, 65.4k triangles in the story at 4:10. Allowed: **+0 draw calls**, one
extra texture (≤ 1024×2048), canvas painting at load ≤ 0.3 s on desktop. Each `.js` under 15 KB.
The land pixel shader must not get slower: check fps at `?story&t=245` before and after.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. The story camera sees little land, so use the
debug land check Claude uses: `?debug`, then in the console `__w7.coast.cross(N)` to slide the land
under, and hide the cabin (`__w7.cabin.group.visible = false`), looking down to port then starboard.
Save to `review/NEON-010/`: `map.png` (the painted texture itself, scaled down), `pieux.jpg`
(Les Pieux off to port, ~10 s after the coast), `bricquebec.jpg`, `rail-floods.jpg` (railway and
floods together), `ste-mere.jpg` (fire and N13 to starboard near the end), and `story-250.jpg`
(`?story&t=250`, normal cabin view).

## Done when
- Roads join villages; nothing runs long and straight beside the path; the railway reads as different from roads.
- Floods pass under just before the green light; Sainte-Mère-Église and the fire sit ahead-right at the end.
- `node tools/check.mjs NEON-010` PASS; no console errors; fps at t=245 unchanged.
- Final notes (≤ 5 lines): what changed, draws/tris, anything unsure, "Pushed neon/010-real-layout".

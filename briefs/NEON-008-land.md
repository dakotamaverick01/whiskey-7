# NEON-008 — Rebuild the land: hedgerows, moonlit floods, dark villages, the fire

**Branch:** `git checkout main && git pull && git checkout -b neon/008-land`. Follow `AGENTS.md`.
Commits start with `NEON-008:`. Can run at the same time as NEON-007c (no shared files).

## Goal
After the coast passes under, the owner should see real Normandy bocage at night out the windows: a black
lattice of hedgerows around pale, moonlit fields, a couple of dark villages, then the Merderet floods
sliding under as a silver sheet, and finally the orange glow of the Sainte-Mère-Église fire off to the
right as the green light comes on. Dark, low-contrast, believable. Not a map, not a pattern.

## Why
The current `src/scene/outside-land.js` (your NEON-005, tuned by Claude) reads as blotchy dark-green
polygons on the owner's iPhone ("hexagonal or polygonal shapes of green"). Fields and hedges barely separate,
nothing marks the route, and the three random fires don't match history. Rebuild the look; keep the API.

## Your task
Follow `reference/ground-at-night.md`, **Claude's corrected strip at the top** (not Grok's left/right).
Ground coords as in the current file: `g.x` across (−X = port = door side = left), `g.y` = metres inland.
Story speed 65 m/s, so seconds after the coast × 65 = `g.y`.
1. **Fields and hedges (the main thing).** Fields 100–400 m, roughly rectangular but irregular, edges in
   a few orientations that change patch to patch (no single grid direction, no hexagons). Field interiors
   pale and cool (moonlit grey-green, some lighter, some darker). Hedgerows: solid near-black bands
   ~5–8 m wide with a soft edge, plus a faint pale rim on the side facing the moon (moon is low on the
   port side) and a slightly darker strip on the far side, so they read as walls, not lines.
2. **Coast strip** 0–1,000 m inland: keep the beach, dunes and surf you have; low open fields behind.
3. **Villages:** two dark clusters (at ~45 s and ~80 s, one each side of the path): small dark blocks
   with pale roofs, one lighter road through each, a church as a slightly larger pale roof with a long
   thin dark shadow cast away from the moon (+X). Blackout: **no lights**.
4. **Roads:** 2–3 faint pale tracks, slightly lighter than the fields, following the hedges.
5. **Merderet floods**, 95–120 s (≈ 6,200–7,800 m): one large irregular band of water **crossing under
   the path**, running roughly north–south (along x), visible out both sides, drowned hedge tops faintly
   breaking it. Moon glint makes it brightest out the port (door) side. Brightest thing on the ground,
   but no white splotch (Claude had to dim the old one ~5×).
6. **Sainte-Mère-Église fire** at about `g = (+700, 9000)`: a small town cluster with one burning
   building: a flickering orange core and a wide soft orange glow (~150–250 m) on the roofs and fields
   around it, visible out the starboard windows from ~110 s. Remove the three random fires. One or two
   tiny far-off orange points (burning aircraft) are optional.

## Allowed files
- `src/scene/outside-land.js`
- `src/scene/outside-land-shader.js` (new, only if you need to split for the 15 KB limit)
- `review/NEON-008/*` (your screenshots)

## Read first (don't change)
- `reference/ground-at-night.md`: what's below and when; colours.
- `src/scene/director.js`: coast passes under at 128 s, red at 200 s, green at 264 s.
- `src/scene/outside.js`, `outside-shared.js`: the sea it draws over; moon direction.

## Keep (the rest of the scene depends on these)
- `ctx.coast.cross(inSeconds)` API exactly as now. Dome radius 370, `renderOrder = -15` (draws before the flak),
  `fog: false`, the tone-mapping and colour-space includes at the end of the shader, `discard` where there's sea.
- Static patterns: nothing on land may scroll or crawl (only water ripple and fire flicker move).

## Budget (phone)
Now: +1 draw call, ~1k triangles for the land. After: **same** (+0 draw calls). At most 4 texture
lookups per pixel (one generated texture ≤ 256×256 is fine). No lights. Each `.js` under 15 KB.

## Look at it
`node tools/serve.mjs`, browser 844×390. Save to `review/NEON-008/`:
1. `coast.jpg`: `?story&t=130&cam=0,1.5,1.57,-0.35` (coast just behind, first fields; port windows)
2. `bocage.jpg`: `?story&t=165&cam=0,1.5,1.57,-0.35` (hedge lattice, a village)
3. `bocage-stbd.jpg`: `?story&t=175&cam=0,1.5,-1.57,-0.35` (starboard side)
4. `floods.jpg`: `?story&t=230&cam=0,1.5,1.57,-0.35` (silver water under the door side)
5. `fire.jpg`: `?story&t=255&cam=0,1.5,-1.57,-0.25` (starboard: the fire and its glow)
6. `door.jpg`: `?story&t=240&cam=-0.2,3.0,1.57,-0.3` (through the open door)

## Done when
- At window size the hedgerows read as a dark lattice around paler fields; no hexagons, no repeating pattern.
- Floods cross under and shine without a white blob; the fire glows off to starboard near the end.
- Searchlights still draw over the land during flak.
- `node tools/check.mjs NEON-008` prints PASS, branch pushed, ≤ 5 lines of notes.

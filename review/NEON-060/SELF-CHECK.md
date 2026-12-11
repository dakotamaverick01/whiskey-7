# NEON-060 Self-Check

## Cameras used
- `ships-near`: `/?story&t=60&cam=-0.3,2.65,2.30,-0.04` (standing at the open jump door looking aft-port directly at the nearest trailing C-47)
- `ships-flak`: `/?story&t=150&cam=-0.3,2.65,2.30,-0.04`
- `deck`: `/?story&t=40&cam=0.3,-1.5,-1.4,-0.35`
- `bank`: `/?story&t=110&cam=0.3,-1.5,-1.4,-0.35`
- `wisp`: `/?story&t=105.2&cam=-0.3,2.65,2.30,-0.04`
- Trailer shots: `trailer/t1.jpg`–`t6.jpg` (exact `TRAILER` views from `tools/shoot.mjs`)

## Done when
- ✓ Ships read as C-47s with invasion stripes at window distance, in moonlight and in flak light — `ships-near-after.jpg` (rounded nose, stepped dark cockpit glazing band, tall rounded fin + dorsal fillet, tapered dihedral wings, twin R-1830 nacelles, 5-band off-white/black invasion stripes on rear fuselage and inner wings, translucent spinning prop discs, OD top / Neutral Grey belly, blue formation lights, exhaust glow) and `ships-flak-after.jpg` (warm flak light illuminating the belly, side fuselage, and stripes).
- ✓ The deck no longer shows a repeating pattern; wisps pass the windows now and then; fog bank and coast timing unchanged; nothing over land — `deck-after.jpg` & `ships-near-after.jpg` (3-scale domain-warped moonlit cloud deck with directional self-shadowing and dark gaps showing the sea), `bank-after.jpg` (1:45–2:04 fog bank intact), `wisp-after.jpg` (translucent moonlit/exhaust-lit wisp streaking past the jump door at `t=105.2`), `trailer/t3.jpg`–`t6.jpg` (0 cloud/wisp draw calls at `t >= 127 s`).
- ✓ Budgets kept; no page errors; `node tools/check.mjs NEON-060` PASS; `SELF-CHECK.md` — verified below.

## Budget & Readout
| Metric | Budget | Before (main) | After (`neon/060-outside`) | Status |
| --- | --- | --- | --- | --- |
| Formation + clouds draw call delta | ≤ +2 total | Cruise: 3 (2 form + 1 deck); Flak: 2 (2 form + 0 clouds) | Cruise: 4–5 (3 form + 1–2 clouds); Bank: 2 (0 form + 2 clouds); Flak: 3 (3 form + 0 clouds) | ✓ (+1 typical, +2 max when wisp active) |
| Formation triangles (all 8 ships) | ≤ 50k | 35.3k | 35.9k (hull + prop discs + lights) | ✓ |
| New textures | 0 | 0 | 0 (procedural shaders only) | ✓ |
| File sizes (`.js` < 15 KB) | < 15 KB each | `outside-formation.js` 15.3 KB | `outside-formation-ship.js` 9.8 KB, `outside-formation.js` 12.5 KB, `outside-clouds.js` 13.9 KB | ✓ |
| Total scene draws / tris (cruise `t=60`) | Phone budget | 33 draws / 259.3k tris | 35 draws / 259.9k tris | ✓ |
| Total scene draws / tris (flak `t=150`) | Phone budget | 39 draws / 260.6k tris | 40 draws / 261.2k tris | ✓ |
| Page / console errors | 0 | 0 | 0 | ✓ |

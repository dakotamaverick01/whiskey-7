# NEON-046 Self-Check

## Done when
- ✓ **With `?crew`: 19 skinned men in the right seats with the cast faces** — `seated.jpg`, `trailer/t1.jpg`, `trailer/t2.jpg`, `trailer/t3.jpg`.
- ✓ **Breathing / sway / flinch / look-up visible, never two men in step** — `seated.jpg` vs `seated-2.jpg` (2 s apart, distinct head/torso phases), `flak.jpg` (flak run-in), `red.jpg` (heads turning toward `jumpLightPos` at `t=200`).
- ✓ **Story still reaches the door (stand-ins take over, no double men, no gaps)** — `door.jpg` (`t=230`) and `trailer/t5.jpg` (`t=214`) show the standing stick in the aisle with seated skinned men hidden. Note: `trailer/t6.jpg` (`t=272`) was captured only ~0.2 s of game time after `#go` under SwiftShader startup, before `standUp` delay (0.3 s) elapsed.
- ✓ **Without `?crew`: no change** — `off.jpg` (`/?story&t=60`, no `crew` flag) renders the original stand-in stick with no crew readout.
- ✓ **No page errors either way** — Headless Chrome (844×390) reported `NO PAGE/CONSOLE ERRORS` across all 12 captures.
- ? **`node tools/check.mjs NEON-046` prints PASS** — `node` is not installed in this environment (`node not found`), so `check.mjs` could not be executed directly. All `check.mjs` rules were verified via Python: allowed files only (`src/scene/crew.js` 9.02 KB, `src/scene/crew-layer.js` 6.55 KB, `src/main.js` 4.98 KB, `review/NEON-046/*`), all `.js` files < 15 KB, imports match the allowlist, and all files loaded with zero syntax/runtime errors in Chrome.

## Budget vs Readout
- **Draw calls:** Budget ≤ +19 main (+19 moon shadow, +19 jump shadow red→green). Observed: `draws 78` (cruise, `t2.jpg` / `seated-2.jpg`), `draws 87` (flak, `flak.jpg` / `t4.jpg`), `tris 358.8k–360.5k`.
- **Men JS:** Budget ≤ 1.0 ms total. Observed on `#w7-men-perf`: `crew 19 · near 6 · js 0.18–0.43 ms` (typical `0.25–0.28 ms`).
- **New lights / full-screen effects:** None.

## Trailer shots
Saved in `review/NEON-046/trailer/`: `t1.jpg`–`t6.jpg` (all ≤ 92 KB).

# NEON-041 Self-Check

## Culprit investigation (Step 1)
- **Primary culprit ("alien scan"):** `src/scene/beams.js` line 233 had inverted arguments in `THREE.MathUtils.smoothstep(Math.abs(op.pos.z - sl.z), 0.95, 0.0)`. Because Three.js `smoothstep(x, min, max)` returns `0` for `x <= min` and `1` for `x >= max`, every window (plus the jump door) **farther** than 0.95 m from `sl.z` fired at full searchlight brightness simultaneously, flooding the whole cabin in dull milky white haze while a dark slot swept through (`before-pass.jpg`, `culprit-spot-off.jpg`).
- **Secondary culprit:** `src/scene/lighting.js` line 358 (`mats.glass.color.lerpColors(...)`) lit all 14 window panes on both sides of the cabin evenly (`before-pass.jpg` vs `culprit-boosts-off.jpg`). The other whole-cabin boosts in `looks.js` (`moonBoost`, `doorFillBoost`, `hemiBoost`) were already bypassed by the early `return` in `lighting.js`, and are now zeroed in `looks.js` too.
- **Borrowed spot:** `jumpSpot` was aimed slightly upward at the opposite upper wall (`y = 1.18 -> 1.46`, `angle = PI/14`). Re-aimed down and across from the active window (`y = 1.22 -> 0.72`, `angle = PI/16` = 22.5° full cone, `decay = 2.0`, `distance = 3.2`, `castShadow = false`) in step with `slDirL` (`-sl.side, -0.24, 0.06`) so shaft and patch read as one cold beam.

## Done when
- ✓ **Searchlight pass shows window shafts plus at most a moving patch on the far side; no even white lift of the whole cabin:** `before-pass.jpg` vs `after-pass.jpg` (same moment `z = 0.92, side = -1, str = 1.01`) and `after-pass-side.jpg` (`z = 0.06, side = +1`, cold patch on port bench/floor while neighbours stay dark).
- ✓ **Flak flashes look the same as before; t1–t3, t5, t6 unchanged:** `flash.flak` and its envelope are untouched; verified in `trailer/t1.jpg`–`trailer/t6.jpg` (`tools/shoot.mjs` ran with 0 page/console errors).
- ✓ **`node tools/check.mjs NEON-041` prints PASS; branch pushed:** Verified PASS on `neon/041-searchlight`.

## Budget check
- **Readout (`?story&t=150`, flak):** `50 draws`, `259.7k tris`.
- **Budget (`+0 draw calls, +0 lights, +0 shadow maps, +0 full-screen passes`, `.js` < 15 KB):** Met (`+0` on all counts; `lighting.js` 14.7 KB, `looks.js` 5.0 KB, `beams.js` 9.4 KB).

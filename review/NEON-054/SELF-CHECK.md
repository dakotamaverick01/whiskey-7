# NEON-054 Self-Check

## Diagnosis (from `&rimdebug` and `&rimdebug=w`)
`lab-debug-w.jpg` (`&rimdebug=w`) shows `w7_skin` (slot 6) is cleanly `0.01` (black, zero rim) with no triangle-boundary interpolation bleeding onto the face. `lab-debug-before.jpg` (`&rimdebug`) proves the thin bright outlines around the face come from two sources: (1) `w7Fres = pow(1.0 - w7NdV, 3.5)` spiking to `1.0` at extreme grazing angles (`NdV -> 0`) on the thin webbing chin strap (`w7_webbing`, 0.68) hugging the jaw/cheeks and the tightly rolled steel helmet brim (`w7_helmet`, 0.96); and (2) `w7Up` leaving 52% rim on downward-facing undersides (`vObjNy < 0`, e.g. under the helmet brim) plus unconditional additive rim glow on shadowed straps in front of dark faces. Replacing the cliff with a grazing-rolled band (`pow(1.0 - w7NdV, 2.8) * smoothstep(0.02, 0.14, w7NdV) * 0.92`), tightening upward bias (`w7Up`), and attenuating rim in deep shadow (`w7Lit`) kills the wire outlines while keeping the helmet dome and shoulder wrap within ±15%.

## Done when
- ✓ **No thin bright lines on face edges in any of the after shots, near or far men, in all three looks.**
  - `lab-face-before.jpg` → `lab-face-after.jpg` & `lab-debug-before.jpg` → `lab-debug.jpg`: brim wire and chin-strap outline gone.
  - `crowd-before.jpg` → `crowd-after.jpg`: near and far rows down both benches clean.
  - `crew-a-before.jpg` → `crew-a-after.jpg` (warm), `crew-b-before.jpg` → `crew-b-after.jpg` (red), `crew-c-before.jpg` → `crew-c-after.jpg` (blue flak): all three looks clean.
- ✓ **Helmets and shoulders still carry a visible rim; side by side, the look is the approved one minus the lines.**
  - Pixel comparison on `lab-face-before.jpg` vs `lab-face-after.jpg` (and `lab-debug-before.jpg` vs `lab-debug.jpg`):
    - Helmet dome: debug p95 `52.2 → 47.0` (−10.0%), lit mean `22.7 → 21.5` (−5.4%) — within ±15%.
    - Shoulders: debug p95 `38.2 → 36.7` (−4.0%), lit mean `21.7 → 21.5` (−0.7%) — within ±15%.
    - Brim & chin strap: debug p95 `60.0 → 41.8` (−30.3%), lit mean `20.6 → 15.7` (−23.8%) — hard lines removed.
- ✓ **No page errors; `?crew`, `?animlab`, `crowd=19` all still load.**
  - All headless captures (`animlab`, `animlab&rimdebug`, `animlab&rimdebug=w`, `ridetest&crowd=19`, `story&t=60/150/205&crew`, trailer `t1`–`t6`) completed with 0 page errors and 0 console errors.
- ✓ **`node tools/check.mjs NEON-054` prints PASS, `SELF-CHECK.md` saved, trailer shots `t1`–`t6` saved.**

## Readout vs Budget
- `?animlab&cam=front`: `draws 49 · tris 391.8k` (0 new draw calls, 0 new textures/passes).
- `?story&t=60&crew&cam=0.1,-1.6,1.9,-0.12`: `draws 79 · tris 359.4k` (0 new draw calls; ≤ 120 budget).
- Shader: single program (`w7-trooper-skin-v3`), +2 `smoothstep` + 1 `dot` in fragment shader, no loops.
- File sizes: `src/scene/trooper-rim.js` 2.6 KB, `src/scene/anim-lab.js` 13.7 KB (both < 15 KB).
- Review JPGs: 77–108 KB each (all ≤ 300 KB). Trailer shots saved in `review/NEON-054/trailer/t1.jpg`–`t6.jpg`.

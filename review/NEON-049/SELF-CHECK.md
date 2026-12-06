# NEON-049 Self-Check

## Done when
- ✓ **Lines appear at hook-up, sag naturally, follow their men, and trail out of the door after the jump; no line through a body:**
  - `hooked.jpg` (`/?story&t=222`) vs `off.jpg` (`/?story&t=222&nolines`): static lines and snap hooks appear on the overhead anchor cable (`x = 0, y = 1.74`) once standing men enter the aisle at/after 216 s, curving over the right shoulder with 8.5–11.8 cm slack clear of helmets and heads.
  - `shuffle.jpg` (`/?story&t=258`): hooks slide aft along the cable with their men as the stick moves toward the door.
  - `out.jpg` (`/?story&t=272`): gone men's hooks stack at the aft cable end by the door with ~1.2 m loose lines swinging and trailing cleanly out through the open doorway.
- ✓ **No page errors:** 0 page errors and 0 console errors across all 10 captured views (`hooked`, `shuffle`, `out`, `off`, `trailer/t1..t6`).
- ✓ **Readout within budget:**
  - Draw calls: `off.jpg` = 50 draws, `hooked.jpg` = 51 draws → **+1 draw call** (budget: +1; `castShadow = false`, so +0 in shadow pass).
  - Triangles: `off.jpg` = 257.2k tris, `hooked.jpg` = 257.7k tris → **+532 triangles (+0.5k)** for all 19 ribbons + 19 snap hooks (budget: < 3k).
  - Per-frame JS: `static-lines.update()` avg **0.022 ms/frame** over 2,000 iterations (budget: < 0.15 ms).
  - File size: `src/scene/static-lines.js` is 12.9 KB (budget: < 15 KB).
- ✓ **`node tools/check.mjs NEON-049` prints PASS**, `SELF-CHECK.md` saved, trailer shots `trailer/t1.jpg`–`t6.jpg` saved (all JPGs 46–100 KB, ≤ 300 KB).

# NEON-015e — Calmer beams, a searchlight that reads, and phone fps back above 50

> **NOT READY YET.** Starts after NEON-015d is merged, and after Claude fills in fix 4 from the owner's phone fps test.
> The owner: don't send this until the review page job card says "Ready".

**Branch:** `git checkout main && git pull && git checkout -b neon/015e-beams-and-fps`. Follow `AGENTS.md`.
Commit messages start with `NEON-015e:`. Run `node tools/check.mjs NEON-015e`. Model: Gemini 4 Neon.

## Why
The owner's iPhone test of the beams (NEON-015c): **"It really does feel like real light in hazy air."** Three problems
with them, and fps has fallen: 60 → 40 → **~31 in flak** (budget: 50 typical, 30 worst). It's fine until the flak.

## Fix list
1. **Beams too strong between flashes.** Between flak flashes they're faint ambient moonlight. Lower the calm level
   in `beams.js` (`calm`, ~0.18 now; aim for about half). Keep the flash flare as it is.
2. **Beams jump abruptly from one side of the cabin to the other.** Find why they switch sides (the light direction
   changing with a flash or a bank, the `inward` fade in `beams.js` being too sharp, or both) and ease the change
   over about 1 s instead of snapping.
3. **The roving searchlight passing through the cabin "doesn't really look like anything."** Watch the windows at
   `?story&t=180` to ~230. Make it read as one hard, cold beam sliding across the cabin through the windows for a
   second or two. If it can't read inside this budget, remove its inside effect and say so. Don't touch `flak*.js`.
4. **fps in flak.** _(Claude fills this in from the owner's test with `?off=` / `?shadows=0` / `?post=0` / `?pr=1.5`.)_

## Allowed files
- `src/scene/beams.js`, `src/scene/shadows.js`, `src/scene/lighting.js`, `src/scene/lighting-lamps.js`
- `briefs/NEON-015e-beams-and-fps.md` (don't edit)
- `review/NEON-015e/*`

## Budget (phone)
Draws ≤ 110, readout triangles ≤ 520k. No new lights. Nothing may cost more than it does now. Each `.js` under 15 KB.

## Look at it
Save to `review/NEON-015e/`: the six trailer shots (`node tools/shoot.mjs . <dir> trailer`), plus `calm.jpg`
(`?story&t=150` looking aft, between flashes) and `searchlight.jpg` (fix 3, mid-sweep).

## Done when
- Beams faint between flashes, no abrupt side switch, the searchlight sweep reads as a beam (or its inside effect is
  gone); fix 4 as written.
- `node tools/check.mjs NEON-015e` prints PASS, branch pushed, ≤ 5 lines of notes with draws/tris at t4 and t5.

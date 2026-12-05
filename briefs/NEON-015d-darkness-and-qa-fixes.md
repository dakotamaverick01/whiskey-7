# NEON-015d — Dark, not black: lift the cabin's black areas, plus four faults from QA-001

**Branch:** `git checkout main && git pull && git checkout -b neon/015d-dark-not-black`. Follow `AGENTS.md`.
Commit messages start with `NEON-015d:`. Run `node tools/check.mjs NEON-015d`. Model: Gemini 4 Neon.

## Why
NEON-015c is merged: the beams now show (aisle, red light, door, and big in flak flashes) and triangles are down to
~465k. The owner tested shadows on his iPhone: **"Shadows and lighting look amazing but it's very very dark. The rear of
the plane reads as just black, not dark but black."** The Scout test (QA-001, `qa/QA-001.md`, screenshots in
`qa/QA-001-shots/`) found the same thing plus a few faults. The owner wants it low-key and dramatic, **not brighter
overall and not "brighter at the back"** (he rejected that once). The goal is **dark you can see into**: shapes in
the shadows, the door and rear bulkhead readable, no flat black areas, the pools of light still the brightest thing.

## Fix list
1. **Black areas → dark.** Worst places: the rear of the cabin and the door (t1, t5, QA 00-15), the port ceiling and
   upper wall (QA fault 4: a hard split down the ceiling spine, port side pitch black for 0:00–3:15), the forward
   bulkhead (QA 01-00-look-behind). Lift the **shadow floor**, not the highlights: a little more cold bounce /
   hemisphere fill, a faint fill near the rear bulkhead and door, soften the ceiling split so the port side falls off
   gradually. In every trailer shot you should be able to make out the shapes of ribs, seats, men and the door in the
   darkest third of the frame. Lamp pools, window light and beams must stay clearly brighter than the fill.
2. **Red jump bulb stays lit on green** (QA fault 2): at green light (`?story&t=272`) the red lamp/glow on the upper
   wall is still bright red. When the light goes green, the red lamp's bulb, glow and bloom go off. Also check free
   roam `/` in Look A: QA saw a red strip down the aisle floor and red on the ribs (fault 10); red belongs only to
   the red-light phase.
3. **Light leak at the forward bulkhead** (QA fault 5): `?story&t=60`, turn round to look forward (QA
   `01-00-look-behind.jpg`): a vertical
   blue-grey strip along the right edge of the bulkhead. Find what's leaking (moon through a gap, a beam, or the shell)
   and stop it.
4. **White rectangles under the starboard windows at red light** (QA fault 7, `qa/QA-001-shots/03-30-story.jpg`,
   lower right): two bright grey/white panels. Find what they are; if it's a part that shouldn't glow, fix its light or
   material.

**Not in this job:** the men's looks (tier 4 replaces them), grain, the wing's stripes (they're the real invasion
stripes), anything outside the cabin.

## Allowed files
- `src/scene/lighting.js`, `src/scene/lighting-lamps.js`, `src/scene/looks.js`
- `src/scene/shadows.js`, `src/scene/beams.js`
- `src/scene/cabin-shape.js`, `src/scene/cabin-detail.js` (**only** to close the leak in fix 3 or fix the panels in
  fix 4; say what you changed)
- `briefs/NEON-015d-darkness-and-qa-fixes.md` (don't edit)
- `review/NEON-015d/*`

NEON-019 is changing `cabin.js` and adding `surfaces.js` at the same time: don't touch those.

## Budget (phone)
Draws ≤ 110, readout triangles ≤ 520k at the worst shot. **No new shadow-casting lights** (moon + jump spot only).
At most 2 new plain lights. Each `.js` under 15 KB. The owner's iPhone dropped from 60 to ~40 fps on a second run, so
don't add cost; say in your notes if anything you add is expensive.

## Look at it
Save to `review/NEON-015d/`: the six trailer shots (`node tools/shoot.mjs . <dir> trailer`, or the same addresses at
844×390), plus `fwd-bulkhead.jpg` (fix 3 view) and `green-red-bulb.jpg` (`?story&t=272` looking at the jump light).

## Done when
- No flat black areas in the six trailer shots; the door and rear readable in t1 and t5; pools still read as pools.
- Red bulb dark at green; no leak at the forward bulkhead; no white panels at red light.
- `node tools/check.mjs NEON-015d` prints PASS, branch pushed, ≤ 5 lines of notes with draws/tris at t1 and t5.

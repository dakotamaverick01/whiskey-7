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

**Added 5 Dec ~10:30 from the owner's iPhone test of 015c (review page note r13).** He likes them: "it really does feel
like real light in hazy air." Three problems, plus fps:
5. **Beams too strong between flashes.** Between flak flashes they're meant to be faint ambient moonlight. Lower the
   calm level in `beams.js` (`calm` is ~0.18 now; aim for about half) and keep the flash flare as it is.
6. **Beams jump abruptly from one side of the cabin to the other.** Find why they switch sides (the light direction
   changing with a flash or a bank, the `inward` fade in `beams.js` being too sharp, or both) and make the change
   ease over about 1 s instead of snapping. Lowering fix 5 will help; this fix is about the switch itself.
7. **The roving searchlight passing through the cabin "doesn't really look like anything."** Find what the cabin
   shows when a searchlight sweeps over the plane (`?story&t=180` to ~230, watch the windows). Make it read as one
   hard, cold beam sliding across the cabin through the windows, for a second or two. If you can't make it read
   inside this budget, remove its inside effect and say so in your notes. Don't touch `flak*.js`.
8. **fps: The owner now sees ~35 on the iPhone in flak** (budget: 50 typical, 30 worst). Add two URL switches for his
   phone test: `?beams=0` hides the beams and `?shadows=0` turns the shadow maps off. Don't add cost anywhere;
   if fixes 5–7 can make anything cheaper, do it, and name in your notes what you think costs the most.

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
844×390), plus `fwd-bulkhead.jpg` (fix 3 view), `green-red-bulb.jpg` (`?story&t=272` looking at the jump light) and
`searchlight.jpg` (fix 7, mid-sweep).

## Done when
- No flat black areas in the six trailer shots; the door and rear readable in t1 and t5; pools still read as pools.
- Red bulb dark at green; no leak at the forward bulkhead; no white panels at red light.
- Beams faint between flashes, no abrupt side switch, the searchlight sweep reads as a beam (or is removed);
  `?beams=0` and `?shadows=0` work.
- `node tools/check.mjs NEON-015d` prints PASS, branch pushed, ≤ 5 lines of notes with draws/tris at t1 and t5.

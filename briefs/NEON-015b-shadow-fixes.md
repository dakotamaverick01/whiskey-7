# NEON-015b — Shadow fixes: get the window light onto the men, stop the leak, make the beams show

**Branch:** keep working on `neon/015-shadows-beams` (don't make a new one):
`git fetch origin && git checkout neon/015-shadows-beams && git pull`, then copy this brief onto your branch so
`check.mjs` can find it: `git checkout origin/main -- briefs/NEON-015b-shadow-fixes.md`.
Follow `AGENTS.md`. Commit messages start with `NEON-015b:`. Run `node tools/check.mjs NEON-015b`.

## Where it stands
Good foundation: `check.mjs` PASS, draws 48–64 (cap 110), the shadow plumbing, the trooper depth material and the
`?shadows=0` switch all work. **t4_flak is exactly the look we want**: a sharp window patch of cold light on a
man and the wall. But only t4 (and a little of t6) changed. The brief needed four of six.

Claude's screenshots, before (02-film-look, grade 1) above, yours below: `briefs/img/NEON-015b/*.jpg` on `main`. Look at
all six before you start, without copying them to your branch: `mkdir -p /tmp/015b && for f in $(git ls-tree
--name-only origin/main briefs/img/NEON-015b/); do git show origin/main:$f > /tmp/015b/$(basename $f); done`.

## Fix list
1. **Window patches don't reach the men or the floor (t1, t2, t3).** You fixed the moon at
   `MOON_REST_POS` (port side, ~44° up) and this overrides every look's `moonPos`/`moonTarget`. At 44° the
   light drops onto the port seats right under the windows, so the cabin just gets darker. Fix:
   - Keep each look's moon colour and side, but bring the moon **low, ~20–25° above the horizon** (the real
     moon that night was low; GROK-002 / `reference/views-and-stick.md`) so light through one side's windows
     crosses the aisle and lands on **the men on the opposite bench and the floor between them**.
   - Pick the side so the patches show in `t2_faces` and `t3_coast` (both look across the cabin). Keep the
     target at the cabin centre so the shadow frustum stays fitted.
   - Aim: in t2 and t3, at least two clear, sharp-edged window shapes of cold light on men or floor.
2. **Light leak: a bright dashed line along a stringer** (t2 upper right, t4 middle, also at grade 2). Light
   is getting through a seam in the hull. Find it (try `normalBias` 0.02 → 0.005 first, then `shadowSide =
   DoubleSide` on the hull material). If it still leaks, add **one invisible shadow-only shell** in
   `shadows.js`: a slightly larger copy of the hull outside it, `castShadow` on, material with
   `colorWrite: false, depthWrite: false`, with holes only at the windows and the door. No acne afterwards.
3. **Beams don't show in any shot.** `uStrength` 0.08–0.26 is too faint. Raise it so beams are **faintly visible
   in t3** and **clearly visible in t4 during a flash**, core just touching the bloom threshold. Check t4 at
   `&grade=2`: no solid white bar. Once fix 1 lands, check each beam still joins its window to its patch.
4. **Jump-light silhouettes don't show (t5, t6), and t1/t5 just got darker.**
   - t6 (camera behind the stick, looking at the door) is the money shot: the green spot at the door should
     throw the walking man's **long shadow back along the floor toward the camera**. Right now the light only
     reaches about a metre from the door. Give the spot the reach to light the aisle floor back to the camera
     (raise `distance`/lower `decay`, keep the cone).
   - t5: lit rims on the standing men with their shadows on the men in front.
   - The aisle floor in t1 and t5 went to pure black, which flattens the depth. A faint moon patch or spot
     falloff on the floor is enough. Overall still no brighter than 02-film-look.

## Allowed files
Same as NEON-015 (they're all changed on this branch), plus this brief:
- `src/core/renderer.js` (shadow map + `?shadows=0` only)
- `src/core/perf.js` (readout only)
- `src/main.js` (register the two modules only)
- `src/scene/lighting.js`
- `src/scene/shadows.js`
- `src/scene/beams.js`
- `briefs/NEON-015b-shadow-fixes.md` (the copy you made above; don't edit it)
- `review/NEON-015/*` (overwrite your screenshots)

## Budget (phone)
Unchanged: up to 110 draw calls at the worst shot, 2 shadow-casting lights (moon 2048, spot 1024), each `.js`
under 15 KB. The readout's triangle count includes the shadow passes (now up to ~620k at t5); don't let it grow
much past that. If you add the shell (fix 2), it's one draw in the shadow pass only.

## Look at it
Same seven screenshots as NEON-015, same addresses, saved over your old ones in `review/NEON-015/`, plus
`t4_flak_g2.jpg` (`t4_flak` address + `&grade=2`). Retake t4 until a flash is going off.

## Done when
- Next to `reference/trailer-shots/02-film-look/`, at least four of the six shots visibly change for the better:
  window patches on men and floor (t2, t3, t4), beams visible (t3 faint, t4 clear), long silhouette on the
  floor in t6.
- No dashed leak line, no acne, cabin overall no brighter than before.
- `node tools/check.mjs NEON-015b` prints PASS, branch pushed, ≤ 5 lines of notes with draws at t4 and t5.

# NEON-015c — Window light that lands on the men, and beams you can see

**Branch:** NEON-015b is merged, so start fresh from `main`:
`git checkout main && git pull && git checkout -b neon/015c-window-light`.
Follow `AGENTS.md`. Commit messages start with `NEON-015c:`. Run `node tools/check.mjs NEON-015c`.

## Where it stands
015b is on `main` (Claude merged it 5 Dec): the leak line is gone, t6 now has green spill down the starboard side,
t1/t5 get faint cold floor patches, draws 55–74. Trailer shots: `reference/trailer-shots/05-shadows/` (compare with
`04-wing-flak/`). **Two things from 015b still don't show at all, and they're the point of tier 2:**
- **t2 and t3: no window-shaped patches on the men.** Same as before 015b.
- **Beams: not visible in any shot**, yours or Claude's, including your t4 flash.

**This is the last round on this line.** If these two don't visibly land, tier 2 stops here and the beams are removed.

## What Claude found (start here)
- The outer shadow shell is **not** the cause: with `outerShell.castShadow = false`, t2/t3 look the same.
- With the moon moved to **port** (`MOON_REST_POS = (-6.8, 3.4, -1.5)`) and `MOON_PATCH_GAIN` raised to 5, the moon
  light reaches the starboard men in t2 — but as a **soft blue wash over their lower bodies, not window shapes**.
  So light gets in, but the hull is not blocking it between the windows. Most likely the hull (or the wall panels
  between windows) is receive-only or isn't in the moon's shadow map. Check which meshes have `castShadow` in
  `shadows.js` (`RECEIVE_ONLY`, the `mats.wood` rule; set any flags there, not in the cabin files) and look at the moon's shadow camera locally with a
  `THREE.CameraHelper` (don't commit the helper).
- **Geometry:** one moon can't put patches on both benches. A **port** moon lights the **starboard** men, which are
  exactly what t2 looks at (fix target). In t3 the port bench then sits in shadow against bright windows — fine,
  that's a silhouette shot. Use a port moon, low (~20–25°), angled a little fore-to-aft.

## Fix list
1. **Sharp window patches on the men (t2), floor (t1/t5).** Make the hull between the windows block the moon so
   each window throws its own sharp-edged shape. Aim: in t2, at least two clear window shapes of cold light on
   the starboard men's helmets, shoulders or chutes. Keep `MOON_PATCH_GAIN` modest (≤ 2): sharp patches, not a wash.
2. **Beams visible.** Once fix 1 works, check every beam runs from its window to its patch. Raise strength until
   beams are **faint but clear in t2 and t3**, and **clearly visible in t4 during a flash** (retake t4 until a flash
   is going off). Check `&grade=2`: no solid white bars. If beams still can't be seen without looking like grey
   slabs, say so in your notes rather than forcing it.
3. **Triangles.** The readout is up to 674k at t5/t6 (the phone budget says 600k, shadow passes included). Bring
   the worst shot back to ≤ 620k: e.g. the far men and seats don't need to cast into the spot's map, or skip
   tiny cabin details as shadow casters.

## Allowed files
- `src/scene/lighting.js`
- `src/scene/shadows.js`
- `src/scene/beams.js`
- `briefs/NEON-015c-window-light-and-beams.md` (don't edit)
- `review/NEON-015c/*`

## Budget (phone)
Draws ≤ 110 at the worst shot; triangles on the readout ≤ 620k; still 2 shadow-casting lights (moon 2048, spot
1024); each `.js` under 15 KB. Cabin overall no brighter than `05-shadows`.

## Look at it
Save to `review/NEON-015c/`: `t1_aisle`, `t2_faces`, `t3_coast`, `t4_flak` (during a flash), `t4_flak_g2`, `t5_red`,
`t6_door` (same addresses as `tools/shoot.mjs` trailer shots, at 844×390).

## Done when
- t2 shows sharp window patches on the men; beams visible in t2/t3 (faint) and t4 (clear, in a flash).
- No leak line, no acne; worst-shot triangles ≤ 620k.
- `node tools/check.mjs NEON-015c` prints PASS, branch pushed, ≤ 5 lines of notes with draws/tris at t4 and t5.

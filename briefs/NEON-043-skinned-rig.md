# NEON-043 — The dressed man on a skeleton (skinned rig export)

**Model:** Gemini 4 Neon · **Branch:** `neon/043-skinned-rig` (new, from `main`) · Follow `AGENTS.md` ("Blender route")
and `tools/blender/README.md`, **especially the new section "Rig and clips"** (it is the contract for this job).

## Goal
Today `assemble.py` bakes the dressed man into one frozen pose, so in the game he can only snap between poses. This
job keeps him on his skeleton: the same approved man (`?newman` look), exported as a **skinned mesh** (the mesh glued
to the bones, so moving a bone bends the body and carries the kit), in a near and a far version, for all three faces.
Other jobs (clips, the Clip lab) are being built at the same time against the contract, so follow it exactly.
Single-item brief on purpose: it is the foundation every crew stage stands on.

## Your task
1. **Rig export mode** in `assemble.py`: `--rig` writes `assets/men/rig/trooper_<face>.glb` for `--body body_clean.glb`
   / `body_full.glb` / `body_streak.glb` (face name = the part after `body_`). Add `--all-faces` to write all three in
   one run. The current baked export (`trooper_mock.glb`, default seated_b) must still work unchanged without `--rig`.
   If `assemble.py` gets long, put the new code in a new `tools/blender/rig_export.py` imported by it.
2. **SLIM into the rest pose:** apply the SLIM table, then make that the rest pose with the meshes deformed to match
   ("apply pose as rest"). Change SLIM so it scales **width and depth only, never bone length** (look at each bone's
   own axes); keep the look the owner approved. Print the man's height before and after (must not change by more than 1 cm).
3. **One mesh, one material, near and far** (contract): merge all parts into `man_near` with material `w7_man`, colour
   per vertex `COLOR_0` from the palette, second UV map `w7_mat` (U = (palette index + 0.5) / 16). Weights: rigid parts
   100% to their `w7_bone`, `SKIN` parts from the body; **max 4 weights per vertex**, normalised. `man_far` = a decimated
   copy (≈ 4k tris, 3.5k–4.5k) bound to the same armature. Keep `man_near` ≤ 12k tris (reduce from the 16.6k you have).
4. **Prove the skin works:** after export, re-import your own GLB in the script (fresh scene), pose it with
   `w7_poses.py` in `seated_a`, `standing_hooked` and `shuffle_l`, and run the existing overlap and gap checks on the
   **deformed** mesh in each pose (same targets as 025b: gaps ≤ 2 cm). Print one line per pose per check.
5. **Renders** into `review/NEON-043/` (studio, 1024×768): `seated-side.jpg`, `seated-front34.jpg`,
   `standing-hooked-front34.jpg`, `shuffle-side.jpg` (all from the re-imported GLB), and `near-vs-far.jpg` (both
   versions side by side, standing, same light).

## Allowed files
- `tools/blender/assemble.py`
- `tools/blender/rig_export.py`
- `assets/men/rig/*`
- `review/NEON-043/*`

## Read first (don't change)
- `tools/blender/w7_poses.py` (poses), `src/scene/trooper-glb.js` (how the game merges and tints the man today: your
  `COLOR_0` + `w7_mat` replace that merge, so keep the same palette colours).
- `briefs/NEON-025b-assembler-fixes.md` (the checks and the approved look).

## Budget (phone)
Per file ≤ 700 KB (Draco on), `man_near` ≤ 12k tris, `man_far` 3.5k–4.5k tris, one material, ≤ 4 weights per vertex.
No game code changes in this job, so no draw-call change.

## Done when
- One command builds all three files: `blender --background --python tools/blender/assemble.py -- --rig --all-faces`.
- The script prints: height before/after SLIM (Δ ≤ 1 cm), tris near/far, max weights per vertex (≤ 4), and passing
  overlap + gap lines for `seated_a`, `standing_hooked`, `shuffle_l` on the re-imported GLB.
- The renders show kit staying on the body in every pose (no floating pack, Griswold or reserve; no arm through the
  reserve), and the far version keeps the silhouette (helmet, packs, rifle case).
- The baked export without `--rig` still writes `trooper_mock.glb` as before.
- `node tools/check.mjs NEON-043` prints PASS, `review/NEON-043/SELF-CHECK.md` saved (no trailer shots needed: no game
  change), branch pushed, ≤ 5 lines of notes. If Blender has no Draco, say so (as in 022b).

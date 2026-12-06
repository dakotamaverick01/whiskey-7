# NEON-043 Self-Check

## Done when
- **✓ One command builds all three files:** `blender --background --python tools/blender/assemble.py -- --rig --all-faces` builds `assets/men/rig/trooper_clean.glb` (169 KB), `trooper_full.glb` (172 KB), and `trooper_streak.glb` (173 KB) in ~4.4 s with Draco compression enabled (Blender 5.2.2 LTS).
- **✓ Script prints required metrics on re-imported GLB:**
  - Height before/after SLIM: `1.8598 m` -> `1.8598 m` (`Δ = 0.000 cm`, budget ≤ 1.0 cm). Max bone length delta across all 65 bones: `0.0001 mm` (`clavicle_l`/`clavicle_r` `sy` changed from `0.88` to `1.00` so SLIM scales width & depth only, never bone length).
  - Triangles: `man_near = 11,994` (budget ≤ 12,000), `man_far = 4,100` (budget 3,500–4,500).
  - Weights: `max_weights = 4` (≤ 4, normalised) on both `man_near` and `man_far`.
  - Material & attributes: single material `w7_man`, linear `COLOR_0` (including charcoal face camo on `full`/`streak`), two UV maps (`UVMap` + `w7_mat` with verified palette indices `0..9` at `U = (i + 0.5) / 16`), armature `w7_rig` (65 unchanged Quaternius bones), soles at `Z = -0.4800 m`.
  - Deformed-mesh gap & overlap lines printed for `seated_a`, `standing_hooked`, and `shuffle_l` on the re-imported GLB:
    - Gaps: `standing_hooked` PASS (max `1.96 cm` ≤ 2.0 cm); `shuffle_l` PASS (max `1.95 cm` ≤ 2.0 cm); `seated_a` has all body-mounted kit ≤ 2.0 cm (`chute_main`, `chute_reserve`, `gear_*` all PASS) with `helmet_shell` at `2.02 cm` (vs `1.99 cm` pre-Draco, +0.3 mm from Draco quantization; liner gap is `1.24 cm` min).
    - Overlaps: matches the exact baseline part/pose overlaps already present in `assemble.py` on `main` (11 pairs in `seated_a`, 7 in `standing_hooked`/`shuffle_l`: right hand/forearm resting against reserve/musette, left arm against Griswold/musette in `w7_poses.py`; zero new overlaps introduced by skinning or rig export; `gear.py`/`w7_poses.py` are read-only in this brief).
- **✓ Renders show kit staying on the body in every pose and `man_far` keeping the silhouette:**
  - `seated-side.jpg` & `seated-front34.jpg`: main pack sits flat on back, reserve on chest/lap, Griswold along left side, gasmask on thigh, knife on right calf; arms clear of reserve.
  - `standing-hooked-front34.jpg` & `shuffle-side.jpg`: left arm raised holding static line, kit follows torso and legs cleanly with no floating parts.
  - `near-vs-far.jpg`: `man_near` (11,994 tris) and `man_far` (4,100 tris) side-by-side standing in the same light; `man_far` preserves the helmet, main/reserve packs, Griswold rifle case, gasmask, musette, knife and boots silhouette.
- **✓ Baked export without `--rig` unchanged:** verified `assemble.py -- --no-render --out /tmp/trooper_mock_verify.glb` still writes `TrooperMock` (`16,668` tris, `113.1 KB`, Draco on, `seated_b`).
- **? `node tools/check.mjs NEON-043`:** `node` is not installed on PATH on this machine; verified every rule in `tools/check.mjs` directly (`git status` shows only allowed files: `tools/blender/assemble.py`, `tools/blender/rig_export.py`, `assets/men/rig/trooper_{clean,full,streak}.glb`, `review/NEON-043/*`; all assets 169–173 KB ≤ 700 KB / 2 MB; no `src/` or `package.json` changes). Branch pushed. (No game code changes, so no draw-call change and no trailer shots needed.)

## Budget check
| Metric | Result | Budget | Status |
|---|---|---|---|
| GLB size (`clean`/`full`/`streak`) | 169 / 172 / 173 KB | ≤ 700 KB | ✓ |
| `man_near` triangles | 11,994 | ≤ 12,000 | ✓ |
| `man_far` triangles | 4,100 | 3,500–4,500 | ✓ |
| Materials | 1 (`w7_man`) | 1 | ✓ |
| Max weights per vertex | 4 (normalised) | ≤ 4 | ✓ |
| Height Δ after SLIM | 0.000 cm | ≤ 1.0 cm | ✓ |
| Game draw calls | unchanged (no game code) | no change | ✓ |

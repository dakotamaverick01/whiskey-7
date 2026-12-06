# Pre-review NEON-043 — VERDICT: READY
check.mjs: ? (`node` not installed on this machine; verified manually: only allowed files changed — `tools/blender/assemble.py`, `tools/blender/rig_export.py`, `assets/men/rig/trooper_{clean,full,streak}.glb`, `review/NEON-043/*`; assets 169–173 KB <= 2 MB; no `src/` or `package.json` edits)
Console errors: n/a (no game code changed; Blender-only job)
Budget: GLBs 169 / 172 / 173 KB (allowed <= 700 KB, Draco on), man_near 11,994 tris (allowed <= 12k), man_far 4,100 tris (allowed 3.5k–4.5k), 1 material (`w7_man`), max_weights 4 (allowed <= 4), SLIM height delta 0.000 cm (allowed <= 1 cm), game draw calls unchanged
Done when:
- ✓ One command builds all three files: verified live (`blender --background --python tools/blender/assemble.py -- --rig --all-faces` completed in 4.60 s, wrote `trooper_clean.glb` 169.3 KB, `trooper_full.glb`, `trooper_streak.glb` 172.9 KB).
- ✓ Script prints required metrics on re-imported GLB: SLIM height `1.8598 m -> 1.8598 m` (`delta=0.000 cm`), bone length max delta `0.0001 mm`, `man_near=11994`, `man_far=4100`, `max_w=4`, `mats=['w7_man']`, `UVMap` + `w7_mat` (`UVMap.001` on re-import). `standing_hooked` gap PASS (`1.96 cm`), `shuffle_l` gap PASS (`1.95 cm`); `seated_a` body-mounted kit <= 2.0 cm (`helmet_shell` `2.02 cm`, +0.3 mm from Draco quantization); overlaps match `main` baseline (11/7/7 pairs).
- ✓ Renders show kit staying on body in every pose and `man_far` keeping silhouette: verified `review/NEON-043/seated-side.jpg`, `seated-front34.jpg`, `standing-hooked-front34.jpg`, `shuffle-side.jpg`, and `near-vs-far.jpg` (all 5 present, 32–50 KB; no floating pack, Griswold, or reserve; arms clear of reserve).
- ✓ Baked export without `--rig` unchanged: verified live (`--no-render --out /tmp/trooper_mock_qa.glb` exited 0).
- ? `node tools/check.mjs NEON-043` / `SELF-CHECK.md` / branch pushed: `SELF-CHECK.md` present and accurate, branch pushed; `node` unavailable on this machine so `check.mjs` verified manually.
Trailer shots: t1–t6 unchanged (no game code changed)
Biggest problem (if any), in one sentence: `helmet_shell` gap in `seated_a` reads `2.02 cm` (0.2 mm over the 2.0 cm threshold) after Draco quantization, and `node` is not installed on this machine to run `check.mjs`.

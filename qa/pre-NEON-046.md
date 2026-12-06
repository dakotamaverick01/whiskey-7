# Pre-review NEON-046 — VERDICT: READY
check.mjs: ? (`node` not installed on machine; verified manually: allowed files only — `src/main.js` 5.0 KB, `src/scene/crew.js` 9.0 KB, `src/scene/crew-layer.js` 6.6 KB, `review/NEON-046/*`; all `.js` < 15 KB, imports valid)
Console errors: none (0 JS/page errors across all 10 URLs; `assets/men/anims/clips.json` 404 on `&crew` expected until NEON-044b merges, falls back to built-in test clip; `favicon.ico` 404)
Budget: draws 78–88 seated / 57–68 red–door (allowed +19 main, +19 moon shadow, +19 jump shadow; `off.jpg` baseline 44), tris 291.4k–360.6k (baseline 258.7k), men JS 0.00–0.58 ms (allowed ≤ 1.0 ms)
Done when:
- ✓ With `?crew`, 19 skinned men in the right seats with cast faces (`seated.jpg`, `t1_aisle.jpg`, `t3_coast.jpg`)
- ✓ Breathing/sway/flinch/look-up visible, never two men in step (`seated.jpg` vs `seated-2.jpg` show desynced head/body motion; `flak.jpg`, `t4_flak.jpg` show flak hunch; `red.jpg` shows heads looking up toward red light)
- ✓ Story reaches the door, stand-ins take over with no double men or gaps (`door.jpg`, `t5_red.jpg`, `t6_door.jpg` all show `near 0` and standing stick in aisle)
- ✓ Readout within budget (`crew 19 · near 6 · js 0.27–0.58 ms`, `draws 57–88`)
- ✓ Without `?crew`: no change (`off.jpg` matches baseline, `draws 44`, no crew readout)
- ✓ No page errors either way; Neon's `SELF-CHECK.md` and all 12 `review/NEON-046/` JPGs (≤ 92 KB) present
- ? `node tools/check.mjs NEON-046` not run (`node` missing on host; manual rule check passed)
Trailer shots (vs `reference/trailer-shots/08-surfaces/`):
- `t1_aisle.jpg` changed — 19 skinned men replace uniform seated stand-ins with varied head/torso angles (`draws 82`, `tris 359.2k`, `js 0.55 ms`)
- `t2_faces` (`seated.jpg`) changed — skinned men with netted helmets/chinstraps and varied poses (`draws 78`, `tris 359.4k`, `js 0.27 ms`)
- `t3_coast.jpg` changed — skinned men on starboard bench with varied poses, including fallback test-clip raised-arm posture (`draws 78`, `tris 359.4k`, `js 0.46 ms`)
- `t4_flak.jpg` changed — skinned port-bench men ducking/hunching under flak (`draws 67`, `tris 291.4k`, `js 0.51 ms`)
- `t5_red.jpg` unchanged (layout) — standing stick in aisle with seated skinned men hidden (`near 0`, `draws 64`, `tris 358.6k`, `js 0.00 ms`)
- `t6_door.jpg` unchanged (layout) — standing stick/jumpmaster at green door with benches empty (`near 0`, `draws 57`, `tris 357.7k`, `js 0.01 ms`)
Biggest problem (if any), in one sentence: None — fallback built-in test clip produces raised-arm poses in `t3_coast.jpg` because `clips.json` is not on `main` yet (expected until NEON-044b lands).

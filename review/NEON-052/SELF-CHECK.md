# Self-check — NEON-052 (Clip pack 4: one-offs)

## Done when
- [✓] All checks PASS:
  - `anim_pack4_oneoffs.py`: 16/16 `ends_vs_seated_neutral` PASS (0.00° start / 0.00° end, allowed 3.0°).
  - `anim_check.py`: 16/16 `keys`, `clips_json`, `floor` (-0.52 .. -0.52 cm, allowed ±2.0 cm), `strip`, and `kit_check` (0 new overlaps, 0 new gaps) → `ANIM_CHECK: PASS`.
  - `clip_probe.mjs` sandwiches (`idle_nervous, <clip>, idle_nervous`): `once_check_buckle`, `once_lean_word_r`, `once_wipe_face`, `once_glance_door` all `CLIP_PROBE: PASS` (0.0 cm switch jump, 0.0 cm foot drift, floor within ±2 cm).
  - `node tools/check.mjs NEON-052`: PASS.
- [✓] Each one-off reads at 2–3 m as what it is:
  - `once_check_buckle.jpg` (hand at chest D-ring above reserve, head bowed down),
  - `once_wipe_face.jpg` (right hand across brow, elbow flared),
  - `once_helmet_adjust.jpg` (high elbow-up silhouette gripping helmet brim),
  - `once_check_watch.jpg` (left wrist lifted & turned, head dipped to read watch),
  - `once_lean_word_r.jpg` / `once_lean_word_l.jpg` (clear 18° lateral leans toward neighbour's ear),
  - `fast-1.jpg` / `fast-2.jpg` (`oneoffs 3/10` live in cabin, no `stand_in`),
  - plus all 16 side-view 8-frame contact strips (`once_*-strip.jpg`).
- [✓] No snap in or out: all 16 clips start/end at exact `seated_neutral` (0.00°); `clip_probe.mjs` worst switch jump = 0.0 cm.
- [✓] Nothing through the kit: 16/16 `kit_check: PASS (new_overlaps=0 max_tris=0, new_gaps=0 worst=0.00cm)` on dressed, slimmed rig; 2-bone IK clearance arcs route hands in front of / around the chest reserve.
- [✓] Twins lean/look the right way in the cabin: verified in Clip Lab (`once_lean_word_r.jpg` leans right, `once_lean_word_l.jpg` leans left; `once_look_lights_r`/`_l` and `once_nod_reply_l`/`_r` mirrored with `mirror_frames()` preserving exact `seated_neutral` endpoints).
- [✓] Trailer shots saved: `review/NEON-052/trailer/t1.jpg` .. `t6.jpg` (67–94 KB each, 0 page errors).

## Budget & readout
- `assets/men/anims/pack4_oneoffs.glb`: **270.0 KB** (budget ≤ 500 KB) — compacted constant channels to 2 keyframes and removed orphaned binary buffer data.
- Live crew scene (`/?story&t=60&crew&oneoffs=fast`): **58 draws · 208.5k tris · crew 19 · near 6 · js 2.12 ms · oneoffs 3/10**.
- Clip Lab (`/?animlab`): **men 1 · near 1 · draws 2 (1+1sh) · js 0.00–0.25 ms**.

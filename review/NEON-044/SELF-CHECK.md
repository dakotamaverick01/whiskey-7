# NEON-044 Self-Check

## Done when
- [✓] `anim_check.py` prints PASS for all four clips (`keys`, `clips_json`, `loop_seam` / `start_pose`, `seated_contact`, `strip`, `kit_check` on dressed slimmed rig) — `ANIM_CHECK: PASS`.
- [✓] The strips show:
  - Anticipation before standing, reduced lean, reserve clear of thighs, step 0.45 m into aisle and turn aft: `review/NEON-044/move_stand_up-strip.jpg`
  - No feet sliding while seated (`foot_drift = 0.64 cm`, `seat_drift = 0.00 cm`): `review/NEON-044/idle_nervous-strip.jpg`
  - No arm through reserve or pack (`kit_check: PASS`, `new_overlaps=0`): all 4 `*-strip.jpg` files
  - Hand reaches cable height (1.74 m above floor, peak `hand_r` at 1.897 m): `review/NEON-044/move_hook_up-strip.jpg`
  - Smooth loop seam (`0.040 deg` max) and start-pose match (`move_stand_up` vs `idle_nervous` `0.040 deg`): `idle_nervous-strip.jpg`, `idle_hooked-strip.jpg`
- [✓] Retarget comparison rendered (`review/NEON-044/retarget-compare.jpg`); used **rest-relative armature-space retargeting** (right side) so spine/neck/clavicle angles match UAL rather than tilting 12–17° wrong.
- [?] `?animlab` live sequence (`lab-seq-1..4.jpg`): `src/scene/anim-lab.js` is not on `main` (NEON-045) and headless Chromium is not installed, so strips are provided per the brief.
- [✓] `node tools/check.mjs NEON-044` prints `PASS`.

## Budget
- `assets/men/anims/pack1.glb`: **305.2 KB** (budget ≤ 600 KB).
- Finger tracks dropped; `scale_keys=0`, `bad_loc=0` (`pelvis` location only) across all 4 clips.

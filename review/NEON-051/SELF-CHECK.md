# NEON-051 Self-Check

## Brief "Done when" checklist
- ✓ **All checks PASS**:
  - `anim_pack3_sleep_pray.py`: `ends_vs_seated_neutral` PASS (`once_wake_jolt` start vs `idle_sleep` 0.00°, end vs `seated_neutral` 0.00°; `idle_awake_after` start/end 0.00°; `once_cross_self` start/end vs `idle_pray_rosary` 0.00°).
  - `anim_check.py`: `ANIM_CHECK: PASS` across all 7 clips (0 scale keys, 0 bad location keys, loop seam ≤ 0.056°, `from` seam ≤ 0.040°, seated contact drift 0.00 cm, floor −0.68..−0.52 cm, 0 new kit overlaps, 0 new gaps, 7 contact strips saved). Note: contact strips were rendered with `BLENDER_WORKBENCH` on this headless CPU box because software EEVEE took ~47 s/frame.
  - `clip_probe.mjs`: `CLIP_PROBE: PASS` on all sequences:
    - `idle_sleep,once_wake_jolt,idle_awake_after` (`probe-wake.json`): floor −1.2..−1.0 cm, switch jump 0.0 cm.
    - `idle_pray_rosary,once_cross_self,idle_pray_rosary` (`probe-cross.json`): floor −0.9 cm, switch jump 0.0 cm.
    - `idle_sleep_back` alone: floor −1.0 cm.
    - `idle_pray` alone: floor −0.5 cm.
    - `idle_sleep_back,once_wake_jolt,idle_awake_after` (Starboard 5 test): floor −1.5..−1.3 cm, switch jump 0.0 cm.
  - `node tools/check.mjs NEON-051`: PASS.
- ✓ **The two sleepers read as asleep from across the cabin**:
  - `idle_sleep.jpg` + `idle_sleep-strip.jpg`: slumped forward ~40° head down, forearms across the reserve, 6.5 s heavy breathing + micro-nod slip and half-catch.
  - `idle_sleep_back.jpg` + `idle_sleep_back-strip.jpg`: reclined head tilted back (chin up = mouth-open read) and rolled ~13° sideways, arms limp on thighs, 7 s breathing + vibration slide.
- ✓ **The jolt is sharp (not floaty)**:
  - `once_wake_jolt.jpg` + `once_wake_jolt-strip.jpg`: 0.15 s freeze followed by a 0.30 s cubic ease-out snap upright, 25° left / 30° right look-around, and settle to exact `seated_neutral` (hands travel 17.4/17.0 cm).
  - **Note for Claude on Starboard 5 (`idle_sleep_back → once_wake_jolt`)**: `clip_probe.mjs` passes with 0.0 cm switch jump, but because `once_wake_jolt` starts with a 0.15 s slumped freeze, Starboard 5 briefly dips forward during the 0.3 s crossfade before snapping upright. Acceptable at cabin distance, or Claude can decide if a head-back variant is needed later.
- ✓ **Nothing passes through the reserve or the Mae West**:
  - Verified by `anim_check.py` kit overlap check on dressed slim rig: 0 new overlaps, 0 new gaps across all 7 clips, and visually confirmed in `idle_sleep.jpg`, `idle_pray.jpg`, `idle_pray_rosary.jpg`, `once_cross_self.jpg`, `once_wake_jolt.jpg`, `wake.jpg`, `red.jpg`.
- ✓ **Story moments & trailer shots**:
  - `wake.jpg`, `red.jpg`, and `trailer/t1.jpg`..`t6.jpg` saved at 844×390 JPG (all ≤ 96 KB).

## Budget
- `assets/men/anims/pack3_sleep_pray.glb`: **433.4 KB** (budget ≤ **450 KB**) — PASS.
- Clip lab readout (`?animlab`): `men 1 · near 1 · draws 2 (1+1sh) · js 0.00–0.05 ms`.
- Crew story readout (`?story&crew`): `crew 19 · near 6 · oneoffs 0/2` (no extra draw calls or geometry added by clips).

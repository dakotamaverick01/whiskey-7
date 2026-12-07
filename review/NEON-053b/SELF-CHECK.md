# NEON-053b Self-Check

## Probe measurements (`?story&t=202&crew&debug&c3debug`, 30 s = 1,781 frames at 60 fps)

| Metric | Before (`main`) | After (`neon/053b-c3-fixes`) | Target |
| --- | --- | --- | --- |
| Largest pelvis move in one frame (outside door exit) | `0.0939 m` horiz (`5.66 m/s`, `Starboard 1`, t=209.65; 324 frames > 1.3 m/s) | `0.0325 m` horiz / `0.0425 m` 3D (`Starboard 4`/`Port 5` during `move_stand_up` on far-man 2-frame mixer step); **≤ 1.05 m/s** (`0.0175 m/frame`) during seat→slot walk | ≤ 1.3 m/s seat→slot walk |
| Closest two pelvises | `0.1379 m` (`Port 1`/`Starboard 1`, t=209.68; 8 pairs < 0.30 m) | **`0.2956 m`** (`Starboard 2`/`Starboard 3`, t=209.02; 0 pairs < 0.29 m) | ≥ 0.28 m |
| `hand_r` x range once hooked (18 troopers, 11,340 samples, t=221.5–232) | `-0.630 .. +0.535 m` (port offset `~ -0.40 m` + `spine_03` drift on constant 2-key STEP tracks) | **`-0.087 .. -0.021 m`** (all within 0.087 m of cable `x = 0`; y `1.612–1.779 m`, mean `1.71 m`, `Port 5` `1.727 m`; `hand_r.z - Head.z` `+0.145..+0.213 m`; jumpmaster keeps door-frame pose) | within 0.10 m of `x = 0`, height ~1.74 m |

*Note on constant-track fix:* `idle_hooked` and `move_hook_up` export 2-key `InterpolateDiscrete` (STEP) tracks for `spine_03`, `clavicle_r`, `upperarm_r`, `lowerarm_r`, `neck_01`, `Head`. Three.js r169 `PropertyMixer.apply()` skips `binding.setValue()` when `accu0 === accu1`, which caused additive `addRot` calls to accumulate frame-over-frame. `unfreezeClip()` converts 2-key quaternion tracks to 3-key `InterpolateLinear` (`+0.002` mid-key) so `PropertyMixer` writes the base pose every frame and neither `crew-layer.js` nor the right-arm cable correction accumulates.

## Done when
- ✓ **No man moves faster than a brisk walk (≤ 1.3 m/s pelvis) between his seat and his slot; steps visible while moving.**
  - `02-rising.jpg`, `snap-1.jpg`–`snap-6.jpg`, `03-line.jpg` (vs `*-before.jpg`): timed 0.35 s catch-up replaced with an eased walk capped at `WALK_MAX_SPEED = 1.05 m/s` starting from the exact pelvis `(x, z)` at stand-up handoff (zero 1-frame snap), with shuffle-step weight and phase driven from actual speed and facing turning smoothly from travel direction to aft.
- ✓ **Pelvises never closer than 0.28 m; hands within 0.10 m of the cable, height unchanged.**
  - Probe: closest pair `0.2956 m` (≥ 0.28 m); `hand_r.x` in `[-0.087, -0.021]` (within 0.10 m of `x = 0`), `y` in `1.612–1.779 m` (height variation from per-man `seat.size`), `dz` in `+0.145..+0.213 m`. Visually verified in `04-hooked.jpg` and `trailer/t6.jpg` (raised right forearm/hand aligned with overhead cable; jumpmaster keeps door-frame pose).
- ✓ **Men JS ≤ 1.0 ms cruise, ≤ 1.3 ms red→green; no page errors; ride without `?crew` unchanged.**
  - Cruise (`trailer/t1`–`t4`): `0.50–0.74 ms` (≤ 1.0 ms). Red→green (`02-rising`–`06-last`, `trailer/t5`–`t6`, 30 s probe): `0.32–1.16 ms` (≤ 1.3 ms; `01-red.jpg` at 0.5 s after initial load showed `2.07 ms` from initial SwiftShader warmup).
  - 0 page errors and 0 console errors across all shots and the 30 s probe.
  - Non-crew sanity check (`/?story&t=204&debug`): `has_crew=False`, `draws 52 tris 257.7k`, 0 errors.
- ✓ **`node tools/check.mjs NEON-053b` PASS, `SELF-CHECK.md` saved, ≤ 5 lines of notes.**
  - `src/scene/crew-stick.js` is `15,280 B` (< 15 KB limit); `node tools/check.mjs NEON-053b` prints `PASS`.

## Readout vs budget
Budget: no new draw calls; men JS ≤ 1.0 ms cruise, ≤ 1.3 ms red→green. Camera for `01`–`06` and `snap-1..6`: `cam=0.1,-1.6,1.9,-0.12`.

| Shot | Draws | Tris | Crew readout |
| --- | --- | --- | --- |
| `01-red.jpg` | 64 | 209.8k | `crew 19 · near 6 · js 2.07 ms · oneoffs 0/0` (warmup) |
| `02-rising.jpg` | 67 | 207.1k | `crew 19 · near 6 · js 0.89 ms · oneoffs 0/0 · c3 18/1/0/0` |
| `03-line.jpg` | 67 | 207.2k | `crew 19 · near 6 · js 1.05 ms · oneoffs 0/0 · c3 0/19/0/0` |
| `04-hooked.jpg` | 105 | 345.0k | `crew 19 · near 6 · js 0.95 ms · oneoffs 0/0 · c3 0/9/10/0` |
| `05-door.jpg` | 64 | 202.7k | `crew 19 · near 6 · js 0.90 ms · oneoffs 0/0 · c3 0/0/17/2` |
| `06-last.jpg` | 45 | 117.0k | `crew 19 · near 3 · js 0.32 ms · oneoffs 0/0 · c3 0/0/3/16` |
| `trailer/t1.jpg` | 82 | 277.9k | `crew 19 · near 6 · js 0.74 ms · oneoffs 0/0` |
| `trailer/t2.jpg` | 58 | 208.5k | `crew 19 · near 6 · js 0.57 ms · oneoffs 0/0` |
| `trailer/t3.jpg` | 78 | 278.0k | `crew 19 · near 6 · js 0.50 ms · oneoffs 0/0` |
| `trailer/t4.jpg` | 87 | 279.1k | `crew 19 · near 6 · js 0.54 ms · oneoffs 0/0` |
| `trailer/t5.jpg` | 69 | 207.5k | `crew 19 · near 6 · js 0.85 ms · oneoffs 0/0` |
| `trailer/t6.jpg` | 101 | 332.6k | `crew 19 · near 6 · js 1.16 ms · oneoffs 0/0` |

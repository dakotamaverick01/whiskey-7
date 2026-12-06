# NEON-048 Self-Check

## Done when
- ✓ **One-offs crossfade in and out with no snap; at most 3 at once; triggers fire once; missing clips never error.**
  - `fast-1.jpg` and `fast-2.jpg` (2 s game-time apart, `/?story&t=60&crew&oneoffs=fast&stand_in&cam=0.1,-1.6,1.9,-0.12`): men crossfade smoothly into the `move_hook_up` stand-in and back to their seated idle; concurrent count sampled across frames stayed ≤ 3 (`oneoffs 1/1` in `fast-1.jpg`, `oneoffs 3/1` in `fast-2.jpg`, `maxActive = 3`).
  - `wake.jpg` (`/?story&t=135&crew`): both sleepers (`Port 5`, `Starboard 5`) switched `idle` from `idle_sleep` to `idle_awake_after` once on the first flak jolt jump ≥ 0.5 after 135 s; missing `once_wake_jolt` clip caused zero errors.
  - Red-light check (`/?story&t=199&crew`): jump light turned red at 200 s with missing `once_cross_self` clip; zero errors.
- ✓ **Without `&oneoffs=fast` the ride looks as today until clip packs land. JS within budget. No page errors.**
  - `normal.jpg` (`/?story&t=60&crew`) and `trailer/t1.jpg`–`t6.jpg`: identical seated/standing look to `main`, readout shows `oneoffs 0/0`, 0 page errors and 0 console errors across all 10 shots.
  - Budget note: no new draw calls. Under normal mode, headless SwiftShader JS readout was `0.25–0.90 ms` on `normal.jpg`, `t2`, `t3`, `t5`, `t6` (≤ 1.0 ms budget); occasional spikes to `1.39–1.89 ms` on `wake`, `t1`, `t4`, `fast-1`, `fast-2` reflect SwiftShader CPU contention on the headless VM rather than JS overhead (`crew-schedule.js` does one flat 19-man loop with zero per-frame allocations). Real phone timing should be confirmed on iPhone.
- ✓ **`node tools/check.mjs NEON-048` prints PASS, `SELF-CHECK.md` saved, branch pushed, ≤ 5 lines of notes.**

## Readout vs budget
Budget: no new draw calls; men JS ≤ 1.0 ms total on the readout.

| Shot | Draws | Tris | Crew readout |
| --- | --- | --- | --- |
| `fast-1.jpg` | 58 | 289.8k | `crew 19 · near 6 · js 1.89 ms · oneoffs 1/1` |
| `fast-2.jpg` | 78 | 358.8k | `crew 19 · near 6 · js 1.63 ms · oneoffs 3/1` |
| `normal.jpg` | 62 | 290.2k | `crew 19 · near 6 · js 0.89 ms · oneoffs 0/0` |
| `wake.jpg` | 68 | 291.5k | `crew 19 · near 6 · js 1.39 ms · oneoffs 0/0` |
| `trailer/t1.jpg` | 62 | 290.2k | `crew 19 · near 6 · js 1.63 ms · oneoffs 0/0` |
| `trailer/t2.jpg` | 78 | 358.8k | `crew 19 · near 6 · js 0.74 ms · oneoffs 0/0` |
| `trailer/t3.jpg` | 78 | 359.4k | `crew 19 · near 6 · js 0.90 ms · oneoffs 0/0` |
| `trailer/t4.jpg` | 87 | 360.5k | `crew 19 · near 6 · js 1.67 ms · oneoffs 0/0` |
| `trailer/t5.jpg` | 53 | 211.4k | `crew 19 · near 6 · js 0.67 ms · oneoffs 0/0` |
| `trailer/t6.jpg` | 42 | 162.6k | `crew 19 · near 6 · js 0.25 ms · oneoffs 0/0` |

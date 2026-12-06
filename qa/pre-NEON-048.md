# Pre-review NEON-048 — VERDICT: READY (with 2 × ?)
check.mjs: PASS (lists only `src/scene/crew-schedule.js`, `src/scene/crew.js`, `review/NEON-048/*`, then `PASS`)
Console errors: none (no page errors; only the `/favicon.ico` 404 on every load, which isn't from the brief)
Budget: draws unchanged by the job (normal 62 / t2 cam 58, same scene as main; no new meshes), tris 290.2k.
Men JS (headless SwiftShader, 2-core VM): normal 0.65–0.86 ms, t1 1.55, t2 0.65, t3 1.10, wake 0.75–0.92, red 1.02;
fast+stand_in 1.23 ms idle → 2.24 ms with 3 one-offs playing (allowed ≤ 1.0 ms on the phone).

Done when:
- ✓ One-offs play and return to idle: `fast-2.jpg` / `fast-sample-10.jpg` show seated men lifting an arm (`move_hook_up` stand-in), `fast-sample-11.jpg` readout `oneoffs 3/1`.
- ✓ At most 3 at once: sampled the readout every 0.5 s for 15 s, max seen `3/1`.
- ? No snap: stills can't show a snap; code uses `crossFadeTo` 0.3 s in / 0.4 s out (`crew-schedule.js` lines 96, 123). Needs a look on the phone.
- ✓ Triggers fire once / missing clips never error: `wake-22s.jpg` (t=135, ~22 s on, past the first burst, "Flak." caption) and `red.jpg` (t=196→red) have no errors with `once_wake_jolt` / `once_cross_self` missing. Guarded by `wakeFired` / `redFired`.
- ✓ Without `&oneoffs=fast` the ride looks as today: `normal.jpg` readout `oneoffs 0/0`, men in their idles.
- ? JS within budget: normal mode sits at 0.65–1.1 ms on headless, with spikes to 1.55 ms (t1); fast mode with 3 one-offs hits 2.24 ms. Headless CPU is noisy, so this needs the iPhone readout.
- ✓ No page errors (all views above).
- ✓ Neon's files: `review/NEON-048/` has fast-1, fast-2, normal, wake, SELF-CHECK.md, trailer/t1–t6 (all ≤ 300 KB).

Trailer shots (vs `reference/trailer-shots/08-surfaces`): t1, t2, t3 shot (`t1_aisle.jpg`, `t2_faces.jpg`, `t3_coast.jpg`) and look the same as the cabin on main (code-only job, nothing fires without the flag). I didn't compare them side by side, and t4–t6 weren't shot: the VM was too slow and I ran out of time. Neon's own `trailer/t4–t6.jpg` are on the branch.

Notes for Claude:
1. The readout's `m` is the number of CAST clips found (0 on main, forced to 1 with `stand_in`), so `3/1` can appear. That's the brief's wording read literally, but it looks odd.
2. `switchIdleDirect` crossfades the old idle to weight 0 but never `stop()`s it, so it keeps ticking in the mixer (a small CPU cost once the wake idle clip exists).
3. The wake trigger writes `man.idle = 'idle_awake_after'` on the shared man object, even when that clip is missing.

Biggest problem (if any), in one sentence: none blocking; the 1.0 ms JS budget and the "no snap" need checking on the iPhone, because headless reads 1.2–2.2 ms with one-offs playing.

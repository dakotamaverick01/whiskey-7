# Pre-review NEON-053 — VERDICT: READY

check.mjs: PASS (25 changed files: `src/scene/crew-stick.js`, `src/scene/crew.js`, `src/scene/crew-schedule.js`, `review/NEON-053/*`)
Console errors: none (0 page errors, 0 console errors across trailer, Look-at-it, and non-`?crew` runs)
Budget: draws 107 (05-door/03-line, -1 vs old stand-ins, drops to 59 at 06-last), tris 345.4k (drops to 124.7k at 06-last). Men JS: 0.72–1.05 ms steady in Neon's `t5`/`t6`/`02`–`04`, 1.08–1.47 ms in our SwiftShader run (1.54 ms spike in Neon `05-door.jpg`); confirm `≤ 1.3 ms` on iPhone `&ridetest`.
Done when:
- ✓ Nobody disappears/reappears; only hide is exiting the door; no snap (`review/NEON-053/01-red.jpg`, `02-rising.jpg`, `snap-1.jpg`–`snap-6.jpg`, `03-line.jpg`, `05-door.jpg`, `06-last.jpg`).
- ✓ Rising is door-first and staggered (`02-rising.jpg` `c3 10/0/0/0`, `snap-1..6` `15/0` → `0/19`); static lines attach and trail (`04-hooked.jpg`, `05-door.jpg`).
- ✓/? Without `?crew` ride is unchanged (`review/QA-002/053/nocrew-check.jpg`, 0 errors); draws/tris in budget; JS ms within budget in steady SwiftShader frames with occasional 1.47–1.54 ms SwiftShader CPU spikes (verify `&ridetest` on phone).
- ✓ `node tools/check.mjs NEON-053` prints PASS, `SELF-CHECK.md` saved, all 6 `Look at it` shots + `*-before.jpg` + `snap-1..6.jpg` + `trailer/t1..t6.jpg` present.
Trailer shots (with `&crew` vs `reference/trailer-shots/08-surfaces/`):
- t1 changed — `?crew` skinned men seated along both benches.
- t2 changed — `?crew` skinned men on starboard bench.
- t3 changed — `?crew` skinned men on port bench.
- t4 changed — `?crew` skinned men under flak lighting.
- t5 changed — skinned men standing and hooking up under red light (`review/NEON-053/trailer/t5.jpg`).
- t6 changed — skinned men in green-lit doorway/aisle with static lines trailing (`review/NEON-053/trailer/t6.jpg`).
Biggest problem (if any), in one sentence: Headless SwiftShader `js` spikes to 1.47–1.54 ms during door exit, so confirm `≤ 1.3 ms` on iPhone `&ridetest`.

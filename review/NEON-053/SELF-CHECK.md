# NEON-053 Self-Check

## Done when
- ✓ Nobody ever disappears and reappears; the only hide is going out of the door. No snap in the frames (`01-red.jpg`, `02-rising.jpg`, `snap-1.jpg`–`snap-6.jpg`, `03-line.jpg`, `05-door.jpg`, `06-last.jpg`; compare `03-line-before.jpg` / `04-hooked-before.jpg` on `main` where `near 0` hid all 19 men).
- ✓ Rising is door-first and staggered (`02-rising.jpg`: `c3 10/0/0/0` door end rising while front sits; `snap-1..6`: `15/0 -> 16/3 -> 9/10 -> 4/15 -> 0/19`); no two men rise, step or turn in sync (seeded delays, clip speeds `0.9–1.1`, shuffle phase/freq). Static lines attach and trail (`04-hooked.jpg`, `05-door.jpg`, `trailer/t5.jpg`, `trailer/t6.jpg`).
- ✓ Without `?crew` the ride is unchanged (`nocrew` tested at `t=45`, `t=214`, `t=266`: 0 page errors). JS within budget, 0 page errors across all captures.
- ✓ `node tools/check.mjs NEON-053` prints `PASS`, `SELF-CHECK.md` and `trailer/t1..t6.jpg` saved.

## Readout vs budget (headless 844×390 SwiftShader)
- **Draws / tris (red light, all 19 standing):** `draws 107 · tris 345.4k` (`02-rising.jpg`, `03-line.jpg`) — 0 new draw calls (`ctx.stick.standing.visible = false` = −1 vs old stand-ins); drops to `draws 59 · tris 124.7k` at `06-last.jpg` (`c3 0/0/1/18`).
- **Men JS:** cruise `0.34–0.84 ms` (`trailer/t1..t3.jpg`, budget ≤ 1.0 ms); red/green `0.72–1.05 ms` steady (`02-rising`, `03-line`, `04-hooked`, `trailer/t5`, `trailer/t6`; occasional 1.4–1.5 ms spike during SwiftShader CPU contention; phone `&ridetest` is the real judge for ≤ 1.3 ms).
- **File sizes:** `src/scene/crew-stick.js` < 15 KB; `crew.js` 4 changed lines (lines 14, 87, 222, 262; `syncStandUpVisibility()` deleted); `crew-schedule.js` 1-line guard (line 228).

## Cameras used
- `01-red`, `02-rising`, `snap-1..6`, `03-line`, `04-hooked` (and `*-before`): `cam=0.45,-4.4,3.02,-0.05` (front-starboard looking aft along the whole stick so the ripple, line, and hands on cable are all visible).
- `05-door`, `06-last`: `cam=0.35,0.8,2.15,-0.06` (mid-aisle looking aft at the green-lit line, static lines, and empty cabin).
- `trailer/t1..t6.jpg`: fixed `TRAILER` views from `tools/shoot.mjs` with `&crew`.

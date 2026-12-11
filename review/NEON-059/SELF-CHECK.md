# NEON-059 Self-Check

## Done when
- [✓] Men turn, brace on the door edges and leave through the opening; nobody sinks through the floor or pops away.
  - Shown in `exit-0.jpg` (turn into door), `exit-1.jpg` (brace hands on door edges, feet firmly on floor), `exit-2.jpg` (step out & pitch forward through opening, dropping only after clearing `doorX`), `exit-3.jpg` (gone cleanly). Compared with `exit-0..3-before.jpg`.
  - Code-built men (`&oldmen`) verified in `exit-1-oldmen.jpg`.
  - `crew-stick.js` split into `crew-exit.js` (5,530 B) and shrunk from 15,280 B to 13,880 B.
- [✓] Static lines pay out, snap and trail out of the door.
  - Shown in `exit-2.jpg` (payout through opening), `exit-3.jpg` (snapped taut with recoil bounce), and `lines.jpg` (4 men gone, lines stacked on the overhead cable and trailing/fluttering out the aft door jamb against the hull; capped at ≤ 18 trailing lines).
- [✓] `ctx.exitCam.start()` gives a short, convincing look out of the door and a lurch, then hands back for the fade.
  - Returns `2.3` s; shown in `you-0.jpg` (turning into door), `you-1.jpg` (beat in doorway looking out/down over the port wing & moonlight), `you-2.jpg` (forward lurch out into the night, holding final pose for NEON-057 fade).
  - Verified `?exittest&noshake` disables wind shake (`rotZ: 0`) and free roam (`/`) is unaffected (`exitActive: false`).
- [✓] Green holds the budget; no page errors; `node tools/check.mjs NEON-059` PASS; `SELF-CHECK.md`; ≤ 5 lines.
  - Six trailer shots saved in `trailer/t1.jpg`..`t6.jpg`.

## Budget & Readout
- Men draw calls: **+0** (reuses existing skinned rigs / instanced stand-ins).
- Static lines: **1 draw call total** (+0 added over main; 532 tris total, well under ≤ +1 draw / ≤ +2k tris).
- On-screen readout at green light (`?story&crew&t=266`, Meshy default, aft-door view): `draws 58 tris 271.9k` (at `exit-1.jpg`, dropping to `draws 54 tris 259.7k` at `lines.jpg` as men exit); `&oldmen`: `draws 97 tris 331.9k`.
- File sizes: `crew-stick.js` 13.9 KB, `crew-exit.js` 5.5 KB, `stick-moves.js` 7.6 KB, `static-lines.js` 14.2 KB, `exit-cam.js` 5.1 KB, `main.js` 5.4 KB (all < 15 KB).
- Page errors: **0** across Meshy story, `&oldmen`, `?exittest`, `?exittest&noshake`, free roam, and all 6 trailer shots.
- Phone 30 fps lock (`?ridetest`): [?] not runnable on a real iPhone from this Linux VM; zero per-frame allocations in `crew-exit.js`, `static-lines.js`, `exit-cam.js`, and `stick-moves.js` keep JS well within budget.

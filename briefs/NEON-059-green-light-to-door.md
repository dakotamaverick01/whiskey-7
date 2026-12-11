# NEON-059 — Ship pass: green light to the door (the men go out, then you do)

**Model:** Gemini 4 Neon · **Branch:** `neon/059-door-exit` (new, from the **latest** `main`) · Follow `AGENTS.md`.
Code only, no Blender (remote is fine). Runs in parallel with 057/058/060: stay inside your files.

## Goal
The last 30 seconds are the payoff. At GO the jumpmaster is in the door and the stick goes out fast and cleanly:
each man shuffles up, turns into the door, puts his hands on the edges and is gone into the black with his static
line snapping taut and slapping against the hull. You follow the last man, the door fills your view, the night and
the slipstream rush at you, a short lurch as you step out, and then the fade (NEON-057 owns the fade and end card).

## Why
- `src/scene/crew-stick.js` (C3, NEON-053/053b) handles shuffle and exit: near the door the man crouches for 0.25 s
  and drops `0.07 m` (`st.state === 'door'`, ~line 258–273), then is hidden. It reads as men sinking and vanishing.
  The file is **15,280 B, at the cap**: split before adding anything.
- `src/scene/static-lines.js` lines ride the cable but don't pay out or snap when a man leaves.
- `director.js` `finish()` fades as soon as you're within 1.2 m of the door: there's no moment of standing in it.
- Meshy men are the default since session 29 (3 bodies, lieutenant = jumpmaster); the code-built men (`&oldmen`) must
  keep working too.

## Your task
1. **Split first:** move the door/exit part of `crew-stick.js` into new `src/scene/crew-exit.js` (same behaviour),
   then change it there. `crew-stick.js` must end smaller than today.
2. **The men going out** (`crew-exit.js`, `stick-moves.js`, `static-lines.js`): at the door each man turns to face
   out (~70–90°), a short beat (0.15–0.3 s) with both hands forward to the door edges, then a quick step out and down:
   he leaves through the door opening along the slipstream (pitch forward, move aft and down ~1 m in 0.35 s) before
   he's hidden, never sinking through the floor. Exit interval stays `EXIT_EVERY` (0.95 s). His static line: as he
   goes, the line runs out the door, snaps taut (one quick bounce), and the snap-hook end stays on the cable, now
   trailing out of the door and fluttering against the hull (cheap: a few segments per line, ≤ 18 lines).
   The jumpmaster stays in the door through GO with one arm out, then follows the stick or goes first as now.
3. **You in the door** (new `src/scene/exit-cam.js`, registered in `src/main.js` right after `director`): expose
   `ctx.exitCam = { start() }` returning the seconds it needs (≈ 2.0–2.5). `start()` takes over the camera smoothly:
   turn to face out of the door, pitch slightly down to the dark ground and the slipstream, a faint fast shake from
   the wind, a short forward lurch, then stop and let the fade happen. NEON-057 calls it from `finish()`; until that's
   merged you can test it from the console or `?exittest` (your flag). `?noshake` (NEON-056) also turns off your wind
   shake. Everything returns to normal on reload; free roam unaffected.

## Allowed files
- `src/scene/crew-stick.js`, `src/scene/crew-exit.js` (new), `src/scene/stick-moves.js`, `src/scene/static-lines.js`
- `src/scene/exit-cam.js` (new), `src/main.js` (one line each in `SCENE_MODULES` and `MODULE_NAMES`)
- `review/NEON-059/*`

## Read first (don't change)
- `src/scene/director.js` (`ctx.story`, `finish()`, `following`), `src/scene/crew.js` (`ctx.crew.men`, seats),
  `src/core/controls.js` (camera each frame), `src/scene/shake.js` (runs last; add your offsets before it), PLAN.md
  "C3" notes and the session 26–27 review lines (glide, spacing guard, hand on cable).

## Budget (phone)
+0 draw calls for the men; static lines ≤ +1 draw call total; ≤ +2k triangles. Ship gate: **green must hold a clean
locked 30** (the owner's `?ridetest`). JS for exit + lines ≤ 0.3 ms/frame headless. Each `.js` under 15 KB.

## Look at it
`node tools/serve.mjs`, 844×390. Headless runs slowly: drive time on a fixed 60 fps clock (PLAN.md session 27 note:
patch `requestAnimationFrame`/`performance.now`) or `?bench`-style stepping. Save to `review/NEON-059/`:
1. `exit-0..3.jpg`: `/?story&crew&t=266&cam=-0.6,1.9,-1.57,0` at four moments of one man's exit (turn, hands on the
   edges, stepping out, line snapped), after and before (`*-before.jpg` from main).
2. `lines.jpg`: three men gone, their lines trailing out of the door.
3. `you-0..2.jpg`: `?exittest` start, middle, last frame before the fade.
4. Same `exit-1` shot with `&oldmen`.

## Done when
- Men turn, brace on the door edges and leave through the opening; nobody sinks through the floor or pops away.
- Static lines pay out, snap and trail out of the door.
- `ctx.exitCam.start()` gives a short, convincing look out of the door and a lurch, then hands back for the fade.
- Green holds the budget; no page errors; `node tools/check.mjs NEON-059` PASS; `SELF-CHECK.md`; ≤ 5 lines.

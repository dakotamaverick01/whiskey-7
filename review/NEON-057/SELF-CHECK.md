# NEON-057 Self-Check

## Done when
- ✓ The plain link shows the new title screen; you can't board before the men are in (or 12 s pass); headphones note visible; fits both orientations.
  - `start-loading.jpg` (`#go` disabled with "Loading the stick…", 844×390, `scrollHeight === clientHeight === 390`)
  - `start-ready.jpg` (`#go` enabled as "Tap to board" once 19 men load, headphones SVG + note, "Free roam" + "About & credits" links)
  - `start-portrait.jpg` (390×844 portrait, `scrollHeight === clientHeight === 844`, no scrolling)
  - Verified "About & credits" opens the credits panel (12 rows parsed from `assets/CREDITS.md`) and closes back to `#start` without starting the ride.
- ✓ The end card shows history + credits from `CREDITS.md` + Ride again / Free roam, all working.
  - `end.jpg` (three history lines, thin rule, Credits heading + intro + parsed rows from `assets/CREDITS.md`)
  - `end-scrolled.jpg` (scrollable end card showing remaining credit rows + "Ride again" and "Free roam" buttons; verified "Ride again" reloads the plain link `?story&crew` and `ctx.exitCam.start()` delay hook runs before fade)
- ✓ `?chapters` jumps work and keep the other query values.
  - `chapters.jpg` (`/?story&crew&chapters&t=200`, top-left menu below `#perf` and crew readout, all 8 chapters listed with `Red light 200` active; verified clicking `Flak 135` navigates to `/?story&crew&chapters&t=135`)
- ✓ No page errors; `node tools/check.mjs NEON-057` PASS; `SELF-CHECK.md` saved; ≤ 5 lines of notes.

## Budget check (phone)
- Brief budget: `+0 draw calls`, `+0 triangles`, no per-frame DOM writes after boarding, each `.js` under 15 KB.
- Measured render readout (`renderer.info.render`):
  - Plain (`?story&t=45&look=a`): 53 draw calls, 368.6k tris (+0 draws, +0 tris — HTML/CSS/UI only).
  - Crew (`?story&crew&t=45&look=a`, 19 men): 62 draw calls, 280.9k tris (+0 draws, +0 tris).
- Per-frame DOM writes after boarding: 0 (`story-ui.js` returns immediately once `!waiting || ctx.started`).
- File sizes: `src/scene/story-ui.js` 5.0 KB, `src/scene/director.js` 11.4 KB, `src/main.js` 5.3 KB (all < 15 KB).

## Trailer shots
- Saved in `review/NEON-057/trailer/t1.jpg` … `t6.jpg` via `node tools/shoot.mjs . <dir> trailer` (66–98 KB each, 0 page errors; 3D scene unchanged).

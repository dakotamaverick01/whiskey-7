# NEON-029 — Anti-aircraft fire: three kinds that reach us and go past

**Model:** Gemini 4 Neon · **Branch:** `neon/029-aa-types` · Follow `AGENTS.md`.

## Goal
In the flak section (2:15 → green light), the fire coming up from the ground looks like the real thing and reads
as aimed **at us**: streams that climb past our altitude and keep going until they burn out high above, not arcs
that run out of steam just below the windows. Three kinds, each instantly different:
1. **20 mm light flak**: fast, nearly straight streams of small bright dots, 4–8 per burst, rising steeply; they
   cross our height and burn out 200–600 m above us (the tracer simply goes dark). Mostly **orange-red**, some
   **yellow-white**, a few **green** (keep green to ~15 %, a little less saturated than now).
2. **37 mm**: slower, **bigger, softer orange balls** in strings of 5–8, lazy-looking, wider spacing; some burst
   in a small puff at the top (self-destruct). Fewer of these than 20 mm.
3. **Small-arms / MG fire from the ground**: faint, short, thin streaks low down, many sources, near the drop zone
   only (last ~60 s). Background texture, never the focus.
The heavy bursts (`flak-bursts.js`) and searchlights stay as they are.

## Why
The owner, r11: "The green rounds are a little off putting. They also seem to end a little low, like the rounds
couldn't reach the altitude. Maybe we think about a few different AA types." Claude's read of
`src/scene/flak-tracers.js`: emitters are tuned so streams **apex between 35 m below and 30 m above the plane**
(around line 123), and ~25 % are vivid green. Real 20 mm tracer burned for well over a kilometre: at our 500–700 ft
it would flash past and on upward. The owner chose (5 Dec): three AA types.

## Your task
1. Reach: streams rise past us and fade out high (tracer burnout), with gravity curving only the slow 37 mm.
2. The three types above, as variants of the existing tracer system (same instanced mesh / shader if possible: a
   per-instance type, size, colour, speed). Spread across the flak timeline: 20 mm throughout, 37 mm in waves,
   small arms near the end.
3. Colours and brightness: all heads glow through `post.js` bloom, but 37 mm balls softer and larger, small arms dim.

## Allowed files
- `src/scene/flak-tracers.js`, `src/scene/flak.js` (wiring only)
- a new `src/scene/flak-tracers-types.js` if `flak-tracers.js` would pass 15 KB
- `review/NEON-029/*`

## Read first (don't change)
- `src/scene/flak-bursts.js`, `src/scene/flak-beams.js`, `src/scene/director.js`, `src/core/post.js`.

## Budget (phone)
**Cost ticket:** the flak section is where the iPhone drops to ~31 fps, so **no new draw calls** (stay in the one
tracer draw), at most 1.5× today's tracer count, additive blend as now. Each `.js` under 15 KB.

## Look at it
`node tools/serve.mjs`, 844×390, at the open door looking out and up: `cam=-0.85,3.3,1.57,0.25` (adjust yaw if
needed; say which). Save to `review/NEON-029/`: `aa-150.jpg` (`?story&t=150&cam=…`), `aa-175.jpg`, `aa-240.jpg`
(small arms showing), `window-160.jpg` (`t=160&cam=0.25,0.4,1.57,0.1`, through a port window), and t4 of the trailer
shots.

## Done when
- In the shots you can tell the three kinds apart, and 20 mm streams visibly pass above the door frame.
- Draw calls in flak unchanged. `node tools/check.mjs NEON-029` prints PASS, branch pushed, ≤ 5 lines of notes.

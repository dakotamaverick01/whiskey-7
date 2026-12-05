# NEON-016 — Our own wing and engines outside the windows

**Branch:** `neon/016-our-wing` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).
Runs **at the same time as NEON-015, 017 and 018**: stay inside your allowed files.

## Goal
Look out a window on either side and you see **Whiskey 7's own wing** below you: the long dark wing in
moonlight with its black-and-white invasion stripes, the engine nacelle, the propeller turning as a faint
grey disc, and a flicker of **exhaust flame** at the back of each engine that glows (bloom is on now). It moves
with the plane as it rolls and bucks, so the sea and land slide past behind something solid. Right now the
windows show only the world; nothing tells you you're in an aircraft.

## Why
The C-47 is a low-wing plane: the wing passes under the front part of the cabin and both engines sit just
outboard of the fuselage, so troopers at the windows saw the wing and engine, lit by the moon and the
exhaust. It's the single most "aircraft at night" view in any D-Day film. This adds no story content, only
what the windows really showed.

## Your task (a pack of 3)
1. **Wing**, new file `src/scene/outside-wing.js`, `export function buildWing(ctx) → { group, update(dt, t) }`.
   Added to `ctx.plane` (so it rolls with the cabin), built in `outside.js` `create()` (two lines: import and
   add). Real proportions: span about 29 m; root chord about 4.3 m tapering to about 1.8 m at the tips; the
   outer wings swept back on the leading edge and angled up (about 5° dihedral); the wing passes under the
   cabin floor with its leading edge near the front of the cabin (`FRONT_Z` in `src/scene/cabin-shape.js`) and
   its trailing edge about a third of the way down the cabin; flaps and ailerons as panel lines. Matte
   olive-drab top, **D-Day invasion stripes** on the outer wings (three white, two black, each about 46 cm
   wide, wrapped around the wing), a little moonlight sheen on the leading edge. Shapes smooth enough
   that no faceting shows from a window.
2. **Engines and propellers.** Two nacelles (one per side) with the round cowling at the front and the
   nacelle running back over the wing. Centre about 2.9 m out from the centre line. Three-blade
   propellers about 3.5 m across, shown as a **soft spinning disc** with faint blade streaks (a see-through
   texture turning fast), not solid blades. Throbs slightly with `ctx.motion.intensity`.
3. **Exhaust flame.** A short flicker of blue-orange flame from the exhaust stack under/behind each
   engine, bright enough at its core to bloom with grade 1 (see the threshold in `src/core/post.js`), with a
   faint warm glow on the nacelle and wing just behind it. Stronger and more ragged when
   `ctx.motion.intensity` is high (flak). It must not light the cabin.

Use `ctx.lighting.moon` if it exists for the light direction, otherwise the moon direction from
`outside-shared.js` (`MOON_RAW`). Keep everything one or two materials; merge geometry.

## Allowed files
- `src/scene/outside-wing.js` (new; split into `outside-wing-parts.js` if it passes 15 KB)
- `src/scene/outside.js` (the import and add lines only)
- `review/NEON-016/*` (your screenshots)

## Read first (don't change)
- `src/scene/cabin-shape.js`: cabin size, window list (`windowList`), `FRONT_Z`, floor height.
- `src/scene/outside-formation.js`: the other C-47s; match their stripes and colours.
- `src/scene/motion.js`: how the plane rolls; `reference/interior-and-kit.md` and
  `reference/views-and-stick.md` for what the view was.

## Budget (phone)
Current: up to 42 draw calls, ~218k triangles. Allowed: **+4 draw calls, +25k triangles**, one 512×512
texture for the prop disc. Each `.js` file under 15 KB.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Wait about 5 s after "board". Save to `review/NEON-016/`:
1. `t3_coast.jpg`: `/?story&t=128&cam=0.25,0.4,1.57,-0.15`
2. `port-window.jpg`: a view at a port window looking out and down at the wing (pick a `?cam=` that shows it
   and write the address in your notes)
3. `stbd-window.jpg`: the same on the starboard side, during flak (`&t=165`)
4. `wing-free.jpg`: free roam, from the front of the aisle, looking at a window (`/?cam=0,-4,1.57,-0.25`
   or similar)

## Done when
- From a window, the wing, stripes, nacelle, prop disc and exhaust flame read clearly in moonlight, and the
  exhaust glows. Nothing pokes through the cabin walls or floor.
- `node tools/check.mjs NEON-016` prints PASS, branch pushed, ≤ 5 lines of notes with the window `?cam=`.

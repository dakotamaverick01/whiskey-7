# NEON-018 — Flak, tracers and searchlights at trailer quality

**Branch:** `neon/018-flak` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).
Runs **at the same time as NEON-015, 016 and 017**: stay inside your allowed files.

## Goal
The run-in through the flak (about 2:15–3:30) is the most violent moment of the ride. Through the windows and
the door: flak bursts **flash** white-orange and leave black-grey smoke that hangs and drifts; sparks and
fragments streak out; tracer streams climb in curving lines of glowing dots (red-orange, a few green) that
**bloom**; searchlight beams sweep through haze as soft cones of light, brightest at the source, catching
the smoke and the cloud. Close bursts are big and loud-looking; far ones are pinpricks over the horizon.

## Why
`flak.js` (NEON-004) was built to a tiny budget: 3 draw calls, under 1k triangles, one 128×128 texture. It
works, but next to the film look the bursts are flat sprites, the tracers thin and the beams stiff. The budget
is now much larger, and bloom makes bright things glow for free.

## Your task (a pack of 3)
1. **Bursts.** A bright flash core (a few frames, blooms hard), then a fireball that cools from white to
   orange to dull red inside a billowing dark smoke puff that grows, drifts back with the airflow and fades over
   several seconds. Layered puffs, soft edges, no visible sprite squares. A scatter of short spark streaks
   flying out. A 256×256 or 512×512 texture atlas (several puff shapes) drawn in code.
2. **Tracers.** Streams of glowing tracer from the ground: dots spaced along slightly curving paths (they
   arc and fall away), red-orange mostly, some green, with a faint streak behind each dot. Bright enough to
   bloom at grade 1 (threshold in `src/core/post.js`). Streams that sweep, pause and restart.
3. **Searchlights.** Each beam a soft cone, brightest near the ground and fading with height, with gentle
   noise in it so it reads as light in hazy air; where it crosses cloud or smoke it brightens. Keep the
   existing sweep behaviour and the close-pass window wash (and Claude's dimmed value for it, marked in the code).

**Keep everything else exactly as it is:** when bursts happen, how they're placed (the director's hooks), and
the calls that make the cabin flash. NEON-015 is changing the lighting at the same time; don't change how
`flak.js` talks to `ctx.lighting`.

`flak.js` is at 14.9 KB: move the new effects into new files and import them from `flak.js`.

## Allowed files
- `src/scene/flak.js`
- `src/scene/flak-bursts.js`, `src/scene/flak-tracers.js`, `src/scene/flak-beams.js` (new; use the ones you need)
- `review/NEON-018/*` (your screenshots)

## Read first (don't change)
- `src/scene/director.js`: when flak starts, peaks and stops, and the hooks it calls.
- `src/scene/lighting.js`: the flash calls flak makes (read only).

## Budget (phone)
Current: up to 42 draw calls, ~218k triangles; flak uses 3 draws. Allowed: **+5 draw calls, +15k
triangles**, textures up to 512×512. Each `.js` file under 15 KB. Additive and see-through layers fill the
screen during close bursts: keep overdraw low (few large particles, not hundreds of small ones).

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Wait about 5 s after "board". Save to `review/NEON-018/`
(retake until something is happening in frame):
1. `t4_flak.jpg`: `/?story&t=165&cam=-0.2,1.0,2.05,-0.05`
2. `door-flak.jpg`: `/?story&t=180&cam=-0.2,2.6,2.05,-0.1` (out the door)
3. `stbd-flak.jpg`: `/?story&t=195&cam=-0.25,0.4,-1.57,-0.1` (starboard windows)
4. `close-burst.jpg`: a close burst at its biggest (any time 2:30–3:20; note the address)

## Done when
- In the screenshots: bursts flash and smoke, tracers glow in curving streams, beams read as soft light in
  haze. Clearly better than `main` in the same shots, and no flat squares anywhere.
- `node tools/check.mjs NEON-018` prints PASS, branch pushed, ≤ 5 lines of notes.

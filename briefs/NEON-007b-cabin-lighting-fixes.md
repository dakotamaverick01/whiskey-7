# NEON-007b — Cabin lighting fixes: light the men, not the ceiling

**Branch:** keep working on `neon/007-cabin-lighting` (don't make a new one). `git checkout neon/007-cabin-lighting && git pull`.
Follow `AGENTS.md`. Commit messages start with `NEON-007b:`. Run `node tools/check.mjs NEON-007b`.

## Goal
Same goal as NEON-007, which you got most of the way to (good work: brightness, budget and the
front/back balance all pass). What's missing is the main point of the shot: **the troopers**.
Right now they are flat black cut-outs and the light lands on the ceiling. We want the men to
emerge from the dark: helmet tops, shoulders, packs and knees catching light under each lamp,
faces mostly dark, deep shadow between the pools.

## What Claude saw on your branch (844×390, average brightness 0–255)
| Look | start | fwd | |
| --- | --- | --- | --- |
| a | 17.8 | 17.4 | good |
| c | 12.4 | 10.6 | good |
| b | 10.3 | 16.3 | 1.6×, a little over the 1.5× target |
+2 draw calls, +0.5k triangles, no console errors, check PASS. Compare your own `a-start.jpg` / `a-fwd.jpg`.

## Your task (numbered fixes)
1. **The pools fall on the ceiling, not the men.** The lamp lights sit high on the wall (y 1.55),
   so most of their light goes up onto the curved ceiling. Move each `PointLight` lower and toward
   the aisle (for example y ≈ 1.25–1.35, about 0.35–0.5 in from the wall) so its pool falls on the
   helmets, shoulders and laps of the men on that side and a patch of floor. Keep the little bulb
   meshes where they are on the wall; only the invisible light moves.
2. **One hot patch dominates.** In the `start` view the nearest lamp makes a big bright patch at the
   top right and the other three barely show. You should see **3–4 separate pools receding down the
   cabin**. Lower each light's `distance` a little and even out their contribution (it's fine for the
   lamp nearest the camera to be slightly weaker than the others).
3. **Rim light doesn't read.** Helmets and packs show no edge light. Re-aim the cool rim light
   (`moon` in looks a and c) so it grazes the **tops** of helmets and shoulders: high, from the
   window side and a little from behind the usual viewing line, target around y ≈ 1.1. Raise its
   intensity if needed, but it must not light the faces or flatten the scene again.
4. **Look b:** bring `start` vs `fwd` within 1.5× (trim the red lamp or the lamp nearest the door).
   The red should still own the scene.
5. Keep everything else from NEON-007: no centre strip, the indicators, look a/b/c character,
   flak flashes (yours are fine), `ctx.lighting` API unchanged, at most 8 lights, never add or
   remove lights after start.

Not yours: during the flak you may see a flat pale disc covering the back of the cabin. That's an
outside searchlight beam (`flak.js`), not your lighting. Ignore it; Claude will fix it.

## Allowed files
- `src/scene/lighting.js`
- `src/scene/looks.js`
- `src/scene/lighting-lamps.js`
- `review/NEON-007b/*` (your screenshots)

## Read first (don't change)
- `src/scene/cabin-shape.js`: `wallX(y)`, cabin width, where the benches and men sit.
- `src/scene/stick.js`: seat positions (`seats`) so you can aim pools at the men.

## Budget (phone)
Same as NEON-007: from the branch's current 22 draw calls / 64.1k triangles, **+0 draw calls**,
+0.5k triangles. At most 8 lights, no shadow maps, no post-processing, no new textures. Each `.js` under 15 KB.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390, wait ~3 s. Save to `review/NEON-007b/`:
the same 7 shots as NEON-007 (`a-start`, `a-fwd`, `c-start`, `c-fwd`, `b-start`, `b-fwd`,
`story-flak`), plus `a-closeup.jpg`: `http://localhost:8000/?look=a&cam=0.3,-1.2,1.57,-0.25`
(standing in the aisle looking at the men on one side: helmets and shoulders must be readable).

## Done when
- In the screenshots you can count the men by their lit helmet tops and shoulders; faces mostly
  dark; 3–4 pools visible down the cabin; deep shadow between them.
- Each start/fwd pair within 1.5×, all in the 8–20 range.
- `node tools/check.mjs NEON-007b` prints PASS, branch pushed, ≤ 5 lines of notes.

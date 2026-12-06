# NEON-046 — The whole stick breathes (C2a code): 19 skinned men in the ride, behind `?crew`

**Model:** Gemini 4 Neon · **Branch:** `neon/046-crew` (new, from `main`) · Follow `AGENTS.md`. Runs **in parallel**
with NEON-044b (clips) and SCOUT-004: no shared files. Your code must work with whatever clips are on `main`.

## Goal
With `?crew`, the 18 troopers and the jumpmaster in the ride are the real skinned men (the `?animlab` man) in their
seats, each alive on his own rhythm: breathing, swaying with the plane, flinching at flak bumps, looking up at the red
light. Nobody in step. Without `?crew` the ride is exactly as today. Stand-up/hook-up/shuffle are **not** this job (C3).

## Why
The crowd test (NEON-045, `&crowd=19`) proved 19 skinned men fit the phone budget (the owner's warm iPhone: cruise 58,
clean locked 30 from flak). It plays one clip on copies. C2a needs the real thing: each man in his own seat with his
own face, idle and code layer, ready for the clip packs (C2b) to plug in.

## Your task
1. **`src/scene/crew.js`** (`create(ctx)`, returns `{ update }`; does nothing without `?crew`). Start from the
   crowd test's approach (import from `anim-lab.js` / reuse `crowd-test.js` ideas; don't edit either file):
   - One man per `ctx.stick.seats` entry (18 troopers + jumpmaster), same position/facing as the stand-ins.
   - Face per the **Cast** table in `PLAN.md` (Port 1 = streak, Port 2 = clean …). Keep a `CAST` array in the file:
     `{ seat, face, idle }` so C2b only edits that table.
   - Idle: the `idle` named in `CAST` if that clip exists in `clips.json`, else any `idle_*` clip, else the lab's
     built-in test clip. Per man: speed ×0.9–1.1 and a random start time (seeded, so every load looks the same).
   - Near/far: 6 nearest the camera use `man_near`, the rest `man_far`, re-picked every 0.5 s; far men update their
     mixer every 2nd frame; shadows from the far mesh (as the crowd test).
   - Hide the stand-in seated men (one write: `ctx.stick.mesh.visible = false`, as the crowd test). When `stick-moves`
     stands a man up (his seated instance matrix becomes the hidden matrix), hide your man so the stand-in standing
     man takes over. The story must still run to the door.
2. **`src/scene/crew-layer.js`**: the code layer, applied after the mixer each frame (small rotations added on top):
   - **Breathing** on `spine_02`/`spine_03`: 12–18 breaths a minute, faster after the flak starts (135 s), per man.
   - **Sway** from `ctx.motion` (roll and jolt): spine and neck lean against the roll, each man 0.05–0.25 s late.
   - **Flinch** on each `ctx.motion.bump()`-sized jolt: head down + shoulders up for ~0.4 s, per-man delay 0.05–0.2 s,
     strength by jolt size.
   - **Look up at the red light**: when `ctx.lighting` jump light goes red, heads turn toward
     `ctx.cabin.jumpLightPos` over ~0.6 s with per-man delay (0–1.5 s), hold 2–4 s, back down; repeat every 8–15 s
     while red. Clamp: yaw ±70°, pitch ±35°, neck takes 40%, head 60%.
   Expose `ctx.crew = { men }` read-only (C2b and C3 will use it).
3. Register it: add **one** entry to the `OPTIONAL` list in `src/main.js`: `['crew', 'crew', './scene/crew.js']`.
   Nothing else in `main.js`.

## Allowed files
- `src/scene/crew.js`
- `src/scene/crew-layer.js`
- `src/main.js` (the one `OPTIONAL` entry only)
- `review/NEON-046/*`

## Read first (don't change)
- `src/scene/crowd-test.js`, `src/scene/anim-lab.js` (rig/clip loaders, skin material, rim colour)
- `src/scene/stick.js`, `src/scene/stick-moves.js` (seats, when men stand), `src/scene/motion.js`, `src/scene/lighting.js`
- `PLAN.md` "Crew plan" §3 (budget) and "Cast"; `tools/blender/README.md` "Rig and clips"

## Budget (phone; ship gate must hold)
Crew plan §3: ≤ +19 draws main, +19 moon shadow, +19 jump shadow (red→green only); men JS ≤ 1.0 ms total (show it on
the readout like the crowd test: `crew 19 · near 6 · js x.xx ms`); no new lights, no full-screen effects. Each `.js`
file under 15 KB.

## Look at it
`node tools/serve.mjs`, browser at 844×390. Save to `review/NEON-046/`:
1. `seated.jpg`: `/?story&t=60&crew&cam=0.1,-1.6,1.9,-0.12` (faces per cast, nobody in step: take a second shot
   2 s later as `seated-2.jpg`)
2. `flak.jpg`: `/?story&t=140&crew` right after a flash (flinch)
3. `red.jpg`: `/?story&t=200&crew` (heads up at the red light; check the time the red light comes on in `director.js`)
4. `door.jpg`: `/?story&t=230&crew` (stand-ins take over when the stick stands; no double men, no gaps)
5. `off.jpg`: `/?story&t=60` (no `crew`: identical to today) + the six trailer shots with `&crew` in `trailer/`.

## Done when
- With `?crew`: 19 skinned men in the right seats with the cast faces, breathing/sway/flinch/look-up visible in the
  shots, never two men in step; the story still reaches the door; readout within budget.
- Without `?crew`: no change. No page errors either way.
- `node tools/check.mjs NEON-046` prints PASS, `SELF-CHECK.md` saved, branch pushed, ≤ 5 lines of notes.

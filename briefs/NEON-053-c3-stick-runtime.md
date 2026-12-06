# NEON-053 — C3 runtime: red light to the door with the real men (no more hide-and-rebuild)

**Model:** Gemini 4 Neon · **Branch:** `neon/053-c3-stick` (new, from `main`) · Follow `AGENTS.md`.
Code only, **no Blender** (remote is fine). Runs **in parallel** with NEON-054 (no shared files). If `node` isn't
available where you run, say so in your notes and push anyway: Claude runs the checks.
**Two pushes allowed** on the same branch: push 1 when parts 1–3 work (Scout pre-reviews it), push 2 with parts 4–6
and any fixes. Say in each commit message which parts it holds.

## Goal
With `?crew`, from "STAND UP!" (208 s) to the last man out after "GO!" (264 s), **the same skinned men you watched
for three minutes get up out of their own seats and go to the door**. No man vanishes and reappears as a stand-in,
nothing snaps, nobody moves in step. This is the scene's climax, so the bar is a film, not a game menu: weight before
every big move, men rising **door-end first** in a ripple, a crowded aisle that settles, hands up on the cable, a
line that shuffles aft in little steps each time a man goes, the turn in the door and out.

## Why
Today `crew.js` → `syncStandUpVisibility()` hides each skinned man the moment `stick-moves.js` swaps his seat for the
old instanced stand-in (scale-zero matrix test). That hide-and-rebuild is **the owner's first complaint about C2**.
`stick-moves.js` already owns *where* every man is (exit order, aisle slots, `PITCH`, `EXIT_EVERY`, the door walk);
the static lines (`static-lines.js`) read those positions from `ctx.stick.standing`. Keep all of that; just put the
real men on top of it.

## Your task
1. **New file `src/scene/crew-stick.js`**: export `createCrewStick(ctx, men, entries)` → `{ update(dt) }`. A per-man
   state machine: `seated → rising → standing → hooked → shuffling → door → gone`. Each man's `holder` follows
   `stick-moves.js`: read his slot position and yaw each frame from `ctx.stick.standing.getMatrixAt(man.seatIndex)`
   (the same way `static-lines.js` does), and hide him only when that matrix is scale zero **after** he has gone out
   of the door. Hide the old instanced figures (`ctx.stick.standing.visible = false` under `?crew`; keep their
   matrices updating, the static lines need them).
2. **Rising, from his own seat:** when `stick-moves` starts him (his standing matrix becomes non-zero), crossfade his
   current idle or one-off to `move_stand_up` (0.25 s), holder **stays on the seat** while the clip plays, then hand
   the clip's end pose (`endOffset`, `endYaw` in `clips.json`) to the `stick-moves` position with a short catch-up
   blend (≤ 0.4 s, eased, feet must not visibly skate more than a step). Stagger: door-end men first, ~0.12–0.2 s
   apart plus a seeded ±0.15 s, each with a seeded clip speed of 0.9–1.1. Calibrate the facing once: the skinned man
   sits with `cloned.rotation.y = π/2`, the stand-in faces +X; write the offset as one named constant.
3. **Hook up (216 s) and standing:** each man plays `move_hook_up` when his static line appears (same wave order as
   `static-lines.js`: door end first over ~3 s; read its timing, don't edit it), then loops `idle_hooked` with a
   seeded start time and speed. Rising men must never be in a one-off: when a man leaves `seated`, set
   `man.c3 = true` and add a **one-line guard** in `crew-schedule.js` so the scheduler skips men with `man.c3`
   (and never fades them back to a seated idle).
4. **The shuffle (code stand-in until the Blender clips):** whenever `stick-moves` moves a man up a slot, play a
   procedural shuffle on top of `idle_hooked`: 2–4 short steps (feet ~0.15–0.2 m, ~0.35 s each, a hip dip and a
   small side-to-side weight shift per step, hooked hand stays up on the cable). Done on bones like
   `crew-layer.js` does (`addRot` on thighs/calves/spine), seeded per man so no two step together.
5. **The door and out:** the jumpmaster stands in the door from slot 0 (crouched, one hand on each side of the frame
   is the target; a held pose from `idle_hooked` bent at the knees is fine). Each exiting man: turn into the door
   (follow `stick-moves` yaw), a short crouch-and-push on the bones (~0.25 s), then out as `stick-moves` drops him;
   hide him the frame his matrix goes to zero. Static lines must still trail out as today.
6. **Hook in `crew.js`:** at most **4 changed lines**: the import, create it after `schedule`
   (`createCrewStick(ctx, men, entries)`), and call `crewStick?.update(dt)` **in place of**
   `syncStandUpVisibility()` (delete that function). List the exact lines in your notes. Nothing else in `crew.js`.
   Debug flag `&c3debug`: readout appends ` · c3 r/s/h/g` (rising/standing/hooked/gone counts).

## Allowed files
- `src/scene/crew-stick.js`
- `src/scene/crew.js`
- `src/scene/crew-schedule.js`
- `review/NEON-053/*`

## Read first (don't change)
- `src/scene/stick-moves.js` (positions, exit order, timings: the source of truth for *where*), `src/scene/stick.js`
  (standing instanced mesh), `src/scene/static-lines.js` (hook wave timing, reads standing matrices),
  `src/scene/crew-layer.js` (bone layer, `addRot`, bone names), `src/scene/crew-schedule.js` (crossfade pattern),
  `src/scene/director.js` (200 red · 208 STAND UP · 216 HOOK UP · 226 CHECK · 256 STAND IN THE DOOR · 264 GO),
  `assets/men/anims/pack1.clips.json`, `reference/motion-notes.md` (stand-up, hook-up, shuffle timing),
  `PLAN.md` "Crew plan" §2–§3.

## Budget (phone)
**No new draw calls** (old standing figures hidden = −1). Men JS ≤ **1.0 ms** on the readout in cruise and
≤ **1.3 ms** red → green (`&ridetest`). Keep the near/far rule (far men's mixers every 2nd frame). Ship gate holds:
red and green a clean locked 30. Each `.js` file under 15 KB.

## Look at it
`node tools/serve.mjs`, browser 844×390. Save to `review/NEON-053/` (load at `t`, wait the stated seconds; use
`cam=0.1,-1.6,1.9,-0.12` or say which camera you used). Include the same shot from `main` for 2–4 as `*-before.jpg`.
1. `01-red.jpg`: `/?story&t=204&crew&c3debug` (seated, everyone in his seat, nobody standing early)
2. `02-rising.jpg`: same link, +5.5 s (door end up, front still rising: the ripple)
3. `03-line.jpg`: +10 s (whole line in the aisle, faces aft, nobody inside anybody)
4. `04-hooked.jpg`: `/?story&t=215&crew`, +5 s (hands up, static lines on the right men)
5. `05-door.jpg`: `/?story&t=262&crew`, +4 s (jumpmaster gone, a man turning in the door, line closing up)
6. `06-last.jpg`: same, +18 s (last men going, no leftover figures)
7. A 6–8 s screen recording (or 6 frames 0.5 s apart) of 02→03 if your tools allow: the snap check.

## Done when
- Nobody ever disappears and reappears; the only hide is going out of the door. No snap in the recording/frames.
- Rising is door-first and staggered; no two men rise, step or turn in sync. Static lines still attach and trail.
- Without `?crew` the ride is unchanged. JS within budget, no page errors.
- `node tools/check.mjs NEON-053` prints PASS (or say node is missing), `SELF-CHECK.md` saved, ≤ 5 lines of notes.

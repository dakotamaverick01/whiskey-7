# NEON-055 — Stick variety in code: nineteen men, nineteen bodies (no more flagellants)

**Model:** Gemini 4 Neon · **Branch:** `neon/055-stick-variety` (new, from the **latest** `main`) · Follow `AGENTS.md`.
Code only, **no Blender** (remote is fine). If `node` isn't available, say so in your notes and push anyway.

## The owner's answer (`feedback/c2b-sched`, session 26) — this outranks anything below
"They bob their heads and cringe **as the explosion goes off, not in response to it**. The look is great. They're
**almost too active** … fidgety and moving too fast. Think about what this would have looked like. **Some would have
been completely still**, some tapping their feet, smoking cigs, sleeping. Big picture they're all too fidgety. How do
we make them look smooth for that AAA look?" So this pass is as much about **less** as about different:
calmer, slower, fewer moves, with a few men who barely move at all.
**Two pushes allowed**: push 1 = parts 1–2, push 2 = parts 3–5 and fixes.

## Goal
The owner's note on C2: the men "move in unison like the Monty Python flagellants". After this pass, freeze any frame of
`?crew` and **no two men are doing the same thing at the same moment**: different breath depth and rate, some ride
the plane's sway loose and some brace against it, flinches that differ in size, timing and shape, and at the red light
a **look-up that ripples down the stick from the door** instead of 19 heads lifting together. AAA bar: the crowd shots
in good war films, where the eye can't find a pattern.

## Why
All code motion lives in `src/scene/crew-layer.js` and every man gets the **same gains**: breath amounts (0.032/0.025),
sway factors (×2.4, ×2.0 into the same bones), flinch shape (head 0.24, neck 0.11, clavicles 0.18, one envelope),
the same 0.42 s flinch for the same bump, and a look-up whose only variety is `firstRedDelay` (0–1.5 s). Sway is the
strongest suspect: every man follows the same plane roll with a 0.05–0.25 s lag, which reads as a chorus line.

## Your task
0. **Calm everything down first (new, from the owner's note):** a per-man `energy` profile, seeded, Cast as a hint:
   **~1 in 3 men `still`** (breath only, no sway beyond what the plane forces, no micro-life, one-offs off),
   ~1 in 3 `calm`, the rest `restless` (at most 5 men in the whole stick). Scale all code-layer amplitudes by it
   (still 0.3, calm 0.6, restless 1.0) and cut today's overall amplitudes by about a third. In `crew.js`, change the
   **one line** that sets the idle `timeScale` (now `0.9 + rand() * 0.2`) to `0.72 + rand() * 0.16`. In
   `crew-schedule.js`, change **only the constants** `WAIT_MIN` 20→40, `WAIT_MAX` 60→110, `MAX_ACTIVE` 3→2, and skip
   one-offs for `still` men (read `man.layer.energy`; one line). Nothing else in those two files.
1. **Per-man body profile** in `initMan` (seeded, stored on `man.layer`): `breathGain` 0.6–1.5, `swayGain` 0.4–1.4
   with a `brace` flag on ~1 in 3 men (braced men resist: less spine lean, a small counter-lean of the head and a
   brief catch with the shoulders after a hard roll), `swayLag` widened to 0.05–0.45 s, `flinchGain` 0.5–1.4.
   Use the Cast (`man.idle`) as a hint: sleepers sway loosest, stoics brace, nervous men breathe faster and shallower.
2. **Sway that isn't one curve:** add per-man low-frequency noise (2–3 summed sines, seeded phases, 0.1–0.4 Hz,
   small) on top of the plane-follow, and let each man's head settle a moment after his torso (neck/head follow the
   spine with their own lag). Port and starboard keep leaning the right way.
3. **Flinches with character, AFTER the burst:** today the cringe lands on the same frame as the burst; a person
   reacts to the flash and bang, so per bump, per man: delay **0.18–0.45 s** (door end and the men nearest the burst
   first is fine; `still` men react late and small, some not at all to small bumps), amplitude × `flinchGain` × a per-bump random 0.7–1.2, and one of 3 shapes chosen seeded per man:
   *duck* (head down, shoulders up: today's), *brace* (hands/elbows in, spine stiff, head turns away a little),
   *grab* (one clavicle/arm up as if catching the strap). Sleepers skip flinches until the wake trigger
   (`man.idle` stops being `idle_sleep*`).
4. **Look-up ripple:** at red, the first look starts from the door end and runs forward ~0.15–0.25 s per man (by seat
   z), seeded ±0.2 s; ~1 in 4 men look at the **door** first and the light second; hold and rest times varied as
   today. The jumpmaster looks down the stick instead of up.
5. **Micro-life:** every man, every 3–9 s (seeded), a small head turn or tilt (5–15°, 0.3–0.6 s ease, hold, return),
   suppressed while a one-off is playing on him if `crew-schedule.js` marks that (read only; if there's no flag,
   keep the amplitude small enough that overlaps don't matter). If NEON-053 is on main when you start, men with
   `man.c3` set are standing: switch their sway to hips and knees (feet planted) and keep micro-life; don't touch
   `crew-stick.js`.

## Allowed files
- `src/scene/crew-layer.js`
- `src/scene/crew.js` (the one idle `timeScale` line only)
- `src/scene/crew-schedule.js` (the three constants and the one `still` skip line only)
- `review/NEON-055/*`

## Read first (don't change)
- `src/scene/crew.js` (Cast, near/far half-rate updates), `src/scene/crew-schedule.js`, `src/scene/motion.js`
  (`ctx.motion.jolt`, intensity), `reference/motion-notes.md` (rules of thumb, flinch and breathing timings),
  `PLAN.md` "Crew plan" §2 ("never two men in sync") and "Cast".

## Budget (phone)
No new draw calls. Men JS stays ≤ **1.0 ms** total on the readout with all 19 (measure before and after in the same
browser and put both numbers in your notes). No allocations per frame (reuse temp objects as the file does now).
`crew-layer.js` stays under 15 KB (it's ~7 KB now).

## Look at it
`node tools/serve.mjs`, browser 844×390. Save to `review/NEON-055/`, `*-before.jpg` (main) and `*-after.jpg`:
1. `cruise-1/2/3`: `/?story&t=60&crew&cam=0.1,-1.6,1.9,-0.12`, three frames 0.4 s apart (sway: nobody leaning alike)
2. `flinch-1/2/3`: `/?story&t=140&crew&cam=0.1,-1.6,1.9,-0.12`, frames at the burst and +0.2, +0.4 s (cringe comes after it)
   (different shapes and timings visible)
3. `ripple-1/2/3`: `/?story&t=199&crew&cam=0.1,-1.6,1.9,-0.12`, at +1.5, +2.5, +3.5 s (heads lifting from the
   door end forward, a few looking at the door)
4. A 6–8 s recording of shot 1 if your tools allow (the unison test is motion, not stills).

## Done when
- Side by side with `*-before`, the stick reads **calmer**: about a third of the men barely move, nobody fidgets fast.
- In the cruise frames no two men share a lean; in the flinch frames at least the three shapes are visible; the
  look-up visibly travels down the stick.
- No man jitters or pops (all changes eased); port/starboard lean still correct; JS within budget; no page errors.
- `node tools/check.mjs NEON-055` prints PASS (or say node is missing), `SELF-CHECK.md` saved, ≤ 5 lines of notes.

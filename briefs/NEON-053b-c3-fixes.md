# NEON-053b — C3 fixes: walk into the line (no glide), hand on the cable, nobody through anybody

**Model:** Gemini 4 Neon · **Branch:** `neon/053b-c3-fixes` (new, from the **latest** `main`: NEON-053 is merged, and
the SCOUT-005 timings are on main: STAND UP **204**, STAND IN THE DOOR **248**, `PITCH` **0.43**, `EXIT_EVERY` **0.95**).
Follow `AGENTS.md`. Code only, no Blender. **Two pushes allowed.** QA-002 on every push.

## Why (Claude's review of 053, measured headless with a per-frame probe of each man's pelvis)
053 works: nobody vanishes, the rise ripples door-first, lines attach to the right men, 0 page errors, JS median
0.8–1.0 ms. Three things are still wrong:
1. **Glide after rising.** While `move_stand_up` plays, `stick-moves` has already walked his slot ~1 m along the
   cabin; the 0.35 s catch-up then slides the standing man there with his feet still. Measured: men 7, 8, 17, 18
   (door end) move **0.8–1.0 m in ~0.3 s (3–4 m/s)** with no steps. That's the snap the owner will see.
2. **Hand off the cable.** At hook-up the right hand is at the right height (1.72–1.86 m, cable 1.74) but
   **0.33–0.47 m to port** of the cable (hand x ≈ −0.40, cable x = 0). The hook is drawn at x = 0, 0.35 m ahead.
3. **Brief overlaps entering the aisle.** On the new timings, opposite-bench pairs cross while catching up:
   pelvis 0.15 m apart (men 7/17), 0.18–0.26 m (1/11, 1/12, 0/10, 3/13) for 0.1–0.4 s.

## Your task (`src/scene/crew-stick.js` only)
1. **Replace the timed catch-up with a walk.** After the stand clip ends, move the man toward his `stick-moves`
   position at **≤ 1.1 m/s** (eased start), with the shuffle-step layer on while he moves (weight from actual speed,
   so steps match distance), facing his travel direction then turning aft; done when within 3 cm, then follow the
   matrix as today. Start the walk a little early if it helps: from ~70% of the stand clip, once his feet are under
   him. Never more than one step (~0.5 m) of feet-still sliding anywhere.
2. **Spacing guard:** a walking man waits (holds his `idle_hooked` pose in place) while anyone is within **0.32 m**
   of the point he's moving to next, so the door-end man goes first and the opposite-bench man steps in behind.
   Hook-up at 216 must still find everyone in the aisle (if a man is still walking at his `hookAt`, hook him as soon
   as he arrives).
3. **Hand to the cable:** in `hooking`, `hooked` and `shuffling`, add a right-arm correction on the bones (upper arm
   adduction/forward, lower arm, a little clavicle) so `hand_r` ends **within 0.10 m of x = 0** and 0.15–0.40 m ahead
   of his head, height unchanged (1.69–1.79 m), eased in over the hook-up reach. One named constant per angle.
   The jumpmaster (in the door) keeps his door-frame pose.

## Allowed files
- `src/scene/crew-stick.js`
- `review/NEON-053b/*`

## Look at it / measure
Same shots as NEON-053 (`01`–`06`, `snap-1..6`), with `-before` from main. In `SELF-CHECK.md` add three numbers from
`?debug` (`__w7.crew.men[i].bones.pelvis` / `hand_r` world positions, sampled every frame from `t=202` for 30 s):
the **largest pelvis move in one frame** outside the door exit, the **closest two pelvises**, and **hand_r x range**
once hooked.

## Done when
- No man moves faster than a brisk walk (≤ 1.3 m/s pelvis) between his seat and his slot; steps visible while moving.
- Pelvises never closer than 0.28 m; hands within 0.10 m of the cable, height unchanged.
- Men JS ≤ 1.0 ms cruise, ≤ 1.3 ms red→green; no page errors; ride without `?crew` unchanged.
- `node tools/check.mjs NEON-053b` PASS, `SELF-CHECK.md` saved, ≤ 5 lines of notes.

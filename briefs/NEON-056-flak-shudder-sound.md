# NEON-056 — Flak you feel: camera shudder, men reacting to it, layered flak sound

**Model:** Gemini 4 Neon · **Branch:** `neon/056-flak-shudder` (new, from the **latest** `main`) · Follow `AGENTS.md`.
Code only, **no Blender** (remote is fine). If `node` isn't available, say so in your notes and push anyway.
**Two pushes allowed:** push 1 = parts 1–2 (shudder + flinch), push 2 = part 3 (sound) and fixes.

## The owner's note (10 Dec, 20:46) — this outranks anything below
"Every so often the figures jerk, all at the same time. I think that's a flinching animation signifying flak fire. But
we need to enhance the flak effect, maybe adding a screen vibration or shudder, improving the quality of the sound."
He picked: **all of it now** (overrides the 6 Dec "no sound before C4" rule for flak only), shudder **noticeable, not
dizzying** (close bursts jolt the view clearly for ~0.3 s, far ones a faint tremor).

## Goal
A flak burst is felt before anything else: the view snaps and shivers for a moment, the cabin kicks, the sound cracks
and booms and the fuselage rattles, and **then** the men react, unevenly, more of them for close bursts. Nobody should
be able to watch the stick jerk "for no reason" again. AAA bar: the flak scenes in good war films (the shake is short and
sharp, not a wobble).

## Why (read the code first)
- `src/scene/director.js` (flak block, ~line 138): every 1.5–5.5 s, `k = 0.4–1.6` → `ctx.motion.bump(k)`,
  `ctx.sound.thump(k, 0–0.2 s)`, `ctx.flakFx.burst(k)`, sometimes a second, further thump.
- `src/scene/motion.js`: `bump` only raises `jolt`, which adds ~0.6° roll and ~2 cm heave through smooth sines; the
  camera is a child of the plane, so the viewer moves **with** the cabin and barely feels it.
- `src/scene/crew-layer.js` (part "3. Delayed flinch"): every awake man flinches 0.18–0.45 s after **every** bump, so
  the stick jerks nearly together on bursts the viewer hardly noticed. The file is **15,310 B, at the cap**.
- `src/scene/sound.js` `thump()`: one 90→32 Hz sine + one low-passed noise. Reads as a soft thud.

## Your task
1. **Shudder** (new `src/scene/shake.js`, registered as the **last** entry of `SCENE_MODULES` in `src/main.js`; that one
   line is the only change to `main.js`):
   - `motion.js`: `bump(strength, info)` also stores `ctx.motion.lastBump = { strength, time, near }` (`near` 0–1 from
     strength: 0.4→0, 1.6→1) and counts `bumpId`. Give the plane a **sharp kick** on top of today's sines: a
     roll + pitch impulse (up to ~1.5° for the closest burst) and a heave drop (up to ~4 cm) that rise in ~40 ms and
     settle in ~0.6 s (damped spring, not a sine). Cruise motion otherwise unchanged.
   - `shake.js`: **camera-only** shake on top of what controls set: rotation offsets (pitch/yaw/roll) and a small
     position offset, from 2–3 summed noise channels at 18–30 Hz, envelope attack ~25 ms, decay ~0.35 s close /
     ~0.2 s far. Peak for the closest burst: **≈0.8° rotation, ≈1 cm position**; far bursts (`near` < 0.3) ≈ 0.15°.
     Controls rewrite the rotation each frame, so add rotation offsets every frame; for position, remove last frame's
     offset before adding the new one (controls only add walking deltas). Also a **brief low rumble tremor** (≈0.1°,
     6–9 Hz) during the whole flak stretch (`ctx.motion.intensity` > 1 or the director's flak flag, whichever exists).
   - `?noshake` turns the camera shake off (the plane kick stays). The red/green light and the door scenes keep
     working exactly as now.
2. **Men react to what you felt** (split first: move the flinch code out of `crew-layer.js` into new
   `src/scene/crew-flinch.js`, same behaviour, then change it there; `crew-layer.js` must end **smaller** than today):
   - Trigger on `ctx.motion.bumpId` changing, use `lastBump.near`.
   - **Who flinches:** far bursts (`near` < 0.3): ~1 in 4 awake men, small; mid: about half; close (> 0.7): everyone
     awake, bigger. Seeded per man per bump (keep `still` men late and small as today; sleepers still skip until woken).
   - **When:** delay 0.12–0.6 s, wider spread than today, earlier for close bursts and for men nearest the door;
     never two men starting on the same frame (add a few ms jitter).
   - Keep the 3 shapes (duck / brace / grab) and the per-man gains from NEON-055.
3. **Flak sound** (`src/scene/sound.js` only; still all code-made, no recordings, no new files). Replace `thump()` with
   a layered burst, `thump(strength, delay, pan)` (keep the old signature working; `pan` −1…1 optional):
   - **crack**: high-passed noise (≥ 1.5 kHz), 2 ms attack, 60–90 ms decay; loud only when close.
   - **boom**: sine 70→26 Hz over 0.6 s + low-passed noise (≤ 250 Hz), the body of the sound, scales with strength.
   - **fuselage rattle**: 3–4 band-passed noise voices (≈180, 340, 620, 1150 Hz, Q 6–12, frequencies ±10 % random),
     0.25–0.6 s decay, starting 20–40 ms after the boom; this is "the plane's skin taking it".
   - **shrapnel** (close only, `near` > 0.7): 5–15 tiny metallic ticks (short high-passed noise grains, 3–8 ms),
     scattered over 0.15–0.6 s, panned around.
   - **distance**: far bursts lose the crack and the shrapnel, get a lower low-pass (~600 Hz) and arrive later
     (0.15–0.4 s after the flash; close 0–0.08 s). Use a `StereoPanner` per burst (headphones first).
   - Briefly duck the engine bus (−3 dB, 0.3 s) on close bursts so the hit punches through. Reuse the one white-noise
     buffer; disconnect nodes when they end (no leaks over 100+ bursts). Overall loudness about today's ±3 dB.
   - `director.js`: in the flak block only, pass `pan` (random −0.8…0.8, same for the burst and its sound) and use the
     distance delays above. Nothing else in `director.js`.

## Allowed files
- `src/scene/shake.js` (new)
- `src/scene/crew-flinch.js` (new)
- `src/scene/motion.js`
- `src/scene/sound.js`
- `src/scene/crew-layer.js`
- `src/scene/director.js` (the flak block only)
- `src/main.js` (one line: register `shake`)
- `review/NEON-056/*`

## Read first (don't change)
- `src/core/controls.js` (how the camera is set each frame), `src/scene/flak.js` (`ctx.flakFx.burst`), `src/scene/crew.js`
  (how `crew-layer` is called; the Meshy men from session 28 use the same layer), `PLAN.md` "Sound plan" in *Parked*
  (headphones-first mix, voices later — don't start those).

## Budget (phone)
No new draw calls or lights. JS: shake + flinch ≤ 0.15 ms/frame; no allocations per frame. Audio: ≤ ~25 nodes per
burst, all stopped and disconnected within 1 s. Every `.js` file under 15 KB. Ship gate unchanged: cruise 60, clean
locked 30 from flak on (the owner's `?ridetest` decides).

## Look at it
`node tools/serve.mjs`, browser 844×390. Save to `review/NEON-056/`, `*-before.jpg` (main) and `*-after.jpg`:
1. `burst-0/1/2/3`: `/?story&t=150&crew&meshy=all&cam=0.25,0.4,1.57,-0.15`, frames at a close burst, +0.05, +0.2,
   +0.5 s (view tilted at +0.05, settled by +0.5; men starting to react at +0.2, not all at once).
2. In `SELF-CHECK.md`: peak camera rotation/position offset you measured for a close and a far burst, how many men
   flinched for 3 bursts of different strength, and the audio node count per burst.
3. A short screen recording (with sound) of ~10 s of flak if your tools allow; shudder and sound can't be judged in stills.

## Done when
- A close burst visibly jolts the view for ~0.3 s and settles; far bursts barely tremble; `?noshake` removes it.
- Men flinch after the jolt, unevenly; far bursts move only a few men; no unison jerk.
- The burst sounds like crack + boom + rattling fuselage (+ shrapnel when close), with near/far clearly different.
- No page errors, no pops, the red/green and door scenes unchanged; JS and audio budgets kept.
- `node tools/check.mjs NEON-056` prints PASS (or say node is missing), `SELF-CHECK.md` saved, ≤ 5 lines of notes.

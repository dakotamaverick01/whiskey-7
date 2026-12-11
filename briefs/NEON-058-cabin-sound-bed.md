# NEON-058 — Ship pass: a cabin sound bed you can hear on the phone speaker

**Model:** Gemini 4 Neon · **Branch:** `neon/058-sound-bed` (new, from the **latest** `main`) · Follow `AGENTS.md`.
Code only (all sound made in code, no recordings), no Blender, remote is fine. Runs in parallel with 057/059/060.

## Goal
With headphones, the cabin should sound like the inside of a C-47 at night: two big radial engines beating against
each other, the airframe creaking and rattling, wind roaring through the open jump door, louder as you walk toward
it. On the iPhone speaker you should still hear the engines (today's 51 Hz drone is almost inaudible there). The
sound follows the story: engines surge in the cloud, throttle back at the red light, the door roar swells at GO.
NEON-056's flak bursts stay as they are and sit on top of this bed.

## Why
- `src/scene/sound.js` `build()`: engines are two detuned sawtooth pairs at ~51 Hz through a 320 Hz low-pass, plus
  one wind noise; nothing between 100 and 400 Hz carries on a phone speaker, there's no door, no airframe, no story.
- iOS: Web Audio is muted by the silent switch unless the page also plays an `<audio>` element, and the context is
  suspended/"interrupted" after a lock or a call and never resumes today.

## Your task
1. **New `src/scene/sound-bed.js`**, built from `sound.js` (`build()` calls it; `sound.js` keeps `thump()`, the master
   bus, the limiter and the engine duck). No change to `main.js`.
   - **Engines:** two engines ~3–4 % apart so they beat (the classic drone). Per engine: firing fundamental (14
     cylinders, ~1,800 rpm ≈ 210 Hz firing rate) with a few harmonics, a low prop thrum (~60–70 Hz), and filtered
     noise for exhaust. Most energy 100–400 Hz so the speaker carries it; slow random rpm wander (±1 %).
   - **Airframe:** 2–3 resonant band-passed noise voices with slow amplitude wander (creak and buzz), and rare
     random rattles (a loose fitting) every 4–12 s. Quiet, under the engines.
   - **Door roar:** broadband wind noise (low-passed ~1.5 kHz, a little band-limited rumble) whose level and
     brightness rise with the camera's distance to `ctx.cabin.doorPos` (≈ −14 dB at the front bulkhead → 0 dB in the
     door) and pan toward the door side. Smooth (`setTargetAtTime`), no zipper noise.
2. **Follow the story** (read-only `ctx.story`: `t`, `lamp` 'off'|'red'|'green', `greenAt`, `ended`; and
   `ctx.motion.intensity`): rpm and level surge a little with `intensity` (cloud 1.8, flak 2.6); at `lamp === 'red'`
   throttle back over ~3 s (−8 % rpm, slightly quieter: the pilots slow to drop speed); at green the door roar swells
   +3 dB. Free roam (no `ctx.story`): steady cruise.
3. **iPhone behaviour:** play a silent looping `<audio>` (a tiny WAV built in code as a data URL, no file) started from
   the board tap so sound plays with the silent switch on; resume the context on `visibilitychange`, `pageshow` and
   when `state` becomes 'interrupted'/'suspended' while the page is visible. The sound button keeps working.
   Everything scheduled on the audio clock (no `setTimeout` for sound timing).

## Allowed files
- `src/scene/sound.js`
- `src/scene/sound-bed.js` (new)
- `review/NEON-058/*`

## Read first (don't change)
- `src/scene/director.js` (`ctx.story`, the SCRIPT times), `src/scene/cabin.js` (`doorPos`), PLAN.md *Parked* →
  "Sound plan" (headphones-first mix, phone budget; recordings and voices stay for later).

## Budget (phone)
+0 draw calls. Audio: ≤ 40 running nodes for the bed, ≤ 1 `AudioBufferSource` noise buffer reused (the existing one),
no per-frame node creation; per-frame JS ≤ 0.05 ms (update parameters at most every 100 ms). Loudness: overall about
today's level ±3 dB; flak still punches through. Each `.js` under 15 KB.

## Look (listen) at it
Headless can't hear; measure instead. Save to `review/NEON-058/`:
1. `spectrum-cruise.png` / `spectrum-red.png`: an `AnalyserNode` FFT snapshot (drawn to a canvas) at cruise and after
   the red light, so Claude can see energy in 100–400 Hz and the throttle-back.
2. `door-level.txt`: door-roar gain in dB at 5 camera positions from the front bulkhead to the door.
3. `nodes.txt`: running node count at cruise, in flak, after green; and a 120 s run with 0 errors.
4. If your tools can record audio, a 20 s clip of cruise → walk to the door (optional, say if you can't).

## Done when
- Engines beat and sit mainly in 100–400 Hz; airframe and rattles audible but under them; door roar rises toward the
  door; surge, throttle-back and GO swell follow the story; flak unchanged on top.
- Silent switch and lock/unlock handled as above; no pops or clicks at start, at red, at green or at the end fade.
- Budgets kept; no page errors; `node tools/check.mjs NEON-058` PASS; `SELF-CHECK.md`; ≤ 5 lines of notes.

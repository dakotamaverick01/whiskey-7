# NEON-058 Self-Check

## Done when
- **✓ Engines beat and sit mainly in 100–400 Hz; airframe and rattles audible but under them; door roar rises toward the door; surge, throttle-back and GO swell follow the story; flak unchanged on top.**
  - Evidence: `spectrum-cruise.png` (peak 215.3 Hz, 81.1% of energy in 100–400 Hz, two engines ~3.5% apart at 206 / 213.2 Hz firing rate + 63 / 65.2 Hz prop thrum + 230 Hz exhaust noise), `spectrum-red.png` (peak drops −8% to 193.8 Hz, RMS drops −1.7 dB from −23.1 to −24.8 dBFS, 84.6% in 100–400 Hz), `door-level.txt` (−14.00 dB at front bulkhead → −0.45 dB in the door, +3.00 dB GO swell at green light), `nodes.txt` (flak burst `thump()` runs unchanged with 20 transient nodes and −3 dB engine duck).
- **✓ Silent switch and lock/unlock handled as above; no pops or clicks at start, at red, at green or at the end fade.**
  - Evidence: `src/scene/sound.js` plays a tiny 0.1 s silent looping WAV data URL (`<audio playsinline loop>`) started on the `#go` tap alongside `navigator.audioSession.type = 'playback'`; resumes `AudioContext` on `visibilitychange`, `pageshow`, `statechange`, and passive `pointerdown` while visible; start ramps from 0 after 20 ms (`setTargetAtTime`); red/green/door transitions use `setTargetAtTime`; `ctx.story?.ended` fades `master.gain` smoothly to 0 before `director.js` suspends.
  - Note: Real iPhone hardware silent-switch and lock/unlock audio playback cannot be heard in headless Linux Chrome (`?` on physical device until the owner's iPhone test).
- **✓ Budgets kept; no page errors; `node tools/check.mjs NEON-058` PASS; `SELF-CHECK.md`; ≤ 5 lines of notes.**
  - Evidence: `nodes.txt` (120.2 s soak run, 0 page errors, 0 console errors), `trailer/t1.jpg`–`t6.jpg` (0 errors).

## Budget check
- **Draw calls / triangles:** +0 draw calls, +0 triangles (audio-only change; no scene geometry/materials added).
- **Running audio nodes (bed):** 29 nodes (budget `<= 40`); total at cruise/green = 32 (bed + master/limiter/engineDuck), peak during close flak burst = 49 (returns cleanly to 32 with no leaked nodes).
- **Noise `AudioBufferSource` loops:** 1 reused white-noise buffer and 1 looping `AudioBufferSource` for the entire bed (budget `<= 1`).
- **Per-frame node creation:** 0 (rattles reuse 1 persistent `BiquadFilter` + `GainNode` scheduled on `ac.currentTime`; parameter updates throttled to 100 ms).
- **File sizes:** `src/scene/sound.js` = 11.5 KB, `src/scene/sound-bed.js` = 9.7 KB (both under 15 KB).
- **Optional 20 s audio clip:** Not recorded (headless Chrome container has no audio output capture device).

## Trailer shots
- Saved `review/NEON-058/trailer/t1.jpg` through `t6.jpg` (76–90 KB each, all under 300 KB, 0 page errors).

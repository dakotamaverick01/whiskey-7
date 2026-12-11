# NEON-056 Self-Check

## Done when
- **✓** A close burst visibly jolts the view for ~0.3 s and settles; far bursts barely tremble; `?noshake` removes it.
  - Evidence: `burst-0-after.jpg` (+0 ms: camera tilted `+0.742°` roll, `0.756°` total shake, `0.958 cm` pos offset), `burst-1-after.jpg` (+50 ms: `0.242°`, `0.254 cm`, plane kick `+1.51°`), `burst-2-after.jpg` (+200 ms: `0.060°`, `0.024 cm`), `burst-3-after.jpg` (+500 ms: settled at `0.037°` low rumble tremor, `0 cm` offset).
  - `?noshake` test: `ctx.shake.disabled = true`, `camRollDeg = 0°` while plane kick still moved `ctx.plane.rotation.z`.
- **✓** Men flinch after the jolt, unevenly; far bursts move only a few men; no unison jerk.
  - Evidence: `burst-0-after.jpg` (`0` flinching, `19` pending), `burst-1-after.jpg` (`1` flinching, `18` pending), `burst-2-after.jpg` (`13` flinching, `6` pending — visibly staggered poses across the bench), `burst-3-after.jpg` (`2` finishing, `0` pending).
- **?** The burst sounds like crack + boom + rattling fuselage (+ shrapnel when close), with near/far clearly different.
  - Evidence: Implemented in `src/scene/sound.js` on the Web Audio clock (`ac.currentTime + delay`) with stereo panning, distance LP (`600 Hz` far → `12 kHz` close), 4-bandpass fuselage rattle (`180/340/620/1150 Hz ±10%`, Q 6–12), close-only crack (`≥ 1.6 kHz`) + 6–13 panned 3–8 ms metallic shrapnel ticks + `-3 dB` / `0.3 s` engine duck. Verified running in Chrome `AudioContext` + 105-burst stress test with 0 errors. Marked `?` because this headless Linux VM has no audio loopback or `ffmpeg` to record a live sound clip; needs listening check on headphones/iPhone.
- **✓** No page errors, no pops, the red/green and door scenes unchanged; JS and audio budgets kept.
  - Evidence: 0 page/console errors across burst capture, `?noshake`, audio stress test, and all 6 trailer shots (`trailer/t1.jpg`–`t6.jpg`, with `t5.jpg` red light and `t6.jpg` door unchanged).
- **✓** `node tools/check.mjs NEON-056` prints PASS, `SELF-CHECK.md` saved.

## Measurements (60 fps simulation + headless Chrome)
- **Peak camera shake (close burst, `strength = 1.6`, `near = 1.0`):** `0.95°–1.00°` rotation, `0.74–1.42 cm` position (captured frame `burst-0-after.jpg`: `0.756°` rot, `0.958 cm` pos).
- **Peak camera shake (far burst, `strength = 0.45–0.55`, `near = 0.04–0.13`):** `0.095°–0.211°` rotation, `0.09–0.20 cm` position.
- **Men flinching per burst (out of 17 awake men, 2 sleepers skipped until woken):**
  - Far (`strength = 0.45`, `near = 0.04`): `4 / 17` awake, delays `0.319–0.429 s`, min gap `25.4 ms`.
  - Mid (`strength = 1.05`, `near = 0.54`): `10 / 17` awake, delays `0.252–0.465 s`, min gap `18.2 ms`.
  - Close (`strength = 1.60`, `near = 1.00`): `17 / 17` awake, delays `0.144–0.512 s`, min gap `18.9 ms` (guaranteed `>= 18 ms`, never two men on the same frame).
- **Audio node count per burst:** `13` (far), `16` (mid), `20` (close) — all `<= 25` budget; all sources stopped and chains disconnected in `onended` within `1 s`.

## Budget check
- **Draw calls / lights / tris:** `+0` draw calls, `+0` lights, `+0` triangles (code-only).
- **JS cost (`shake` + `crew-flinch`):** `0.008–0.018 ms/frame` (budget `<= 0.15 ms/frame`, zero per-frame allocations).
- **File sizes (all `< 15 KB`):** `crew-layer.js` `12.5 KB` (shrunk from `15.3 KB`), `crew-flinch.js` `6.5 KB`, `shake.js` `5.2 KB`, `motion.js` `3.7 KB`, `sound.js` `11.2 KB`, `director.js` `9.7 KB`, `main.js` `5.3 KB`.
- **Screenshots:** `burst-0/1/2/3-before.jpg`, `burst-0/1/2/3-after.jpg`, `trailer/t1..t6.jpg` — all `58–85 KB` (`<= 300 KB`).

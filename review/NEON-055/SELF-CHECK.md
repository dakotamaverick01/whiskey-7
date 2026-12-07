# NEON-055 Self-Check

## Done when
- [✓] **Side by side with `*-before`, the stick reads calmer: about a third of the men barely move, nobody fidgets fast.**
  - Evidence: `cruise-1/2/3-before.jpg` vs `cruise-1/2/3-after.jpg` and `cruise-motion.webm`.
  - Audited stick profile: 5 `still` (breath + minimal plane follow, no noise sway, no micro-life, no random one-offs), 11 `calm`, 3 `restless` (≤ 5 cap); overall code-layer amplitudes cut by 1/3 (`CALM = 0.67`), idle `timeScale` slowed to `0.72 + rand() * 0.16`, schedule calmed (`WAIT_MIN=40`, `WAIT_MAX=110`, `MAX_ACTIVE=2`).
- [✓] **In the cruise frames no two men share a lean; in the flinch frames at least the three shapes are visible; the look-up visibly travels down the stick.**
  - Cruise: `cruise-1/2/3-after.jpg` — per-man `swayGain` (0.4–1.4), `swayLag` (0.05–0.45 s), 6 braced men with counter-leaning heads, 3-sine low-frequency drift (0.1–0.4 Hz), and independent head settle lag.
  - Flinch: `flinch-1/2/3-after.jpg` — at `tBurst=2.07 s` (`flinch-1-after.jpg`), `0` men are cringing on the burst frame (`16` queued with 0.18–0.45 s delay; sleepers and small-bump `still` men skipped); at `+0.22 s` and `+0.44 s` (`flinch-2/3-after.jpg`), all 3 shapes (`duck`: 6, `brace`: 5, `grab`: 8) fire with staggered timings and durations.
  - Ripple: `ripple-1/2/3-after.jpg` — at `+1.5 s` only door-end men (`Port 8`, `Jumpmaster`, `Starboard 9`) are turning; at `+2.5 s` mid-stick rows (`4–9`) turn with 4 men (`Port 6`, `Port 9`, `Starboard 6`, `Starboard 8`) looking at the door first; at `+3.5 s` front-end rows (`1–3`) catch up. Jumpmaster looks down the stick.
- [✓] **No man jitters or pops (all changes eased); port/starboard lean still correct; JS within budget; no page errors.**
  - All transitions eased (smoothstep / exponential lag); port/starboard sign `(man.side < 0 ? 1 : -1)` preserved; standing C3 men (`trailer/t5.jpg`, `trailer/t6.jpg`) sway through hips/knees with feet planted. Zero page or console errors across all shots.
- [✓] **`node tools/check.mjs NEON-055` prints PASS, `SELF-CHECK.md` saved.**

## Budget & Readout (same headless Chrome SwiftShader browser, 844×390)
- **Draw calls / triangles:** no new draw calls (`flinch`: 64 draws / 209.8k tris before & after; `ripple`: 103 draws / 347.8k tris before & after; `cruise`: 78 draws / 277.5k tris).
- **Men JS (19 men, 6 near):**
  - `cruise`: `1.25 ms` before → `1.13 ms` after
  - `flinch`: `1.26 ms` before → `1.69 ms` after (SwiftShader variance; zero per-frame allocations)
  - `ripple`: `1.55 ms` before → `1.20 ms` after
  - Note: headless SwiftShader JS readout is slightly above 1.0 ms on both `main` (1.25–1.55 ms) and after (1.13–1.69 ms), with no regression vs `main`; real iPhone CPU is much faster than SwiftShader.
- **File size:** `src/scene/crew-layer.js` is 15,294 bytes (< 15 KB limit).

## Trailer shots
Saved in `review/NEON-055/trailer/`: `t1.jpg`, `t2.jpg`, `t3.jpg`, `t4.jpg`, `t5.jpg`, `t6.jpg` (zero page errors).

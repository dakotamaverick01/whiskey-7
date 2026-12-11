# NEON-060 — Ship pass: the other C-47s and the clouds

**Model:** Gemini 4 Neon · **Branch:** `neon/060-outside` (new, from the **latest** `main`) · Follow `AGENTS.md`.
Code only, no Blender (remote is fine). Runs in parallel with 057/058/059: stay inside your files.

## Goal
Through the windows, the other aircraft of the serial should read as real C-47s on D-Day night: the right shape
(rounded nose, tall rounded fin, tapered wings with the dihedral, engine nacelles), **black-and-white invasion stripes**
on wings and rear fuselage catching the moonlight, dim blue formation lights, exhaust glow, prop discs. The clouds
should stop looking like a pattern: a moonlit deck below with real depth, and now and then a wisp rushing past the
window close up so you feel the speed.

## Why
- The owner (5 Dec): "The other planes' models are improved but need a lot of refinement." and "The clouds are
  distracting and need serious attention. They're the biggest point of failure." NEON-017 and NEON-028 helped (puffs
  gone, bank reads) but the formation ships are still boxy at the distances you see them, have no invasion stripes,
  and the deck repeats.
- `src/scene/outside-formation.js` is **15,292 B, at the cap**: split before adding anything.

## Your task
1. **Split first:** move the ship geometry into new `src/scene/outside-formation-ship.js`; same look, then improve.
2. **The ships** (~4.4k tris each today, 8 ships): better silhouette at 30–300 m (nose, cockpit glazing as a dark band,
   fin and rudder profile, wing taper and dihedral, nacelles), invasion stripes (3 white + 2 black bands, about 60 cm
   each, around the rear fuselage and on the wings inboard of the nacelles; slightly dirty, not paper white),
   olive-drab top with lighter grey belly, faint panel variation in the shader, dim blue formation lights on the
   wingtips/top (they were used that night), exhaust glow at the nacelles, a translucent prop disc. Keep everything in
   one merged mesh/material per LOD as now. A CC0 or CC-BY C-47 glTF (≤ 2 MB, credited in `assets/CREDITS.md`) is
   allowed **only** if you find a real one with a clear licence page; otherwise build it in code.
3. **The clouds** (`outside-clouds.js`): break up the deck's repetition (two noise scales, domain warp, moonlit tops
   brighter on the moon side, darker gaps showing the sea), keep the fog bank at 1:45–2:04, and add **close wisps**: a
   few soft billboards that occasionally stream past just outside the windows (fast, translucent, lit by the moon and
   the exhausts) during the cloud stretch (105–127 s) and rarely in cruise. None over land.

## Allowed files
- `src/scene/outside-formation.js`, `src/scene/outside-formation-ship.js` (new), `src/scene/outside-clouds.js`
- `assets/c47/*` (only a credited CC0/CC-BY C-47 model, if used) and `assets/CREDITS.md` (its row only)
- `review/NEON-060/*`

## Read first (don't change)
- `src/scene/outside-shared.js` (`SPEED`, rng), `src/scene/outside.js` (render order), `src/scene/flak.js` (bursts
  light the ships), `reference/` notes on the formation (GROK-002: W7 led its serial; formation behind us).

## Budget (phone)
Today's draw calls for formation + clouds must not grow by more than +2 in total (wisps included); triangles for the
whole formation ≤ 50k (both LODs counted at the worst moment); textures: none new except a credited model's. Cruise 60
and the flak-on 30 lock must hold (the owner's `?ridetest`). Each `.js` under 15 KB.

## Look at it
`node tools/serve.mjs`, 844×390. Save `*-before.jpg` (main) and `*-after.jpg` to `review/NEON-060/`:
1. `ships-near`: `/?story&t=60&cam=-0.3,1.6,1.9,0.05` (find a window view of the nearest ship; write the exact cam you
   used in SELF-CHECK), `ships-flak`: same view at `t=150`.
2. `deck`: `/?story&t=40&cam=0.3,-1.5,-1.4,-0.35` (looking down through a starboard window); `bank`: same at `t=110`.
3. `wisp`: a frame with a wisp passing the window (any time in 105–127 s).
4. The six trailer shots.

## Done when
- Ships read as C-47s with invasion stripes at window distance, in moonlight and in flak light.
- The deck no longer shows a repeating pattern; wisps pass the windows now and then; fog bank and coast timing
  unchanged; nothing over land.
- Budgets kept; no page errors; `node tools/check.mjs NEON-060` PASS; `SELF-CHECK.md`; ≤ 5 lines of notes.

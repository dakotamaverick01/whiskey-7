# NEON-045 — Clip lab (`?animlab`) and the 19-man crowd test

**Model:** Gemini 4 Neon · **Branch:** `neon/045-clip-lab` (new, from `main`) · Follow `AGENTS.md` and
`tools/blender/README.md` ("Rig and clips": the file formats you load).

## Goal
The owner judges every movement of the men on his iPhone, **in the real cabin light**, before we build the whole stick.
This job builds that viewer, and a stress test that tells us early whether 19 moving men are affordable. Pack of 2.

## Why
Lesson from NEON-025: Blender studio renders looked fine while the man was a dark lump in the cabin. So motion is only
ever reviewed in the game. The rig (NEON-043) and the first clips (NEON-044) are being built in parallel, so the lab
must work with whatever exists and switch to the real files automatically when they arrive.

## Your task
1. **Clip lab** — new `src/scene/anim-lab.js` (+ `src/scene/anim-lab-ui.js` if needed), active only with `?animlab`:
   - Loads the rig `assets/men/rig/trooper_<face>.glb` (`&face=clean|full|streak`, default `streak`). **Until that
     file exists**, fall back to the bare base body `tools/blender/sources/quaternius/Superhero_Male_FullBody.gltf`
     (same skeleton) and show "TEST RIG" on screen.
   - Places the man at a real seat: starboard seat index 6, origin = seat-top centre (contract), facing the aisle,
     in the cabin's real lights (look `a` by default, `&look=` works). Free camera as today, plus
     `&cam=` presets: `side` (aisle, 1.6 m away, eye level of a seated man) and `front` (across the aisle).
   - Reads `assets/men/anims/clips.json` and every pack GLB it lists; plays clips with `THREE.AnimationMixer`.
     If the file is missing, offer one built-in test clip made in code (head turns left/right over 4 s) so the lab is
     testable now.
   - Small overlay (bottom, thumb-sized, ≥ 44 px buttons): clip picker, play/pause, loop on/off, speed 1× / 0.5× /
     0.25×, **Next** that crossfades (0.35 s) into the next clip, a **sequence** mode `&seq=idle_x,move_y,move_z` that
     plays clips back to back with crossfades and applies each clip's `endOffset` / `endYaw` from `clips.json` when it
     ends (the man moves to where the clip left him: no jump back).
   - Material: one `MeshStandardMaterial` with vertex colours; read the palette index from UV map `w7_mat` and apply the
     same tone and rim weights as `src/scene/trooper-glb.js` (`MAT_TONE`, `MAT_RIM`), so he matches the approved
     `?newman` look. Near version only in the lab; `&far` shows `man_far`.
2. **Crowd test** — `&crowd=19` (works with `?animlab` and with `?story`, so `?story&t=130&ridetest&crowd=19` runs):
   hides the old men from your own module (`ctx.stick.mesh.visible = false` and the same for `ctx.stick.standing`: the one allowed write to `ctx.stick`) and puts one skinned man in each of the 19 stick seats
   (`ctx.stick.seats`), each playing the first loop clip (or the test clip) with a random start time and speed
   0.9–1.1×. The 6 men nearest the camera use `man_near`, the rest `man_far` (re-picked every 0.5 s). Men cast
   shadows from `man_far` only (one way: the far mesh on an extra layer the shadow camera sees and the main camera
   doesn't; if three r169 can't do that cleanly, near casts and say so). Far men update their mixer every 2nd frame.
   No standing up in crowd mode: they stay seated all ride.
3. **Readout line** (lab and crowd): men count, near count, men draw calls, and the ms the men's JavaScript takes per
   frame (mixer + skeleton update, `performance.now()` around it, averaged over 1 s).

## Allowed files
- `src/scene/anim-lab.js`
- `src/scene/anim-lab-ui.js`
- `src/scene/crowd-test.js`
- `review/NEON-045/*`

## Read first (don't change)
- `src/main.js` (the `OPTIONAL` list that loads your two modules; don't change it), `src/scene/stick.js`
  (seats, the `?newman` hook), `src/scene/trooper-glb.js` (loader, Draco path, tones), `src/scene/shadows.js`.

## Budget (phone)
Lab: +1–2 draws. Crowd: ≤ +19 main draws and ≤ +19 shadow draws vs the old men (which you hide), men JS ≤ 1.0 ms on
the desktop readout (the phone is the judge later). Each `.js` file under 15 KB. No changes to `src/core/`.

## Look at it
`node tools/serve.mjs`, 844×390. **No registering needed:** `src/main.js` already loads `src/scene/anim-lab.js`
when the address has `animlab`, and `src/scene/crowd-test.js` when it has `crowd`, each after all other modules
(`export function create(ctx)` as usual; `create` may start async loading and return `{ update }` at once). Put the
lab's UI in `anim-lab-ui.js`, imported by `anim-lab.js`. Save to `review/NEON-045/`:
1. `lab-side.jpg`: `/?animlab&cam=side` (test rig or real rig in the seat, lit like the men around him)
2. `lab-front.jpg`: `/?animlab&cam=front`
3. `lab-overlay.jpg`: the overlay open on the clip picker
4. `crowd-t60.jpg`: `/?story&t=60&crowd=19` (whole stick, seated)
5. `crowd-t215.jpg`: `/?story&t=215&crowd=19` (red light; they stay seated in this test)

## Done when
- The lab runs with no console errors **with and without** the rig/clip files present (test rig + test clip fallback).
- The man sits in the seat (no floating, no sinking: compare with his neighbours in `lab-side.jpg`) and reads in the
  cabin light like `?newman`.
- `&seq=` crossfades with no snap and applies `endOffset` (check with any two clips, or note what you couldn't test).
- Crowd: 19 men animate out of step; readout shows men draws ≤ 38 and the JS ms.
- `node tools/check.mjs NEON-045` prints PASS, `review/NEON-045/SELF-CHECK.md` + the six trailer shots (with
  `&crowd=19` added) saved, branch pushed, ≤ 5 lines of notes.

# NEON-044b — First moves, fix round: hips at the right height, no pop, readable idle

**Model:** Gemini 4 Neon · **Branch:** the **same** `neon/044-first-clips` (Claude merged latest `main` into it, so the
Clip lab and `tools/clip_probe.mjs` are there): `git checkout neon/044-first-clips && git pull`. Follow `AGENTS.md`
("Blender route") and `tools/blender/README.md` ("Rig and clips").

## Goal
The same four clips, but in the game the man sits **on** his seat with boots on the floor, stands up without sinking
through the floor, and goes into the hook-up **without a pop**. The nervous idle reads as nervous from 2–3 m away.

## Why (Claude measured it in the real Clip lab; your strips show the same thing)
The clip shapes are good (anticipation, reduced lean, the reach). The **pelvis location is wrong in every clip**.
`node tools/clip_probe.mjs . idle_nervous,move_stand_up,move_hook_up,idle_hooked` on your branch:
```
FAIL floor  idle_nervous: lowest mesh point 76.8 .. 77.4 cm from the floor   (he floats above his seat)
FAIL floor  move_stand_up: lowest mesh point -37.3 .. 77.1 cm                 (ends 37 cm through the floor)
FAIL floor  move_hook_up: 6.1 .. 6.5 cm      FAIL floor  idle_hooked: 5.1 .. 9.0 cm   (standing, floating)
FAIL switch move_stand_up -> move_hook_up: worst jump head 75.0 cm             (the pop)
info idle_nervous: travel head 4.2 · hand_r 10.1 · feet 0.7 cm                (almost frozen)
info idle_hooked: feet 10.3 / 7.3 cm                                           (feet slide)
```
On `main` without your clips the same rig measures 1.6 cm (correct), so it's the clip data, not the rig or the lab.
Your `move_stand_up` strip shows it too: the seated man's head is higher than the standing man's.
`anim_check.py` missed it because "seat drift" measures movement, not where he is.

## Your task (numbered; do them in order)
1. **Pelvis location.** Find the bug in `anim_pack1.py`'s pelvis translation (likely: UAL's absolute pelvis height
   added on top of our rest height, or Blender bone-local axes mixed with armature axes). Rule: our pelvis =
   **our rest position + (UAL pelvis change from UAL rest) × 1.035**, in armature space. Seated: hips on the seat
   (seat top is the origin), boots flat on the floor (−0.48 m), hips front-to-back on the seat (today he also sits
   ~28 cm back toward the wall).
2. **Root motion hand-off.** Leave the `root` bone unkeyed (it's keyed with rotation today; the man turns with the
   pelvis). `move_stand_up`'s last frame must put the pelvis exactly at `endOffset` (in the man's seated frame) with
   the net turn = `endYaw`; `move_hook_up` and `idle_hooked` are authored standing at the origin, facing forward. Then
   the lab's hand-off (move the holder by `endOffset`, turn by `endYaw`, start the next clip) has nothing to jump.
   He must end **facing the door (aft)**: check the direction against `src/scene/stick-moves.js`.
3. **Hook-up reach:** at the clip-on moment the gripping hand is at the cable, 1.74 m above the floor ± 5 cm (the
   `hand_r` bone was ~1.87 m). Re-check after step 1, since the float changes it.
4. **`idle_nervous` must read at 2–3 m:** knee bounce visible (knee rises 2–3 cm on the heel, broken rhythm, toes
   planted), the two glances turn the head ≥ 25°, the right hand actually lands on the reserve strap and stays a
   moment. Breathing in the chest. Keep it subtle-but-nervous, not cartoonish.
5. **`idle_hooked`:** feet stay planted (≤ 1 cm); weight shifts come from hips and knees, not sliding feet.
6. **`anim_check.py`, two new checks** so Blender catches this next time, run on the **exported `pack1.glb`
   re-imported**, not on the Blender action: `floor` (lowest point of the dressed mesh within ±2 cm of −0.48 m at
   every sampled frame) and `--chain a,b,c` (last frame of a, with its `endOffset`/`endYaw` applied, vs first frame of
   b: pelvis, feet and head within 2 cm).
7. **Prove it in the game:** `node tools/clip_probe.mjs . idle_nervous,move_stand_up,move_hook_up,idle_hooked` must
   print `CLIP_PROBE: PASS`. Paste the whole output into `SELF-CHECK.md`. One-time setup is in the file's header
   (scratch folder outside the repo; on the Mac it finds Chrome by itself, or set `W7_CHROME`).

## Allowed files
- `tools/blender/anim_pack1.py`
- `tools/blender/anim_check.py`
- `assets/men/anims/*`
- `review/NEON-044/*`

## Read first (don't change)
- `tools/clip_probe.mjs` (how the game plays and measures your clips), `src/scene/anim-lab.js` (`applyRootMotion`,
  `advanceSequence`), `src/scene/stick-moves.js` (which way is aft), `tools/blender/README.md` "Rig and clips".

## Budget
`pack1.glb` ≤ 600 KB. No change to the rig files.

## Look at it
The Clip lab is on your branch now. In your browser at 844×390 open
`/?animlab&cam=side&seq=idle_nervous,move_stand_up,move_hook_up,idle_hooked` and save `lab-seq-1.jpg` … `lab-seq-4.jpg`
(one frame per clip, boots and seat visible) plus `lab-switch.jpg` (the frame right after stand-up ends), and new strips.

## Done when
- `CLIP_PROBE: PASS` (all floor and switch lines), output in `SELF-CHECK.md`; `anim_check.py` PASS incl. `floor` and
  `chain`.
- Lab shots: seated boots on the floor, hips on the seat, no pop at the switch, hand at the cable.
- `node tools/check.mjs NEON-044b` prints PASS, branch pushed, ≤ 5 lines of notes (say what the pelvis bug was).

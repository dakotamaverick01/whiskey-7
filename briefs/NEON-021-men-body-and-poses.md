# NEON-021 — Men, part 1: the body, the jump suit, boots, faces and the pose library

**Model:** Gemini 4 Carbon (trial) · **Branch:** `neon/021-men-body` · Follow `AGENTS.md` (incl. "Blender route") and **`tools/blender/README.md`**
(the men pipeline contract). Runs at the same time as NEON-019, 022, 023, 024: stay inside your allowed files.

## Goal
The foundation every other part fits onto: a 1944 paratrooper's **body in an M1942 jump suit and jump boots**,
with three face treatments, plus the **library of poses** the men will use in the game: seated (nervous), standing
hooked up, shuffling to the door, and the small fidget movements that keep a seated man from ever going
fully still. Nothing changes in the game yet; the assembler (a later job) puts it together.

## Why
Tier 4 replaces the code-built men with real models (PLAN.md, "Tier 4 plan"). NEON-020 proved the route. The owner's
direction: faces **a mix** of fully blackened, streaked and clean; the stick is **"subtle but nervous"**: nobody
keeps perfectly still on that flight.

## Your task (a pack of 3)
1. **Commit the source and the suit.** Copy the regular male FullBody model (and the pack's licence/readme) into
   `tools/blender/sources/quaternius/`. Script `tools/blender/body.py`:
   - imports it; **delete the body faces hidden under clothing** (torso, arms, legs: keep head, neck, hands);
   - builds the **M1942 jump suit** around the body: loose cotton coat and trousers (2–4 cm off the body, fuller at
     thighs and back), coat worn over the trousers, collar, the slanted chest pockets, the **big bellows cargo
     pockets on both thighs** (the jump suit's signature), knife pocket on the collar, reinforced knees and elbows;
     trousers **bloused** (puffed) over the boot tops;
   - **Corcoran jump boots**: brown leather, laced high up the shin, toe cap and heel;
   - gives the face three treatments by vertex colour on the skin: **clean**, **streaked** (dark diagonal bands
     across cheeks, nose and forehead), **full** (blackened, eyes and lips left lighter). Export three files
     `assets/men/parts/body_clean.glb`, `body_streak.glb`, `body_full.glb` (same mesh), `w7_bone` = `SKIN`.
   Budget: ≤ 10k triangles, all of it.
2. **Pose library**, `tools/blender/w7_poses.py`, importable by other scripts (`import w7_poses`):
   `POSES = { name: { bone: (x°, y°, z°, order) } }` and `apply_pose(armature, name, weight=1.0)`, `FIDGETS` as
   small changes on top of a pose. Poses (all judged on the real cabin: seat height 0.46 m, seats 0.62 m apart,
   heavy kit on chest and back so men sit **forward on the seat edge, leaning forward**, never back against the wall):
   - `seated_a` (elbows on knees, head down), `seated_b` (upright, hands on the reserve, head up),
     `seated_c` (leaning on the next man, head tilted back);
   - `standing_hooked` (left arm raised, hand at head height holding the static line on the overhead cable; right
     hand on the reserve), `shuffle_l`, `shuffle_r` (two steps of the shuffle to the door);
   - fidgets: `knee_bounce_l`, `knee_bounce_r`, `head_left`, `head_right`, `head_up`, `hand_to_strap` (right hand
     to the chest strap), `hands_rub`, `shoulders_roll`, `breathe`. Small and quick, the way nerves look.
3. **Previews.** `review/NEON-021/`: the suited man in rest pose (front ¾ and side, one per face treatment), and a
   **contact sheet of every pose and fidget** (`poses.jpg`, small frames with labels).

## Allowed files
- `tools/blender/body.py`, `tools/blender/w7_poses.py` (new)
- `tools/blender/sources/quaternius/*` (the source model and its licence; ≤ 5 MB in all)
- `assets/men/parts/body_clean.glb`, `body_streak.glb`, `body_full.glb` (new, ≤ 1 MB each)
- `assets/CREDITS.md` (the **Men** section only)
- `review/NEON-021/*`

## Read first (don't change)
- `tools/blender/README.md` (contract), `tools/blender/proof_man.py` (posing code that works).
- `reference/interior-and-kit.md`, `reference/photos/`, and SCOUT-001's `reference/kit-dossier.md` and
  `reference/kit-photos/` when they're on main (README says how to read them).

## Look at it
Previews as above. No game screenshots this time.

## Done when
- One command rebuilds all three `.glb` files and the previews. Reads as a 1944 paratrooper in a jump suit even
  without the chute and helmet; the poses look natural from the side (no knees through the chest, no broken
  wrists), and the fidgets read as nerves.
- Notes (≤ 5 lines): triangles, script time, which poses were hardest, anything in the contract that didn't fit.
- `node tools/check.mjs NEON-021` prints PASS, branch pushed.

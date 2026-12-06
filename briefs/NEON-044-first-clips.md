# NEON-044 — First moves: seated nervous idle, stand up, hook up (+ the clip checker)

**Model:** Gemini 4 Neon · **Branch:** `neon/044-first-clips` (new, from `main`) · Follow `AGENTS.md` ("Blender route")
and `tools/blender/README.md` ("Rig and clips" is the contract). **Start only after SCOUT-003 is merged**: read
`reference/animation-sources.md` first; it names the mocap clips and download links.

## Goal
The mock-up the owner approves before we build the stick: one man who sits nervously, stands up out of a low bucket seat
under 40 kg of kit, and hooks his static line to the cable, all smooth, no snaps, moving like a real person. Pack of
3 clips (+ one short hold loop) and the checker every later clip pack will use.

## What SCOUT-003 found (merged; this overrides anything above or below that disagrees)
- Free Standard packs have **43 clips each**, not 120/130. There's no nervous, sleeping, praying or turn clip. So
  `idle_nervous` = `Sitting_Idle_Loop` (UAL1, nearly frozen) **plus our own layers**; that's expected, not a failure.
- Base clips to use: `Sitting_Idle_Loop` (UAL1), `Sitting_Exit` (UAL1, 1.03 s: slow it to 2.0–2.8 s and **reduce the
  forward lean** so the chest reserve doesn't hit the thighs), `Idle_Loop` (UAL1, the stand it ends in), hook-up from
  `Interact` (UAL1) or `Yes` (UAL2) raised to the 1.74 m cable. Take the files **without** `_RM`.
- Same 65 bone names and parents, but **different proportions and rest angles** (pelvis height 0.917 vs our 0.949;
  rest differs up to 17° at `neck_01`, 14° `spine_03`, 12° clavicles). So:
  1. Keep rotations + pelvis location only; drop all other location and every scale track.
  2. Scale pelvis location by 0.949 / 0.917 ≈ 1.035.
  3. **Copy each bone's change from the UAL rest pose, not its raw angle**, so our neck and shoulders don't tilt 12–17°
     wrong. Render a strip of the raw copy next to the rest-relative copy for one frame of `Sitting_Idle_Loop`, save it
     as `review/NEON-044/retarget-compare.jpg`, and say which one you used.
- **No CMU, no Mixamo** (AGENTS.md rule 6: CC0/CC-BY only).

## Your task
1. **Sources:** itch.io gives only short-lived links: open https://quaternius.itch.io/universal-animation-library
   (and `-2` if you use `Yes`), "Download Now" → "No thanks, just take me to the downloads" → the Standard zip. Take
   `Unreal-Godot/UAL1_Standard.glb` (and `UAL2_Standard.glb` only if used), check the SHA-256 against
   `reference/animation-sources.md`, and put them in `tools/blender/sources/quaternius-anim/` with the licence renamed
   `License_UAL1.txt` / `License_UAL2.txt`. One credit line per pack in `assets/CREDITS.md`. **If you can't download,
   stop and say so in your notes** (the owner drops the zip into the repo folder); don't substitute another source.
2. **`tools/blender/anim_pack1.py`** writes `assets/men/anims/pack1.glb` + its lines in `assets/men/anims/clips.json`:
   - `idle_nervous` (loop, 8–10 s): seated, weight on the seat, back against the pack. Knees bounce in a broken
     rhythm (not a metronome), right hand goes to the reserve strap and back, two quick glances (one to the door, one
     across the aisle), breathing in the chest. Base it on the best seated idle from Scout's list, layered with our
     `w7_poses.py` fidgets (`knee_bounce_*`, `hand_to_strap`, `head_left/right`, `breathe`).
   - `move_stand_up` (2.0–2.8 s, `from: idle_nervous`): **anticipation** (lean forward, hands to knees or seat edge),
     push up slow because of the weight, a small stagger to balance, step into the aisle and turn to face aft. Base it
     on Scout's best sit-to-stand clip; adjust the start to our seated pose and the end to `standing_hooked`'s stance
     without the arm. Record `endOffset` / `endYaw` (contract: he ends ~0.45 m into the aisle, facing aft).
   - `move_hook_up` (1.5–2.0 s): standing, right arm reaches up to the anchor cable (1.74 m above the floor, straight
     above the line he stands on), a short clip-on motion, then the hand comes down to shoulder height holding the
     static line. Ends in the `standing_hooked` pose.
   - `idle_hooked` (loop, 4–6 s): standing hooked, swaying a little with the plane, small weight shifts, free hand
     touching the reserve once.
   Keys follow the contract: rotations, pelvis location only, no scale, 30 fps; loops close; one-offs start in their
   idle's pose (≤ 3°). Each clip's `source` names the UAL clip it started from, or `scripted`.
3. **`tools/blender/anim_check.py`** (reusable): `-- --pack assets/men/anims/pack1.glb [--rig assets/men/rig/trooper_streak.glb]`.
   For every clip: loop seam error (degrees, max bone), foot and seat contact drift in seated clips (≤ 1 cm), kit
   overlap + gap at 8 evenly spaced frames on the **dressed, slimmed** rig (reuse `assemble.py`'s check functions),
   no scale keys, a `clips.json` line with all fields, and an 8-frame contact strip
   `review/<JOB>/<clip>-strip.jpg` (side view, 1600×400). If the rig file isn't on `main` yet, run on the bare base
   body, print `NO RIG: kit checks skipped`, and say so in your notes (Claude re-runs at merge). One PASS/FAIL line
   per clip and per check.

## Allowed files
- `tools/blender/anim_pack1.py`
- `tools/blender/anim_check.py`
- `tools/blender/sources/quaternius-anim/*`
- `assets/men/anims/*`
- `assets/CREDITS.md`
- `review/NEON-044/*`

## Read first (don't change)
- `reference/animation-sources.md` (Scout's shortlist), `tools/blender/w7_poses.py`, `tools/blender/assemble.py`
  (check functions), `tools/blender/proof_man.py` (seated angles), `src/scene/stick-moves.js` (where the line stands).

## Budget
`pack1.glb` ≤ 600 KB. Only the bones that move need keys (drop finger tracks where the hand shape doesn't change).

## Look at it
If `src/scene/anim-lab.js` is on `main` (NEON-045), test in it: `/?animlab&cam=side&seq=idle_nervous,move_stand_up,move_hook_up,idle_hooked`
and save `lab-seq-1.jpg` … `lab-seq-4.jpg` (one frame per clip) to `review/NEON-044/`. If it isn't, the strips are
enough; say so.

## Done when
- `anim_check.py` prints PASS for all four clips (or `NO RIG` for the kit lines only).
- The strips show: anticipation before standing, no feet sliding while seated, no arm through the reserve or pack, the
  hand actually reaching the cable height, nothing snapping between the last frame of one clip and the first of the next.
- `node tools/check.mjs NEON-044` prints PASS, `review/NEON-044/SELF-CHECK.md` saved, branch pushed, ≤ 5 lines of notes
  (say which UAL clips you used and which moves are scripted).

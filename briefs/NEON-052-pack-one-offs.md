# NEON-052 — Clip pack 4: the one-offs (glances, checks, a word and a nod)

**Model:** Gemini 4 Neon · **Runs on:** The owner's Mac (needs Blender + node) · **Branch:** `neon/052-one-offs`
(new, from `main`) · Follow `AGENTS.md`. Runs **in parallel** with NEON-050 and NEON-051 (no shared files).

## Goal
The small moves that make the stick feel alive: every 20–60 s a man glances at the door, checks a buckle, wipes his
face, or leans over to say a word and gets a nod back. The scheduler (`crew-schedule.js`, NEON-048) already plays any
clip named in `CAST` with a 0.3 s crossfade in and 0.4 s out; at most 3 men at once. This job makes the clips.

## Read first (don't change)
`tools/blender/README.md` "Rig and clips" (**new: shared helper `w7_clips.py`, seated neutral, per-pack clip list**),
`tools/blender/w7_clips.py`, `tools/blender/anim_pack1.py`, `reference/motion-notes.md` §11 buckle, §12 helmet,
§13 wiping the face, §14 lean and nod, §15 queasy (mouth wipe), §10 (look down at boots) and "Rules of thumb",
`PLAN.md` "Cast", `src/scene/crew.js` `CAST` (the names you must produce), `src/scene/crew-schedule.js`.

## Directions in the cabin (Claude checked the seat layout)
Men face across the aisle. **Port men: aft (toward the door) is their RIGHT. Starboard men: aft is their LEFT.**
Front (toward "you", the 20th man) is the other way. The jump lights are aft by the door, high on the port wall.

## Your task
**`tools/blender/anim_pack4_oneoffs.py`** → `assets/men/anims/pack4_oneoffs.glb` + `pack4_oneoffs.clips.json`, built
only with the shared helper. **Every clip starts and ends in the seated neutral** (`from: "idle_nervous"`, the same
pose) and prints `check_pose_ends()` (≤ 3°). Upper body only: pelvis and legs stay on the mocap seated pose, feet
planted. Breathing (`breathe` fidget) runs through every clip so holds never freeze. 30 fps.
Build two small generators in your script instead of 16 hand-typed clips: **`look_once`** (head/neck/spine_02 turn
to a yaw/pitch, hold, return; anticipation 0.1 s, settle overshoot ≤ 2°) and **`hand_once`** (hand to a target on
the body, an action beat, return). Directional clips get a mirrored twin via your own `mirror_frames()` (swap `_l`/`_r`
bones, mirror across X); check the twin in the lab, not just the numbers.
| Clip | Seconds | What (motion-notes) | Who |
| --- | --- | --- | --- |
| `once_glance_door` | 2.4 | look right ~65°, slightly down, hold 1.0 s | Port 1 |
| `once_glance_you` | 2.2 | look right ~50° toward the front, hold 0.8 s, quick look away | Starboard 1 |
| `once_look_boots` | 3.5 | §10 drop-away: head +20° down to his boots, hold 2 s | Port 7 |
| `once_look_lights_r` / `_l` | 2.8 | look ~45° to that side and 15° up at the jump lights, hold 1.2 s | Port 9 = `_r`, Starboard 9 = `_l` |
| `once_check_buckle` | 3.0 | §11: right hand to the chest D-ring, two 0.4 s tugs, pat flat, back | Port 1, Port 9 |
| `once_tug_strap` | 2.6 | §12 chin cup: fingers under the chin 0.8 s, tug, back | Port 6 |
| `once_helmet_adjust` | 2.8 | §12: hand to the rim, rock helmet +6° fwd / −4° back, back | Port 4, Starboard 7 |
| `once_wipe_face` | 2.8 | §13: hand to brow, 0.9 s drag across, flick on the thigh, back | Port 6, Starboard 7 |
| `once_wipe_mouth` | 2.4 | §15: back of the wrist to the mouth 1.0 s, straight back to gripping the reserve | Port 8 |
| `once_pat_pockets` | 3.2 | pats chest pocket then thigh pocket, two pats each | Starboard 1 |
| `once_check_watch` | 2.6 | left wrist up and turned, head dips to it 0.8 s, back | Jumpmaster |
| `once_lean_word_r` / `_l` | 3.6 | §14 speaker: lean 15–20° to that side toward the neighbour's ear, 1.4 s hold with 2–3 small head/hand beats, lean back | Port 3 = `_r`, Starboard 2 = `_l` |
| `once_nod_reply_l` / `_r` | 3.2 | §14 listener: turn 25–30° to that side, hold 1.0 s, two firm nods (+12°, 0.35 s each), turn back | Port 4 = `_l`, Starboard 3 = `_r` |
The talking pairs aren't timed together yet (each is a separate one-off); that's fine for now. Claude renames the
`CAST` entries to the `_l`/`_r` clips when merging (not you). `once_cross_self` and `once_wake_jolt` are NEON-051's.
Kit: the reserve sticks out 12–15 cm over the lap, the Mae West thickens the chest: hands go **around** it, never
through it (the overlap check in `anim_check.py` catches this).

## Allowed files
- `tools/blender/anim_pack4_oneoffs.py` (new)
- `assets/men/anims/pack4_oneoffs.glb`
- `assets/men/anims/pack4_oneoffs.clips.json`
- `assets/men/anims/clips.json` (all asset files written by the script, never by hand)
- `review/NEON-052/*`

Need a change in the shared helper (w7_clips.py)? Don't make it: describe it in your notes.

## Budget (phone)
`pack4_oneoffs.glb` ≤ **500 KB** (short clips; key only the bones each clip moves).

## Checks (all PASS before you push)
1. `blender --background --python tools/blender/anim_pack4_oneoffs.py` (16 `ends_vs_seated_neutral` PASS lines).
2. `blender --background --python tools/blender/anim_check.py -- --pack assets/men/anims/pack4_oneoffs.glb --job NEON-052 --out-dir review/NEON-052`.
3. `node tools/clip_probe.mjs . idle_nervous,once_check_buckle,idle_nervous review/NEON-052/probe-buckle` and the same
   sandwich for `once_lean_word_r`, `once_wipe_face`, `once_glance_door`: floor + switch PASS.
4. `node tools/check.mjs NEON-052` → PASS.

## Look at it
Clip lab, 844×390: `/?animlab`, save `review/NEON-052/<clip>.jpg` at the key moment for 6 clips (your pick, include
both lean twins). Plus `/?story&t=60&crew&oneoffs=fast&cam=0.1,-1.6,1.9,-0.12` → `fast-1.jpg`, `fast-2.jpg` 2 s apart
(real one-offs now, no `stand_in`).

## Done when
All checks PASS, each one-off reads at 2–3 m as what it is, no snap in or out, nothing through the kit, the twins
lean/look the right way in the cabin, `SELF-CHECK.md` saved, branch pushed, ≤ 5 lines of notes. **Two pushes
allowed:** if time runs short, push the look clips + `once_check_buckle` + `once_wipe_face` first.

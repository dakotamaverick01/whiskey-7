# NEON-051 — Clip pack 3: sleepers and prayer (with their story moments)

**Model:** Gemini 4 Neon · **Runs on:** The owner's Mac (needs Blender + node) · **Branch:** `neon/051-sleep-pray`
(new, from `main`) · Follow `AGENTS.md`. Runs **in parallel** with NEON-050 and NEON-052 (no shared files).

## Goal
The two sleepers and the two praying men, each in his own pose, plus the two story moments that belong to them:
sleepers **jolt awake** at the first big flak burst and stay awake; Port 2 **crosses himself** at the red light.
The game already fires both (`crew-schedule.js`, NEON-048); it only needs the clips.

## Read first (don't change)
`tools/blender/README.md` "Rig and clips" (**new: shared helper `w7_clips.py`, seated neutral, per-pack clip list**),
`tools/blender/w7_clips.py`, `tools/blender/anim_pack1.py`, `reference/motion-notes.md` §3 rosary, §4 hands clasped,
§5 slumped forward, §6 head back, §7 waking jolt and "Rules of thumb", `PLAN.md` "Cast", `src/scene/crew-props.js`
(rosary sits in `hand_r`, draped toward `hand_l`), `src/scene/crew-schedule.js` (how triggers play).

## Your task
**`tools/blender/anim_pack3_sleep_pray.py`** → `assets/men/anims/pack3_sleep_pray.glb` + `pack3_sleep_pray.clips.json`,
built only with the shared helper. Mocap base `Sitting_Idle_Loop` for legs/pelvis (feet stay planted), scripted
upper body; 30 fps. These loops have their **own** rest pose (slumped, bowed), so they don't need to pass through the
seated neutral; the one-offs below start and end in their own idle's pose (`from` field, checked by `anim_check.py`
because they live in the same file).
| Clip | Seconds | What it does (motion-notes timings) | Who |
| --- | --- | --- | --- |
| `idle_sleep` | 13.0 | §5: forearms on the reserve, head ~40° down, breathing 5–7 s cycle, one micro-nod slip (+8–12° over 1.5 s) and half-catch (0.5 s). | Port 5 |
| `idle_sleep_back` | 14.0 | §6: head back against the wall, rolled 10–15° to one side, mouth-open read = chin up; one vibration slide 5–8°. | Starboard 5 |
| `idle_pray_rosary` | 10.0 | §3: head bowed, both hands at the chest holding the rosary, 3 bead advances (0.4 s, thumb/wrist), one lift toward the chin (1.5 s). | Port 2 |
| `idle_pray` | 12.0 | §4: hands clasped on the reserve, head bowed ~28°, 4–7 s holds, one slow squeeze (1.0 s, head to 32°). | Starboard 4 |
| `once_wake_jolt` | 2.0 | §7, **from `idle_sleep`**: 0.15 s freeze, 0.3 s snap upright, look 25° left then 30° right, settle with hands gripping the reserve sides. **Ends in the seated neutral** (he hands over to `idle_awake_after`). | Port 5, Starboard 5 |
| `idle_awake_after` | 9.0 | Awake and rattled: seated neutral at frame 0, fast breathing 16–18/min, hands gripping the reserve, two quick looks at the windows. | both sleepers after the jolt |
| `once_cross_self` | 3.0 | **from `idle_pray_rosary`**: right hand (rosary in it) touches forehead, chest, left shoulder, right shoulder (~0.4 s each), back to the hands-at-chest pose. | Port 2 at red |
Notes: Starboard 5 plays the same `once_wake_jolt` from his head-back pose; the game's 0.3 s crossfade covers the
start. Say in your notes if that start looks wrong in the lab and Claude decides. Claude updates `CAST` in `crew.js`
for `idle_sleep_back` and `idle_pray_rosary` when merging (not you).
Print `check_pose_ends()` for `once_wake_jolt` end and frame 0 of `idle_awake_after` against the seated neutral.

## Allowed files
- `tools/blender/anim_pack3_sleep_pray.py` (new)
- `assets/men/anims/pack3_sleep_pray.glb`
- `assets/men/anims/pack3_sleep_pray.clips.json`
- `assets/men/anims/clips.json` (all asset files written by the script, never by hand)
- `review/NEON-051/*`

Need a change in the shared helper (w7_clips.py)? Don't make it: describe it in your notes.

## Budget (phone)
`pack3_sleep_pray.glb` ≤ **450 KB**.

## Checks (all PASS before you push)
1. `blender --background --python tools/blender/anim_pack3_sleep_pray.py` (prints the `ends_vs_seated_neutral` lines).
2. `blender --background --python tools/blender/anim_check.py -- --pack assets/men/anims/pack3_sleep_pray.glb --job NEON-051 --out-dir review/NEON-051`
   (kit overlap matters most here: forearms on the reserve, head bowed into the Mae West, hands together).
3. `node tools/clip_probe.mjs . idle_sleep,once_wake_jolt,idle_awake_after review/NEON-051/probe-wake` and
   `node tools/clip_probe.mjs . idle_pray_rosary,once_cross_self,idle_pray_rosary review/NEON-051/probe-cross`, plus
   `idle_sleep_back,idle_pray` alone: floor + switch PASS.
4. `node tools/check.mjs NEON-051` → PASS.

## Look at it
Clip lab, 844×390: `/?animlab`, save `review/NEON-051/<clip>.jpg` for each clip (jolt: the snap-up frame).
Plus `/?story&t=128&crew` → `wake.jpg` ~10 s in (after the first big burst, sleepers upright) and
`/?story&t=196&crew` → `red.jpg` (Port 2 mid-cross).

## Done when
All checks PASS, the two sleepers read as asleep from across the cabin, the jolt is sharp (not floaty), nothing
passes through the reserve or the Mae West, `SELF-CHECK.md` saved, branch pushed, ≤ 5 lines of notes.
**Two pushes allowed:** if time runs short, push `idle_sleep` + `once_wake_jolt` + `idle_awake_after` first.

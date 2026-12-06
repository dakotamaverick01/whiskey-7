# NEON-050 — Clip pack 2: seated idles (+ the pack 1 leftovers)

**Model:** Gemini 4 Neon · **Runs on:** The owner's Mac (needs Blender + node) · **Branch:** `neon/050-seated-idles`
(new, from `main`) · Follow `AGENTS.md`. Runs **in parallel** with NEON-051 and NEON-052 (no shared files).

## Goal
Five men's waiting loops that read at 2–3 m in the dim cabin, each on its own rhythm, plus three small fixes to the
pack 1 clips. The game picks them up from `clips.json` with no code change (the names are already in `CAST`).

## Read first (don't change)
`tools/blender/README.md` "Rig and clips" (**new: shared helper `w7_clips.py`, seated neutral, per-pack clip list**),
`tools/blender/w7_clips.py`, `tools/blender/anim_pack1.py` (how a pack is built), `reference/motion-notes.md`
§10 window, §9 bite & chew, §12 helmet, §11 buckle and "Rules of thumb", `PLAN.md` "Cast", `src/scene/crew-props.js`
(chocolate sits in `hand_r`).

## Your task
1. **`tools/blender/anim_pack2_seated.py`** → `assets/men/anims/pack2_seated.glb` + `pack2_seated.clips.json`, built
   only with `w7_clips.py` (`sample_seated_idle`, `load_rig`, `seated_neutral`, `export_pack`, `write_clip_entries`).
   Every loop: **frame 0 = last frame = seated neutral**, mocap base `Sitting_Idle_Loop` (ping-pong as pack 1 does)
   plus your layers; 30 fps. Clip lengths are prime-ish so men never line up.
   | Clip | Seconds | What it does (motion-notes timings) |
   | --- | --- | --- |
   | `idle_stoic` | 11.0 | Still and heavy. Breathing 10–12/min, one slow weight shift, one slow look along the stick (≤ 20°). Never frozen: head moves ≥ 3 cm over the loop. |
   | `idle_fidget` | 13.0 | Shifts weight, tugs chin strap (§12 tug, 0.8 s), tugs harness at the chest, pats a thigh pocket. 3 small fidgets, 2–3 s of stillness between. |
   | `idle_window` | 12.0 | §10: holds 4–9 s looking across at the far windows (head turned ~25° up-across), 0.6–0.9 s pans 15–20° between two windows, one 3 s drop to his boots. Shallow breathing 14–16/min. |
   | `idle_eat` | 9.0 | §9 bite & chew: 0.8 s raise **right** hand (bar) toward the mouth, 0.9 s bite (head dips 8°, tug back), 0.7 s lower to the reserve, chew 1.2–1.5 Hz as a chin micro-nod (1.5–2°). Hand stops ~4 cm short of the face (no mouth model). |
   | `idle_jumpmaster` | 14.0 | Seated by the door: long looks aft at the door (~60° turn), up at the jump lights, one slow look down the stick toward the front. Calm, alert, upright. |
2. **Pack 1 leftovers** (you own `anim_pack1.py` for this job; regenerate `pack1.glb` + `pack1.clips.json`):
   `idle_nervous` boots **2.3 cm** into the floor at the deepest knee bounce (limit 2.0) · `idle_hooked` left foot
   slides **4.7 cm** (limit 1) and the man is almost frozen (head 0.6 cm: give him the standing sway and a breath he
   visibly has) · `move_hook_up` hand peaks **1.82 m** in the game (target **1.74 ± 0.05**, the cable). Numbers are
   from `tools/clip_probe.mjs`, which is what you re-run to prove the fix.
3. Print `check_pose_ends()` for every new loop against the seated neutral (all PASS).

## Allowed files
- `tools/blender/anim_pack2_seated.py` (new)
- `tools/blender/anim_pack1.py`
- `assets/men/anims/pack2_seated.glb`
- `assets/men/anims/pack2_seated.clips.json`
- `assets/men/anims/pack1.glb`
- `assets/men/anims/pack1.clips.json`
- `assets/men/anims/clips.json` (all asset files written by the scripts, never by hand)
- `review/NEON-050/*`

Need a change in the shared helper (w7_clips.py)? Don't make it: describe it in your notes.

## Budget (phone)
`pack2_seated.glb` ≤ **400 KB**. Rotation keys only on bones that move; pelvis location only (the helper strips the rest).

## Checks (all PASS before you push)
1. `blender --background --python tools/blender/anim_pack2_seated.py` and `... anim_pack1.py` (prints the
   `ends_vs_seated_neutral` lines).
2. `blender --background --python tools/blender/anim_check.py -- --pack assets/men/anims/pack2_seated.glb --job NEON-050 --out-dir review/NEON-050`
   and the same for `pack1.glb` (strips go to `review/NEON-050/`).
3. `node tools/clip_probe.mjs . idle_stoic,idle_fidget,idle_window,idle_eat,idle_jumpmaster review/NEON-050/probe2`
   and `node tools/clip_probe.mjs . idle_nervous,move_stand_up,move_hook_up,idle_hooked review/NEON-050/probe1`:
   floor + switch PASS, hand peak in `move_hook_up` 1.69–1.79 m, every new idle's head travel ≥ 3 cm.
4. `node tools/check.mjs NEON-050` → PASS.

## Look at it
Clip lab, 844×390: `/?animlab` pick each clip, save `review/NEON-050/<clip>.jpg` at its most telling moment.
Plus `/?story&t=60&crew&cam=0.1,-1.6,1.9,-0.12` → `crew.jpg` (Port 4, 6, 7, 3 now move differently).

## Done when
All checks PASS, five loops read as five different men, no snap, nobody frozen, pack 1 leftovers inside limits,
`SELF-CHECK.md` saved, branch pushed, ≤ 5 lines of notes. **Two pushes allowed:** if time runs short, push the
leftovers + `idle_stoic` + `idle_window` first and say so; Claude merges what's ready.

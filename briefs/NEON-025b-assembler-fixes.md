# NEON-025b — Assembler fixes: kit that stays on the body, and a man you can read in the cabin

**Model:** Gemini 4 Neon · **Branch:** `neon/025b-men-fixes` (**already exists**: Claude made it from your 025 work +
latest `main`. Run `git fetch && git checkout neon/025b-men-fixes`, do NOT create a new branch from main.)
Follow `AGENTS.md` ("Blender route") and `tools/blender/README.md`.

## Goal
Same goal as NEON-025: one dressed man, built by `assemble.py`, that the owner can look at and approve. Your 025 round
got the pipeline right (one command, palette materials, Draco, 16.6k triangles, +1 draw, the `?newman` hook) and the
arms look slimmer. It isn't ready for the owner yet, for the reasons below. Fix only these.

## What Claude saw (your own renders in `review/NEON-025/`, and the game)
- **`seated-side.jpg`:** the **main pack floats** about 15–20 cm behind his back, tilted away from it. The long
  **Griswold case floats** in front of his thigh, not touching anything. In the seated pose the rigid parts don't
  follow the body.
- **`rest-front34.jpg` / `rest-back.jpg`:** the **Griswold case sticks out diagonally** away from his left side, from
  the chest down past the elbow. The brief asked for: left side, tucked under the reserve's left edge, running down
  to the left hip, against the body.
- **In the game** (`?story&t=60&cam=0.15,-0.9,1.57,-0.3&newman&look=a`): he reads as a **dark brown lump**. **No
  helmet or face is visible.** His top sits ~10 cm lower than his neighbours' helmets, so he looks sunk into the seat
  or folded over. He's warmer and redder than the men beside him, and his helmet has no rim light while theirs does.

Likely cause of the floating (check it, don't assume): each rigid part follows one bone (`chute_main` → `spine_03`,
`gear_griswold` / `gear_musette` / `chute_reserve` → `spine_01`), but in `seated_a` the body around them bends
with other bones, or the part is far from its bone. Pick for each rigid part the bone that actually carries the body
surface under it, so the part stays on the body when the pose moves.

## Your task
1. **Gap check** in `assemble.py`, next to the overlap check: for every rigid part, in rest **and** `seated_a` (with
   SLIM), print the gap between the part's back face and the body/suit under it (e.g. nearest-surface distance
   sampled over the part's inner face). **Target: ≤ 2 cm everywhere a part rests on the body.** Print one line per part.
2. **Fix the floating** so the gap check passes in both poses: re-pick bones (and, if needed, the parent offsets) so
   the main pack sits flat on his back and the Griswold, musette and reserve stay on the body when seated.
3. **Griswold placement** (`gear.py` numbers only): left side, top tucked under the reserve's left edge, running
   down along the left side to the hip, against the body. Not across the chest, not angled out.
4. **Main pack:** print its measured thickness; it must be ≤ 14 cm (025 brief). Fix in `chutes.py` if it isn't.
5. **In the game** (`trooper-glb.js`, and the `?newman` lines in `stick.js` only):
   - His **helmet top level with his neighbours' helmets** (±5 cm) and his head bowed no further than theirs, so
     the helmet and a bit of face show from the aisle. Fix seat height/offset or choose the pose angle; say which.
   - Same light as his neighbours: the **helmet rim light** must show like theirs (the men's rim/look-tint settings
     from `stick.js`), and his overall tone must not be redder or warmer than theirs in the same shot.
6. Re-run the one command, re-export `trooper_mock.glb` (≤ 18k triangles, ≤ 2 MB).

If `NEON-022b` (helmet) has been merged into `main` by the time you finish, pull nothing yourself; Claude will
re-run the assembler with the new helmet at merge time. Don't change `helmet.py`.

## Allowed files
- `tools/blender/assemble.py`
- `tools/blender/gear.py`
- `tools/blender/chutes.py`
- `assets/men/parts/gear.glb`
- `assets/men/parts/chutes.glb`
- `assets/men/parts/harness.glb`
- `assets/men/trooper_mock.glb`
- `src/scene/trooper-glb.js`
- `src/scene/stick.js` (the `?newman` lines only)
- `review/NEON-025b/*`

## Budget (phone)
Same as 025: +1 draw call (shadow pass may add one), ≤ 18k triangles for the man. Each `.js` under 15 KB.

## Look at it
Blender renders to `review/NEON-025b/` (1024×768): rest front ¾, rest side, rest back, **seated side, seated front ¾**.
Game shots at 844×390 to `review/NEON-025b/`:
1. `aisle-newman.jpg`: `?story&t=60&cam=0.15,-0.9,1.57,-0.3&newman&look=a`
2. `aisle-old.jpg`: same without `&newman`
3. `t2-newman.jpg`: `?story&t=60&cam=0.1,-1.6,1.9,-0.12&newman`
4. `close.jpg`: `?story&t=60&cam=0.35,-1.2,1.7,-0.2&newman`

## Done when
- Gap check ≤ 2 cm for every rigid part in both poses; overlap check none (straps touching the suit allowed).
- In `seated-side.jpg` nothing floats; in `aisle-newman.jpg` you can see his helmet (with a rim of light) and he
  sits at the same height as the men beside him.
- `node tools/check.mjs NEON-025b` prints PASS, branch pushed, ≤ 5 lines of notes: gap and overlap results, pack
  thickness, triangles, which bones you changed. **Stop there.** All 18 men are a later brief (NEON-032).

# NEON-025 — Men, part 5: the assembler, and ONE dressed man in the cabin (mock-up for the owner)

**Model:** Gemini 4 Neon · **Branch:** `neon/025-men-assembler` · Follow `AGENTS.md` ("Blender route") and
**`tools/blender/README.md`** (the men pipeline contract).
**Start only when NEON-022 (helmet) is merged on `main`.** 021, 023 and 024 already are.

## Goal
One fully dressed 1944 paratrooper, built by one script from the four part jobs, sitting on a real seat in the
real cabin light, next to the old men. The owner looks at him and says yes or no **before** we build all 18. Single-item
brief on purpose: it is the mock-up gate (PLAN.md, Tier 4, stage 4b).

## Why
The parts were built separately around the same body. Claude's review (5 Dec) put 023 and 024 on the body together
(`reference/men/parts-023-024-together.jpg`) and found they collide: the **musette bag sits exactly where the reserve
is** (it hides it completely), the **Griswold case runs across the face of the reserve**, and the main pack is a thick
pillow (side view ~20 cm). Each part passed alone; together they don't. That is this job's first fix.

## Your task
1. **Kit layout fixes, at the source** (so every later man gets them). Change only placement/shape numbers:
   - `gear.py`: musette hangs **below** the reserve (its top just under the reserve's bottom, over the belt/groin),
     Griswold case on the **left side**, tucked under the reserve's left edge, running down to the left hip, not across
     the chest. Gas mask (left thigh), canteen, shovel, knife stay.
   - `chutes.py`: main pack flatter and squarer (≤ 14 cm thick, firm corners, like the photos in
     `reference/kit-photos/`); harness side straps within 1–3 cm of the suit (they float in the side view now).
2. **`tools/blender/assemble.py`** (new): body (021) + helmet (022) + chutes + harness + gear → one man.
   - `SKIN` parts get the body's skin weights (Data Transfer, nearest face); rigid parts are parented to their
     `w7_bone`. Then any pose from `w7_poses.py` moves everything together.
   - **Overlap check** printed at the end: for every pair of rigid parts and body/rigid part, in rest pose **and**
     the seated pose, report intersecting pairs (BVH overlap). Target: none, except straps touching the suit.
   - **Slim him (the owner's decision, 5 Dec).** The free Quaternius pack only has the *Superhero* male, so everything is
     built on it and he's far too muscular for a 1944 trooper. Slim the **whole assembled man** with pose-bone scale
     (applied with the pose, so skinned kit follows and rigid kit rides along): upper arms and forearms ~0.85 thick,
     clavicles/shoulders ~0.88 wide, `spine_03` (chest) ~0.9 wide, neck ~0.9. Thickness only, never bone length
     (height stays ~1.78 m). One table `SLIM = {bone: (x, y, z)}` at the top of `assemble.py`. Check the reserve and
     harness still sit on the chest after slimming (the overlap check covers it).
   - Output for this job: `assets/men/trooper_mock.glb`: `body_streak` face, pose `seated_a`, the pose **applied**
     (a static mesh, no armature), Draco, ≤ 18k triangles, material names from the palette.
   - Renders to `review/NEON-025/`: rest front ¾ + side + back, seated side, 1024×768.
3. **In the game, one man only**, behind `?newman`: load `trooper_mock.glb` with the loader in
   `src/scene/trooper-glb.js` and put him in the **second seat on the starboard bench from the front** (the man
   trailer shot t2 looks at), replacing that one old man. Same cabin light, the men's material settings from
   `stick.js` (rim light, look tint) so he isn't brighter or flatter than the others. Without `?newman` nothing changes.

## Allowed files
- `tools/blender/assemble.py` (new); `tools/blender/gear.py`, `tools/blender/chutes.py` (placement/shape numbers only)
- `assets/men/parts/gear.glb`, `assets/men/parts/chutes.glb`, `assets/men/parts/harness.glb` (re-exported)
- `assets/men/trooper_mock.glb` (new, ≤ 2 MB)
- `src/scene/trooper-glb.js`, `src/scene/stick.js` (the `?newman` hook only, a few lines)
- `review/NEON-025/*`

## Read first (don't change)
- `tools/blender/README.md`, `w7_poses.py`, `body.py`, `helmet.py`, `proof_man.py`.
- `reference/men/parts-023-024-together.jpg` (the collisions), `reference/kit-dossier.md`, `reference/kit-photos/`.

## Budget (phone)
+1 draw call (shadow pass may add one), +18k triangles. Each `.js` file under 15 KB.

## Look at it
`node tools/serve.mjs`, browser 844×390. Save to `review/NEON-025/`:
1. `t2-newman.jpg`: `http://localhost:8000/?story&t=60&cam=0.1,-1.6,1.9,-0.12&newman` (him among the old men)
2. `t2-old.jpg`: same without `&newman` (before)
3. `close.jpg`: `?story&t=60&cam=0.35,-1.2,1.7,-0.2&newman` (close, lit)
Plus the Blender renders from step 2.

## Done when
- One command (`blender --background --python tools/blender/assemble.py`) rebuilds the man and the renders.
- Overlap check prints none (or lists what's left and why). In `t2-newman.jpg` he reads as a 1944 paratrooper with
  chute, reserve, helmet and kit, lit like his neighbours, nothing floating or cut into the seat.
- `node tools/check.mjs NEON-025` prints PASS, branch pushed, ≤ 5 lines of notes: triangles, overlaps left,
  anything in the contract that didn't fit. **Stop there.** All 18 men, variants, fidgets and far versions are
  NEON-025b, written after the owner approves the mock-up.

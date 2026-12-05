# NEON-022b — Helmet fixes: net, first-aid packet, chin cup, 505th net colour

**Branch:** `neon/022b-helmet-fixes` (new, from `main`; 022 is merged) · Follow `AGENTS.md` and `tools/blender/README.md`.
**Model:** Gemini 4 Neon. Runs **alongside NEON-025**: you only change the helmet; 025 picks up the new
`helmet.glb` when its assembler re-runs.

## Goal
NEON-022 got the M1 shell right (good dome, rim, brim at the eyebrows, nothing cuts into the face). Three things
still read wrong, and two of them are on the **top** of the helmet, the part the viewer sees most in our cabin.
Before pictures: `reference/men/helmet-022-front34.jpg`, `reference/men/helmet-022-top.jpg`.

## Your task (edit `tools/blender/helmet.py`, re-export)
1. **Net reads as a cage, not a net.** The cords are thick flat bars in a regular grid, they stand off the shell at
   the rim, and the crown has a spoked "wheel" pattern (clear in the top view). Make it a **loose cord net**: thinner
   cords (about ⅓ of today's width), slightly irregular cells, hugging the shell (≤ 8 mm off, sagging a little
   between contact points), **no radial star at the crown**, the edge tucked under the rim, not floating outside it.
   The fine weave comes later as a texture (NEON-026), so spend the triangles on the shape and the irregularity.
2. **First-aid packet: too big, too white, too high.** Today it's a bright white brick on the crown; with our bloom
   it would glow on every head. Make it the **Carlisle first-aid packet**, roughly 12 × 9 × 4 cm canvas pouch with webbing ties, **khaki/tan**
   (`w7_webbing`, not `w7_white`), tied flat to the net on the **front-left or left side**, below the crown, under one
   or two net cords. Check `reference/kit-dossier.md` and `reference/kit-photos/` for the position and colour, and
   follow them if they disagree with this brief.
3. **Chin cup hangs like a flap.** It sits below and in front of the chin. Shape it as a small **curved leather cup
   around the point of the chin**, its straps meeting the A-yoke, touching the skin without cutting into it in both
   the rest pose and the seated head-bowed check.
4. **Net colour and scrim (from SCOUT-001's dossier, `reference/kit-dossier.md` rows 10–11):** the 82nd/505th mostly
   wore a **bare ¼" net in dark OD #7 twine**; burlap scrim was mainly the 101st. So: net cords **dark olive drab**
   (darker than the shell, not the light tan they are now), and **remove the scrim** strips.

**Packet as its own object `helmet_packet`** (`w7_bone = Head`), so the assembler can give it to only some men
(the dossier: common, but some 82nd units forbade it). Otherwise the same objects, names, `w7_bone = Head` and palette as 022. **≤ 1.8k triangles in total** (022 used 1,724).

## Allowed files
- `tools/blender/helmet.py`
- `assets/men/parts/helmet.glb`
- `review/NEON-022b/*`

## Look at it
`review/NEON-022b/`: the same 7 views as NEON-022 (helmet front, side, top, back; on the head front ¾ and side;
seated head-bowed check).

## Done when
- From the top it reads as a netted helmet (dark lumpy cords over a dome), no wheel, no white block, no scrim.
- The packet is small and tan on the side; the chin cup cups the chin; nothing cuts into the face.
- The script rebuilds `helmet.glb` in one command; `node tools/check.mjs NEON-022b` prints PASS; branch pushed;
  ≤ 5 lines of notes with the triangle count.

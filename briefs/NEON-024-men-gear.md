# NEON-024 — Men, part 4: the carried gear (rifle case, musette, gas mask bag, belt kit, knife)

**Branch:** `neon/024-men-gear` · Follow `AGENTS.md` (incl. "Blender route") and **`tools/blender/README.md`**
(the men pipeline contract). Runs at the same time as NEON-019, 021, 022, 023: stay inside your allowed files.

## Goal
The clutter that made a D-Day paratrooper look overloaded (men carried 30–45 kg): a rifle in its padded case,
bags strapped to chest and legs, a belt hung with gear, a knife on the boot. These break up the silhouette so the
18 men stop looking like copies, and they're what catches light at knee and hip height in the cabin.

## Why
Tier 4 (PLAN.md): real-model men. This job builds the gear as parts; the assembler fits and varies it later
(not every man carries every item, and the game will mix them).

## Your task (a pack of 3)
Script `tools/blender/gear.py`, everything fitted on the rest-pose base body, allowing 2–4 cm for the M1942 jump
suit (NEON-021) and the harness straps (NEON-023), both being built at the same time.
1. **Rifle in Griswold case.** The padded canvas **Griswold container** with the broken-down **M1 Garand** inside
   (a long, flat, slightly lumpy case about 95 × 25 × 8 cm), worn slung diagonally across the front, under the
   reserve. Object `gear_griswold`, `w7_bone` = `spine_01`. Also a **folding-stock M1A1 carbine** in its canvas
   scabbard, worn on the left side (some men carried this instead). Object `gear_carbine`, `w7_bone` = `spine_01`.
2. **Bags.** The **M1936 musette bag** (about 28 × 25 × 10 cm, flap and buckles) worn low on the chest or hung
   below the reserve; the **gas mask bag** strapped to the **left thigh** (rubberised canvas, about 30 × 20 × 10 cm,
   with leg straps). Objects `gear_musette` (`spine_01`), `gear_gasmask` (`thigh_l`).
3. **Belt and knife.** The **M1936 pistol belt** at the waist (`SKIN`) with a **canteen** in its cover at the right
   hip, a **first-aid pouch**, two ammunition pouches, the **M1910 entrenching tool** (folded shovel in its cover)
   at the back left; the **M3 trench knife** in its scabbard strapped to the **right lower leg** above the boot.
   Objects `gear_belt` (`SKIN`), `gear_canteen` (`pelvis`), `gear_shovel` (`pelvis`), `gear_knife` (`calf_r`).

All in `assets/men/parts/gear.glb`, separate objects so the game can mix them per man. Materials from the
palette (`w7_canvas`, `w7_webbing`, `w7_metal`, `w7_wood`, `w7_leather`, `w7_white`). Budget ≤ 2.5k triangles for
**all** items together: these are seen small and in the dark, so spend on outline, not detail.

## Allowed files
- `tools/blender/gear.py` (new)
- `assets/men/parts/gear.glb` (new, ≤ 500 KB)
- `review/NEON-024/*`

## Read first (don't change)
- `tools/blender/README.md` (contract), `tools/blender/proof_man.py` (seated angles).
- `reference/interior-and-kit.md`, `reference/photos/`, SCOUT-001's `reference/kit-dossier.md` and
  `reference/kit-photos/` when they're on main (if the dossier says the 505th carried something differently,
  follow the dossier and say so).

## Look at it
`review/NEON-024/`: every item alone on a grey background (one sheet, labelled); all items on the rest-pose body,
front ¾, side, back (1024×768); the seated check from the contract (gas mask bag and knife must not cut into
the seat or the other leg).

## Done when
- Each item is recognisable on its own and reads in the right place on the body; nothing floats or cuts through
  the body; seated, the leg items clear the seat.
- Notes (≤ 5 lines): triangles per item; anything the dossier changed.
- `node tools/check.mjs NEON-024` prints PASS, branch pushed.

# NEON-023 — Men, part 3: T-5 main parachute, reserve and harness

**Branch:** `neon/023-men-chutes` · Follow `AGENTS.md` (incl. "Blender route") and **`tools/blender/README.md`**
(the men pipeline contract). Runs at the same time as NEON-019, 021, 022, 024: stay inside your allowed files.

## Goal
What makes a 1944 paratrooper's silhouette bulky and unmistakable: the **T-5 main parachute pack** on his back, the
**reserve** on his belly, and the **harness** webbing that holds it all together. In the cabin, the packs set how
men sit (forward, on the edge of the seat) and the harness is what catches rim light across their chests.

## Why
Tier 4 (PLAN.md): real-model men. This job builds the chutes and harness as parts; the assembler fits them later.

## Your task (a pack of 3)
Script `tools/blender/chutes.py`, everything fitted on the rest-pose base body, sized for a man wearing the
M1942 jump suit (2–4 cm bulk over the body; NEON-021 is building the suit at the same time, so allow for it).
1. **T-5 main pack.** A canvas pack on the back, about 40 cm wide, 55 cm tall, 15–18 cm deep, rounded edges and
   bulging sides, flaps and closing ties, the **static line** stowed in loops across the pack with the **snap hook**
   at its end. Object `chute_main`, `w7_bone` = `spine_03`.
2. **Reserve.** The chest/belly reserve, about 40 × 28 × 15 cm, clipped to D-rings on the harness at the belly,
   with its **metal ripcord handle** on the right side. Object `chute_reserve`, `w7_bone` = `spine_01`.
   Export both packs in `assets/men/parts/chutes.glb`.
3. **Harness.** T-5 harness webbing (flat straps about 4.5 cm wide, 3–4 mm thick): main lift webs up over both
   shoulders, the **chest strap**, the horizontal belly band, **leg straps** looping round both thighs, with
   buckles, snap fasteners and D-rings in `w7_metal`. Keep straps 1–2 cm off the suit so they bend with the body.
   Object `harness`, `w7_bone` = `SKIN`, in `assets/men/parts/harness.glb`.

Materials from the palette (`w7_canvas`, `w7_webbing`, `w7_metal`). Budget ≤ 3.5k triangles for all three.
Straps are long and thin: use few segments along their length, more only at bends.

## Allowed files
- `tools/blender/chutes.py` (new)
- `assets/men/parts/chutes.glb`, `assets/men/parts/harness.glb` (new, ≤ 500 KB each)
- `review/NEON-023/*`

## Read first (don't change)
- `tools/blender/README.md` (contract), `tools/blender/proof_man.py` (seated angles).
- `reference/interior-and-kit.md` (kit and how far each item sticks out), `reference/photos/`, SCOUT-001's
  `reference/kit-dossier.md` and `reference/kit-photos/` when they're on main.

## Look at it
`review/NEON-023/`: on the rest-pose body, front ¾, side and back (1024×768); the seated check from the contract
(rigid packs moved with their bones; straps can be left in rest pose for this check: note where they'd collide).

## Done when
- Front and side read as a WWII paratrooper's rig at a glance: deep main pack, reserve on the belly, harness
  crossing the chest and looping the thighs. Packs don't cut through the body; seated, the reserve clears the
  thighs and the main pack sits off the seat back.
- Notes (≤ 5 lines): triangles; where the harness will need care when the body bends.
- `node tools/check.mjs NEON-023` prints PASS, branch pushed.

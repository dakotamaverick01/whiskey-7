# NEON-022 — Men, part 2: the M1C paratrooper helmet

**Branch:** `neon/022-men-helmet` · Follow `AGENTS.md` (incl. "Blender route") and **`tools/blender/README.md`**
(the men pipeline contract). Runs at the same time as NEON-019, 021, 023, 024: stay inside your allowed files.

## Goal
The single most recognisable shape on a D-Day paratrooper, and the part the viewer sees most (in our cabin you
mostly see helmet tops and brims catching a rim of light). A correct **M1C helmet** worn the way the 505th wore it
on the night of 5–6 June 1944. The owner's current note: our code-built helmets "read a bit mushroom-like."

## Why
Tier 4 (PLAN.md): real-model men. This job builds the helmet as a separate part; the assembler fits it later.

## Your task (a pack of 3)
1. **Shell and liner.** Script `tools/blender/helmet.py`. The M1 steel shell profile: a deep rounded dome, a short
   brim at the front, the sides flaring slightly, a lower skirt at the back; the rolled steel rim; the liner edge
   just visible under the rim. Get the silhouette right from the front, side and **top** (the top view matters
   most in our cabin). Real size: about 28 cm long, 23 cm wide, 18 cm tall outside.
2. **Paratrooper straps (what makes it an M1C).** The liner's **A-yoke** straps down each side with the **leather
   chin cup** under the chin, and the shell's own chin straps (often buckled up behind the brim or hanging loose).
3. **Net, scrim and first-aid packet.** A helmet **net** draped over the shell (geometry: a lumpy shell 5–8 mm off
   the helmet with holes or a few cut-outs, not a smooth cap), a few short strips of burlap scrim tucked into it,
   and the **first-aid packet** tied to the net at the front or side (very common on D-Day). Optional, if it fits:
   a narrow band of elastic around the net.

Fit it on the **rest-pose base body's head** (brim about at eyebrow height, sitting level). Export
`assets/men/parts/helmet.glb`: objects `helmet_shell`, `helmet_straps`, `helmet_net`, each `w7_bone` = `Head`.
Materials from the palette (`w7_helmet`, `w7_leather`, `w7_webbing`, `w7_net`, `w7_white`). Budget ≤ 1.8k
triangles for everything; spend them on the silhouette (rim and dome) first.

## Allowed files
- `tools/blender/helmet.py` (new)
- `assets/men/parts/helmet.glb` (new, ≤ 300 KB)
- `review/NEON-022/*`

## Read first (don't change)
- `tools/blender/README.md` (contract; where the base body is), `tools/blender/proof_man.py`.
- `reference/interior-and-kit.md` (helmet), `reference/photos/`, SCOUT-001's `reference/kit-dossier.md` and
  `reference/kit-photos/` when they're on main.

## Look at it
`review/NEON-022/`: helmet alone (front, side, top, back; 1024×768), helmet on the head of the rest-pose body
(front ¾ and side), and the seated check from the contract with the head bowed (`seated` angles from
`proof_man.py`).

## Done when
- From the top and side it's unmistakably an M1 helmet (not a bowl or a mushroom); chin cup and A-yoke read; the net
  reads as net, not a smooth cover; nothing cuts into the face or ears.
- Notes (≤ 5 lines): triangles, what you'd improve with more triangles.
- `node tools/check.mjs NEON-022` prints PASS, branch pushed.

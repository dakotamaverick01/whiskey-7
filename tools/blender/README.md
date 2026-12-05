# The men pipeline (tier 4): how the Blender scripts fit together

Several Neon jobs build parts of the same paratrooper **at the same time**. This file is the contract that
lets their parts fit. Read it fully before any `tools/blender/` job. If something here is impossible, say so
in your notes; don't invent your own convention.

## The route
```
base body (CC0) ──▶ body.py  ─▶ assets/men/parts/body_*.glb  + w7_poses.py (pose library)
                    helmet.py ─▶ assets/men/parts/helmet.glb
                    chutes.py ─▶ assets/men/parts/chutes.glb, harness.glb
                    gear.py   ─▶ assets/men/parts/gear.glb
                                       │
                    assemble.py (later job) ─▶ assets/men/trooper_*.glb  ─▶ the game
```
Every script runs with one command and no clicks:
`blender --background --python tools/blender/<script>.py -- [--src <base model file>] [--out <folder>]`
Claude re-runs the scripts in its own Blender to check them, so **no hidden state**: no saved `.blend`
files, no hand edits, no absolute paths baked in (pass paths as arguments, default to the repo layout).

## The base body
- **Quaternius "Universal Base Characters"**, Standard (free) pack, **`Superhero_Male_FullBody`**: the free pack has
  no regular male (Claude checked the download, 5 Dec). He's too muscular for 1944, so the **assembler slims the whole
  dressed man** with pose-bone scale (`SLIM` table in `assemble.py`, NEON-025). Parts are modelled on him unslimmed.
  CC0. https://quaternius.com/packs/universalbasecharacters.html
- The source file is in the repo at `tools/blender/sources/quaternius/` (merged with NEON-021).
- Skeleton: Unreal-style bone names, e.g. `pelvis`, `spine_01`, `spine_02`, `spine_03`, `neck_01`, `Head`,
  `clavicle_l`, `upperarm_l`, `lowerarm_l`, `hand_l`, `thigh_l`, `calf_l`, `foot_l` (and `_r`).
  `tools/blender/proof_man.py` shows how to pose them.

## Space and scale
- Metres. Blender Z up; export glTF with +Y up (the exporter default).
- **Every part is modelled around the base body in its rest pose, as imported**, at the world origin,
  keeping the base model's facing. Don't move, rotate or rescale parts to "centre" them: a part's
  position is its position on the body.
- A man is about 1.78 m tall in the game (match the base model; the game scales if needed).

## How a part is delivered
- One `.glb` per file listed in your brief, in `assets/men/parts/`, meshes only (no armature, no camera,
  no lights), Draco-compressed, modifiers applied.
- Each mesh object gets a custom property **`w7_bone`** (exported as glTF extras: set
  `export_extras=True`):
  - a bone name (e.g. `Head`) for **rigid** parts that move with one bone (helmet, reserve, canteen);
  - `SKIN` for parts that **bend with the body** (suit, harness straps, belts). The assembler copies the
    body's skin weights onto them, so keep them close to the body surface (1–3 cm off it).
- Material names come from this palette, exactly (the assembler and later textures key on them). Flat
  colours for now; no image textures until tier 4c.

| Material | Colour | Roughness | For |
|---|---|---|---|
| `w7_suit` | `#7d7457` | 0.9 | M1942 jump suit (khaki-olive cotton twill) |
| `w7_webbing` | `#6b6646` | 0.9 | harness, straps, belts |
| `w7_canvas` | `#4f5236` | 0.92 | main and reserve covers, bags, Griswold case |
| `w7_helmet` | `#3c3f2e` | 0.95 | helmet shell (sandy matte paint) |
| `w7_net` | `#4a4a33` | 0.95 | helmet net, scrim |
| `w7_leather` | `#4a2f1d` | 0.7 | boots, chin cup, gloves |
| `w7_skin` | `#b98a6e` | 0.6 | face, neck, hands (varied by the game) |
| `w7_metal` | `#2e302c` | 0.45 | buckles, snap hooks, D-rings, rifle metal (metalness 0.8) |
| `w7_wood` | `#5a3a22` | 0.6 | rifle stock |
| `w7_white` | `#b9b4a0` | 0.9 | first-aid packet, reserve handle tags |

## Triangle budget (full detail, per man)
Body + suit + boots ≤ 10k · helmet + net ≤ 1.8k · main + reserve + harness ≤ 3.5k · carried gear ≤ 2.5k.
**Whole man ≤ 18k as modelled.** In the game (fps rule, 5 Dec): the ~6 men nearest the camera use a ≤ 12k version,
the rest a ≈ 4k far version; the assembler makes both automatically (decimate). Model with subdivision and
bevels for smooth curves, then reduce (Decimate) to the budget: **no visible faceting at 1 m**, no paper-thin
shells (give cloth and canvas thickness with Solidify), no floating gaps.

## Checking your part
Every script also renders previews into `review/<JOB>/`: the part on the **rest-pose** body, front
three-quarter and side, grey background, 1024×768 JPG (Eevee or Cycles). Kit jobs also render a **seated**
check: pose the body with the seated angles from `proof_man.py` (copy the numbers; don't edit that file),
move rigid parts with their bone, and look for parts cutting into thighs, seat or wall.
Print the triangle count per object at the end of the script.

## References
`reference/interior-and-kit.md` (kit head to toe, how far each item sticks out), `reference/photos/`
(The owner's wartime photos), and from SCOUT-001 `reference/kit-dossier.md` + `reference/kit-photos/`. If those
two aren't in your checkout yet, read them from main without changing your branch:
`git fetch origin main`, then `git show origin/main:reference/kit-dossier.md`, and for a photo
`git show origin/main:reference/kit-photos/<file> > /tmp/<file>`.

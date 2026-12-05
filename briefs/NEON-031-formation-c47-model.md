# NEON-031 — Formation C-47: a real model, built in Blender (model + previews only)

**Branch:** `neon/031-c47-model` · Follow `AGENTS.md` (how a job runs, never-list, hard rules, Blender route).
**Model:** Gemini 4 Neon.

## Goal
A Blender-built C-47 for the other planes in the formation, starting from the CC-BY model Scout found
(SCOUT-002, `reference/c47-models.md`). This job makes the **model files and preview pictures only**. It does
**not** change any game code: The owner looks at the previews first (mock-up gate), and the model is wired into the
game in a later job (NEON-028 is editing `outside-formation.js` now).

## Why
The owner (r11): the formation planes "need a lot of refinement". Today they are code-built (`src/scene/outside-formation.js`,
~4.4k tris each). The Sketchfab model has a better overall shape, but it is a "toy" low-poly style: its engines are
open jet-style tubes with no cowling or propeller (it reads as a jet), and the nose has puffy cheeks.

## Source (the owner downloads it; you don't need a login)
"Airplane DC3 /Самолет DC3" by **panderlaike_design**, https://sketchfab.com/3d-models/airplane-dc3-dc3-94b969fe98344664828d0d1eafcf38e3,
**CC BY 4.0**. The owner puts the download (zip or .glb) in `tools/blender/sources/dc3-panderlaike/`. Unzip it there if
it's a zip; keep any licence/readme file. If the folder is empty when you start, stop and say so in your notes.

## Your task
1. **Script `tools/blender/c47.py`**, one command, no clicks (AGENTS.md Blender route):
   `blender --background --python tools/blender/c47.py -- [--src <file>] [--out assets/c47]`.
   Imports the source, applies transforms, then:
   - **Engines:** remove the jet tubes. Build round radial-engine cowlings (short, fat, closed front ring with a
     dark recessed engine face), a spinner, and a **dark thin propeller disc** (separate material `prop`, so the
     game can fade or spin it). Both wings must have one. Positions from the source nacelles.
   - **Nose:** reduce the puffy cheeks so the nose is the C-47's smooth, slightly drooped round nose. Check against
     the photos in `reference/photos/` and SCOUT-001's dossier; don't invent details.
   - Keep the invasion stripes (wings and rear fuselage). Paint olive drab top / neutral grey underside, matte.
   - **Space:** metres, **nose toward −Z in the game** (glTF +Y up), wingspan **29.0 m**, origin at the
     fuselage centre (same as the current code-built hull, so the existing formation lights still line up).
2. **Two files**, Draco-compressed, meshes only (no armature, camera or lights), modifiers applied:
   `assets/c47/c47_near.glb` (**≤ 6k tris**) and `assets/c47/c47_far.glb` (**≤ 1.5k tris**, same outline).
   Materials only: `hull`, `glass`, `prop`. Each file ≤ 2 MB.
3. **Previews into `review/NEON-031/`** (JPG ≤ 300 KB each), rendered by the script:
   - `c47-3views.jpg`: front, side, top and a ¾ view, plain grey background.
   - `c47-night.jpg`: ¾ view from slightly above at ~60 m, dark-blue night sky, dim cold moonlight from one
     side, so we see the silhouette as the windows will.
   - `current-formation.jpg`: a screenshot of today's game for comparison:
     `http://localhost:8000/?story&t=95` looking out a starboard window (or the nearest view that shows another
     plane; say which you used).
4. **Notes:** add the source to `assets/CREDITS.md` (file, URL, author, licence "CC BY 4.0", what you changed).
   In your final notes, list the model-space positions (x, y, z) of: both wingtips, the tail-fin tip, and both
   engine exhaust exits. The wiring job needs them.

## Allowed files
- `tools/blender/c47.py`
- `tools/blender/sources/dc3-panderlaike/*`
- `assets/c47/*`
- `assets/CREDITS.md`
- `review/NEON-031/*`

## Read first (don't change)
- `src/scene/outside-formation.js`: current hull (around line 72: size, facing, origin) and the light positions.
- `reference/c47-models.md`, `reference/photos/`, `tools/blender/chutes.py` (an example of a clean headless script).

## Budget (phone)
No runtime change in this job. Targets for the later wiring: 9 planes instanced near ≤ 6k tris each (+15k over
today), far version beyond ~150 m. Cost ticket for the wiring job: ≤ 0.3 ms.

## Done when
- The previews show a C-47 a stranger would recognise: round radial cowlings with a prop disc on **both** wings,
  smooth nose, tall fin, low wing, stripes. **It must look better than `current-formation.jpg` in silhouette**;
  if it doesn't, say so plainly in your notes.
- The script rebuilds both GLBs from the source in one command.
- `node tools/check.mjs NEON-031` prints PASS, branch pushed, ≤ 5 lines of notes (+ the positions list).

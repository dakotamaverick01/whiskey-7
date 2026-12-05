# NEON-020 — Proof: Blender from a script, one real-model man in the cabin

**Branch:** `neon/020-blender-proof` · Follow `AGENTS.md` (how a job runs, never-list, hard rules, and the new
"Blender route" section). Runs **at the same time as NEON-015 to 018**: stay inside your allowed files.

## Goal
Prove the route for tier 4 (real-model men) works end to end, **small**: a Python script run by Blender with no
window takes a free CC0 human model, poses it **seated** like our men, gives it plain olive-drab colours,
exports one compressed `.glb`, and the scene shows that one man in a seat next to our code-built men when the
address has `?glbman`. Plus a preview render from Blender. This is a single-item brief on purpose: it's a
plumbing test the owner and Claude need answered before planning tier 4. It is **not** about the kit or looks yet.

## Why
The code-built men have hit their ceiling (the owner: big gains, "a momentous amount" still to go). Tier 4 replaces
them with a real 3D model. Lead source from GROK-006: **Quaternius "Universal Base Characters"** (CC0, about 13k
triangles, rigged with a humanoid skeleton, glTF):
https://quaternius.com/packs/universalbasecharacters.html. If that download doesn't work, use a MakeHuman/MPFB
CC0 export, and say so.

## Your task
1. **Find Blender** on this computer (`blender --version`, or the app's own path, e.g.
   `/Applications/Blender.app/Contents/MacOS/Blender` on a Mac). Write the path you used in your notes.
2. **Script** `tools/blender/proof_man.py`, run as
   `blender --background --python tools/blender/proof_man.py -- <base model path> assets/men/proof-man.glb`:
   - imports the regular male base model (don't commit the downloaded pack; keep it outside the repo,
     e.g. `~/w7-sources/`, and note its path);
   - poses the skeleton **seated**: thighs level, knees bent about 90°, back upright and slightly forward,
     head a little bowed, hands resting on the thighs (`reference/photos/` shows the posture);
   - bakes that pose into the mesh (apply the armature) so the scene needs no skeleton for now;
   - gives it 2–3 flat materials (uniform olive drab, skin, boots) with no image textures yet;
   - exports `assets/men/proof-man.glb` with Draco compression (the glTF exporter's mesh compression
     option), Y up, metres, ≤ 1 MB;
   - renders `review/NEON-020/blender-preview.jpg` (front three-quarter view, plain grey background,
     800×600, Eevee).
   The script must run start to finish with one command and no clicks.
3. **Load it in the scene** behind `?glbman`: new file `src/scene/trooper-glb.js` using `GLTFLoader` and
   `DRACOLoader` from `three/addons` (Draco decoder from the same CDN as three r169). In `stick.js`, add only a
   few lines: when the address has `glbman`, dynamically `import('./trooper-glb.js')` and place the man in the
   first starboard seat (`ctx.stick.seats`), scaled to the code-built men's height, using the cabin's existing
   materials-lighting (no new lights). Without `?glbman`, nothing changes.
4. Add the source to `assets/CREDITS.md` (file, URL, author, licence as stated).

## Allowed files
- `tools/blender/proof_man.py` (new)
- `assets/men/proof-man.glb` (new, ≤ 1 MB)
- `assets/CREDITS.md`
- `src/scene/trooper-glb.js` (new)
- `src/scene/stick.js` (only the few `?glbman` lines)
- `review/NEON-020/*` (your screenshots and the preview render)

## Read first (don't change)
- `src/scene/stick.js`, `src/scene/trooper2.js`: how seats and the men's height and position work.
- `reference/sources-cc0.md` (Part B), `reference/interior-and-kit.md` (seated posture).

## Budget (phone)
+1 draw call, +15k triangles, one file ≤ 1 MB. Each `.js` file under 15 KB.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Wait about 5 s after "board". Save to `review/NEON-020/`:
1. `blender-preview.jpg` (from the script)
2. `glbman-close.jpg`: `/?glbman&cam=0.1,-3.9,1.9,-0.12` (close on the first starboard seat; adjust the
   `?cam=` until the man fills the frame, and note it)
3. `glbman-aisle.jpg`: `/?glbman&story&t=45&look=a` (him among the code-built men, warm light)

## Done when
- One command rebuilds the `.glb` from the base model; the man sits convincingly in the seat (no limbs
  through the seat or wall, feet on the floor) and loads with no console errors.
- Notes (≤ 5 lines): Blender path and version, base model used, export size and triangles, how long the script
  takes, and **what was hard** (that's the point of this job).
- `node tools/check.mjs NEON-020` prints PASS, branch pushed.

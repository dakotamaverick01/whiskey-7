# NEON-047 — Crew props: chocolate bar, cigarette with a glowing ember, rosary (code only, behind `?crew&props`)

**Model:** Gemini 4 Neon · **Branch:** `neon/047-crew-props` (new, from `main`) · Follow `AGENTS.md`.
Runs **in parallel** with NEON-048 and NEON-049 (only `src/main.js` is shared, on different lines; Claude merges them). **No Blender**: the props are built in three.js
code, so a remote session can do this. If `node` isn't available where you run, say so in your notes and push
anyway: Claude runs `check.mjs` and the shots.

## Goal
With `?crew&props`, four men hold their props from the Cast table (`PLAN.md`): **Port 3** and **Starboard 6** a
D-ration chocolate bar, **Starboard 2** a cigarette whose ember glows (bloom does the glow), **Port 2** a rosary in his
hands. The props ride on the hand bones, so when the C2b clips land the props follow the hands with no extra work.

## Your task
1. **`src/scene/crew-props.js`** (`create(ctx)`, returns `{ update }`; does nothing without `props` in the address).
   Wait until `ctx.crew?.men?.length` (crew.js loads its men asynchronously), then attach once.
   - **Chocolate bar** (D ration, 1944): about 10 × 4 × 2.5 cm, wrapped in brown wax-paper colour with a slightly
     lighter label band; a broken-off end showing dark chocolate on Port 3.
   - **Cigarette**: 8.5 cm × 0.8 cm white paper with a short tan tip; **ember** = a tiny sphere (≈ 4 mm) with a
     bright orange emissive material, bright enough to bloom (see `src/core/post.js`). Flicker the ember's intensity
     gently (slow random, 0.6–1.0). **No light source.**
   - **Rosary**: ~40 small dark beads (≈ 6 mm) on a loop draped between both hands + a small crucifix. Build the beads
     as **one merged geometry** (not 40 meshes). Hung from `hand_r`, looped toward `hand_l` (fixed shape is fine).
   - Parent each prop to the man's `hand_r` bone (find it in `man.bones` or by traversing `man.root`), with an
     offset/rotation so it sits in the palm. Export a helper `attachProp(man, kind)` so C2b can reuse it.
   - Props use their own simple `MeshStandardMaterial`s (vertex colours fine); `castShadow = false`.
2. Register it: add **one** entry to `OPTIONAL` in `src/main.js`: `['props', 'crew-props', './scene/crew-props.js']`.

## Allowed files
- `src/scene/crew-props.js`
- `src/main.js` (the one `OPTIONAL` entry only)
- `review/NEON-047/*`

## Read first (don't change)
- `src/scene/crew.js` (`ctx.crew.men`: `seat`, `root`, `bones`, `nearMesh`/`farMesh`), `src/scene/anim-lab.js`
  (how bones are named), `src/core/post.js` (bloom threshold), `reference/kit-dossier.md` (D-ration bar).

## Budget (phone)
≤ **+4 draw calls** total (one per prop kind; merge the two chocolate bars if easy), < 2k triangles total, no lights,
no textures. Each `.js` file under 15 KB.

## Look at it
`node tools/serve.mjs`, browser at 844×390. Save to `review/NEON-047/`:
1. `port.jpg`: `/?story&t=60&crew&props&cam=0.25,0.4,1.57,-0.15` (Port 2 rosary, Port 3 chocolate)
2. `stbd.jpg`: `/?story&t=60&crew&props&cam=0.1,-1.6,1.9,-0.12` (Starboard 2 cigarette, ember glowing)
3. `ember-close.jpg`: a close `cam=` of your choice on the cigarette.
4. `off.jpg`: `/?story&t=60&crew` (no `props`: no props, no errors).

## Done when
- The four props are visible in the right hands, the ember reads as a glowing point, nothing floats far from a hand.
- Without `props` nothing changes; no page errors either way; readout within budget.
- `node tools/check.mjs NEON-047` prints PASS (or say node is missing), `SELF-CHECK.md` saved, branch pushed,
  ≤ 5 lines of notes.

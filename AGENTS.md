# Rules for AI helpers working on Whiskey 7

Claude is the lead: it writes the task briefs, reviews the work, merges it and is accountable for
what lands on `main`. Helpers get **one brief at a time** and do exactly that brief, nothing more.
Antigravity loads this file automatically; read it fully before starting any brief.

## How a job runs (branch-and-push route)
Neon runs in **Antigravity on the owner's computer, inside this repo**. It can read files, run
commands, open the scene in its browser and push branches.

1. **Claude** writes the brief as `briefs/NEON-NNN-*.md` on `main` and pushes it.
2. **The owner** tells Neon, in a new Antigravity conversation: *"Do brief NEON-NNN."*
3. **Neon**:
   1. `git checkout main && git pull`, then `git checkout -b neon/NNN-short-name`.
   2. Reads the brief, then the files it lists. Changes only the allowed files.
   3. Runs `node tools/serve.mjs` and opens the brief's review links in its browser at
      **844×390** (an iPhone held sideways). Looks at the result and fixes what's wrong.
      Saves the screenshots the brief asks for to `review/NEON-NNN/` (JPG, ≤ 300 KB each).
   4. Runs `node tools/check.mjs NEON-NNN` until it prints **PASS**.
   5. Commits (message starts with `NEON-NNN:`) and runs `git push -u origin neon/NNN-short-name`.
   6. Ends with at most 5 lines: what changed, draw calls / triangles from the on-screen readout,
      anything it was unsure of, and "Pushed neon/NNN-short-name".
   7. **Self-check** (from 5 Dec): also write `review/NEON-NNN/SELF-CHECK.md`: each line of the brief's
      "Done when" marked ✓ / ✗ / ? with the screenshot that shows it, the readout numbers against the
      brief's budget, and the six trailer shots (`TRAILER` in `tools/shoot.mjs`) saved as
      `review/NEON-NNN/trailer/t1…t6.jpg` unless the brief says otherwise. If anything is ✗, fix it before
      pushing, or say why you couldn't. Be honest: Scout and Claude check it against the pictures.
   After the push, **Scout** pre-reviews the branch (brief `QA-002`), then Claude reviews.
4. **The owner** tells Claude: *"Neon pushed NEON-NNN."*
5. **Claude** reviews the branch, then merges it into `main` (dropping `review/`), or writes a
   follow-up brief `NEON-NNNb` with a numbered fix list for Neon to do on the **same branch**.
   The owner tests the live link on his iPhone.

## Scout (research and testing, no code)
**Scout** is our name for **Gemini 4 Hydrogen** (the lightest Gemini) in Antigravity, used for research (`SCOUT-NNN` briefs) and testing (`QA-NNN`
briefs). Same route as Neon: branch `scout/NNN-short-name` (or `scout/qa-NNN`), only the brief's allowed files
(usually `reference/`, `qa/`, `review/`), `node tools/check.mjs <ID>` until PASS, push, ≤ 5 lines of notes.
Scout never changes code, assets or anything under `src/` or `tools/`. (Grok, used earlier, is retired.)

## Never
- Push to `main`, merge, rebase or force-push, or touch any branch except your own `neon/NNN-…`.
- Change files the brief doesn't list. If another file needs changing, say so in your final notes.
- Start a second brief in the same conversation, or work on a brief that isn't on `main`.

## Hard rules (`tools/check.mjs` enforces most of these)
1. **Allowed files only** (the brief's `## Allowed files` list; a trailing `*` means a folder).
2. **No new libraries, frameworks, build tools or package.json.** Imports may only be `three`,
   `three/addons/...`, or relative paths (`./`, `../`). Three.js version: r169, from the CDN.
3. **Small files.** Each `.js` file stays under 15 KB. Split into a second module only if the
   brief allows a new file.
4. **Follow the module contract** (below). Don't change `src/main.js` or `src/core/` unless the
   brief says so; Claude registers new modules.
5. **Stay inside the performance budget** in the brief. Check it on the on-screen readout.
6. **Original content and real history only.** No copied models, textures or sounds unless the
   brief names a source and its licence. No film or game assets. No gore.
   Outside files (textures, models) are allowed only when they're **CC0**, or **CC-BY** with credit. They go in
   `assets/`, each ≤ 2 MB (textures normally 1K, 2K for hero surfaces; models as compressed GLB), and every file
   gets a line in `assets/CREDITS.md`: file, source URL, author, licence.
7. **Don't "improve" things outside the brief.** Small and finished beats big and half-done.

## Blender route (from NEON-020, for real 3D models)
Blender on the owner's computer is allowed as a **model-building tool**, never as part of the website:
- Every model is built by a Python script in `tools/blender/`, run with no window:
  `blender --background --python tools/blender/<script>.py -- <args>`. One command, no clicks, so it can
  be re-run and reviewed. No hand edits saved only in a `.blend` file.
- Source models (CC0, or CC-BY with a credit line) are committed under `tools/blender/sources/` so anyone, Claude included, can re-run the
  scripts; credited in `assets/CREDITS.md`. They are never loaded by the website.
- **The men** (tier 4) follow the contract in `tools/blender/README.md`: part files, bone names, material palette,
  triangle budgets. Read it before any men job.
- Output: compressed `.glb` files in `assets/` (Draco, ≤ 2 MB each), loaded with `GLTFLoader` /
  `DRACOLoader` from `three/addons`. Scripts also render a preview JPG into `review/NEON-NNN/`.

## Module contract
Every part of the scene is one file in `src/scene/` that exports:

```js
export function create(ctx) {
  // build objects, add them to ctx.scene (or ctx.plane for things inside the aircraft)
  return { update(dt, t) { /* per frame: dt = seconds since last frame, t = seconds */ } };
}
```

`ctx` holds `THREE`, `renderer`, `scene`, `camera`, `started`, and whatever earlier modules share.
Shared values are **read-only** for everyone except their owner:
- `ctx.cabin` (`cabin.js`): `group`, `jumpLightPos`, `doorPos`, `materials`, `walkBounds`.
- `ctx.plane` (`renderer.js`): the aircraft group. Cabin, stick, cabin lights and camera live in it;
  `motion.js` rolls and shakes it. The world outside goes in `ctx.scene`.
- `ctx.lighting` (`lighting.js`): `setLook(id)`, `setJumpLight('off'|'red'|'green')`, `look`.
- `ctx.motion` (`motion.js`): `intensity` (1 = cruise), `jolt`, `bump(strength)`.
- `ctx.sound` (`sound.js`): `context` (the AudioContext once started, else null).
- `ctx.stick` (`stick.js` + `stick-moves.js`): `mesh`, `standing`, `seats`, `material`,
  `standUp()`, `go()`, `lastZ()`, `remaining()`.

The frame is drawn by `src/core/post.js` (post-processing: bloom, grade, grain; from NEON-014), not
straight by `renderer.render()`. Make bright light sources bright enough to glow; don't add your own
full-screen effects outside `post.js`.

Module order (`SCENE_MODULES` in `src/main.js`): `cabin`, `lighting`, `stick`, `outside`,
`outside-land`, `flak`, `motion`, `sound`, `director`.

## Useful addresses (with `node tools/serve.mjs` running)
- `http://localhost:8000/` free roam (left thumb walks, right thumb looks; `?look=a|b|c` picks a look).
- `?story&t=40` jumps the story to 40 s. `?cam=x,z,yaw,pitch` puts the camera somewhere exact.
- The on-screen readout shows fps, draw calls and triangles. Desktop fps means nothing; the
  iPhone is the judge. Draw calls and triangles are real.

## Claude's review before merging
- `node tools/check.mjs NEON-NNN` prints PASS on the branch.
- `node tools/shoot.mjs . /tmp/nnn` runs with no page errors; screenshots match the brief.
- Draw calls and triangles within budget (PLAN.md, "Phone budget").
- **Visual upgrade passes:** `node tools/shoot.mjs . /tmp/nnn trailer` (the six fixed trailer shots), compared
  with the last set in `reference/trailer-shots/`. A pass that doesn't visibly change them isn't merged as an upgrade.
- Log the round in `PLAN.md`'s helper log, including any repair Claude made.

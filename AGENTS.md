# Rules for AI helpers working on Whiskey 7

Read this before any task. Claude is the lead on this project: it writes the task briefs,
reviews the work, merges it and is accountable for what lands on `main`. You get **one brief at a time** from `briefs/`. Do exactly that
brief and nothing more.

## What the project is
A short, phone-first 3D web scene: riding inside the C-47 "Whiskey 7" with a stick of
paratroopers on the night of 5–6 June 1944, ending at the jump. Plain JavaScript + Three.js
(loaded from a CDN, no build step), hosted on GitHub Pages. Atmosphere and visuals are the
point. It must run smoothly on an iPhone.

## Hard rules (the check script enforces most of these)
1. **Touch only the files your brief lists under "Allowed files".** If you think another file
   needs changing, say so in your hand-back note instead of changing it.
2. **No new libraries, frameworks, build tools or package.json.** Imports may only be `three`,
   `three/addons/...`, or relative paths (`./`, `../`).
3. **Small files.** Each `.js` file stays under 15 KB. If it grows past that, split it into a
   second module, and only if the brief allows a new file.
4. **Follow the module contract** (below). Don't change `src/main.js` or `src/core/` unless the
   brief says so.
5. **Stay inside the performance budget** stated in the brief. Measure it with the on-screen
   readout (top left: fps, draw calls, triangles).
6. **Original content and real history only.** No copied 3D models, textures or sounds unless the
   brief names a source and its licence. No film or game assets. No gore.
7. **Don't "improve" things outside the brief**, however tempting. Small and finished beats big
   and half-done.

## Module contract
Every part of the scene is one file in `src/scene/` that exports:

```js
export function create(ctx) {
  // build objects, add them to ctx.scene
  return { update(dt, t) { /* per frame: dt = seconds since last frame, t = seconds */ } };
}
```

`ctx` holds `THREE`, `renderer`, `scene`, `camera`, `started`, and whatever earlier modules
share. Shared values are **read-only** for everyone except their owner:
- `ctx.cabin` (owner: `cabin.js`): `group`, `jumpLightPos`, `doorPos`, `materials`.

Modules are registered in `SCENE_MODULES` in `src/main.js` (Claude does this).

## How to work and hand back
1. Work on a branch named in the brief, e.g. `neon/001-looks`.
2. Before handing back, run `node tools/check.mjs NEON-001` (your brief's id) and fix
   everything until it prints **PASS**.
3. Open a pull request (or, if you can't, send a zip of the changed files) containing:
   - the check script output,
   - one screenshot per thing the brief asks to see, at 844×390 (phone held sideways),
   - the fps / draw calls / triangles readout from each screenshot,
   - five lines max: what you did, and anything you're unsure about.
4. Claude reviews and either merges, sends back a numbered list, or makes the repair itself.
   If you get a list, fix exactly that list and nothing else.

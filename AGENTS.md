# Rules for AI helpers working on Whiskey 7

Claude is the lead on this project: it writes the task briefs, checks the work, commits it and is
accountable for what lands on `main`. Helpers get **one brief at a time** and do exactly that
brief and nothing more.

## How helpers actually work (paste-in route)
Neon runs in **Google AI Studio on the owner's phone. It has no access to this repo**: it can't
read files, run commands, take screenshots or push. So:

1. **Claude** writes the brief in `briefs/` as a **self-contained prompt**: everything Neon needs
   is inside it (the project summary, these rules, the module contract, the current contents of
   any file it must change, and the facts it needs about other files). Never "see file X".
   One small, fenced task per prompt; aim for under ~400 lines of prompt.
2. **The owner** opens the brief's raw link on his phone, copies all of it, and pastes it into
   AI Studio as a new chat.
3. **Neon** replies with the **complete contents of every file it changed**, one code block per
   file with the path on the line above it, then five lines max of notes. No diffs, no "rest
   unchanged" shortcuts.
4. **The owner** copies Neon's whole reply and pastes it to Claude ("Neon's reply to NEON-001").
5. **Claude** puts the files on the brief's branch (e.g. `neon/001-looks`), runs
   `node tools/check.mjs NEON-001`, takes the screenshots and readouts at 844×390 with
   `tools/shoot.mjs`, reviews, and then either commits and merges, or writes a numbered fix list
   as a **new self-contained follow-up prompt** (e.g. `NEON-001b`, which contains Neon's own file
   as it stands now). The owner tests the merged result on the iPhone via the live link.

Grok works the same way if it can't reach the repo: paste the brief in, paste the reply back.

## Writing a Neon prompt (Claude's checklist)
- Starts with a line telling the owner where to copy from, and a line Neon sees first:
  "You have no access to the project files; everything you need is below."
- Includes: goal, allowed files, the hard rules below, the module contract, the current code of
  every allowed file that already exists, and the budget with the **current** numbers.
- Ends with the exact reply format (full files in code blocks, path above each, ≤ 5 lines of notes).
- Keeps the `## Allowed files` section with backticked paths: `tools/check.mjs` reads it.

## Hard rules (the check script enforces most of these)
1. **Touch only the files your brief lists under "Allowed files".** If you think another file
   needs changing, say so in your notes instead of changing it.
2. **No new libraries, frameworks, build tools or package.json.** Imports may only be `three`,
   `three/addons/...`, or relative paths (`./`, `../`). Three.js version: r169.
3. **Small files.** Each `.js` file stays under 15 KB. If it grows past that, split it into a
   second module, and only if the brief allows a new file.
4. **Follow the module contract** (below). Don't change `src/main.js` or `src/core/` unless the
   brief says so.
5. **Stay inside the performance budget** stated in the brief.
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
- `ctx.plane` (owner: `renderer.js`): the aircraft group. Cabin, stick, cabin lights and the
  camera live inside it; `motion.js` rolls and shakes it. The world outside goes in `ctx.scene`.
- `ctx.motion` (owner: `motion.js`): `intensity` (1 = cruise), `jolt`, `bump(strength)`.
- `ctx.sound` (owner: `sound.js`): `context` (the AudioContext once started, else null).
- `ctx.stick` (owner: `stick.js` + `stick-moves.js`): `mesh` (19 seated figures), `standing`
  (19 standing figures), `seats` (`{ side, z, role, position }`), `material`, and the story's
  controls `standUp()`, `go()`, `lastZ()`, `remaining()`.
- `ctx.cabin.walkBounds`: the walkable area; the story narrows it so you stay behind the stick.

Modules are registered in `SCENE_MODULES` in `src/main.js` (Claude does this). Current order:
`cabin`, `lighting`, `stick`, `motion`, `sound`, `director`.
- `ctx.lighting` (owner: `lighting.js`): `setLook(id)`, `setJumpLight('off'|'red'|'green')`, `look`.

## Claude's checks before merging helper work
- `node tools/check.mjs <ID>` prints PASS.
- `node tools/shoot.mjs . /tmp/<id>` runs with no page errors; screenshots match the brief.
- Draw calls and triangles within budget (headless fps means nothing; fps is judged on the iPhone).
- Log the round in the plan's helper log, including any repair Claude made.

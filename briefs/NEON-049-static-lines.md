# NEON-049 — Static lines: hooked to the cable at "HOOK UP!", riding along to the door (code only)

**Model:** Gemini 4 Neon · **Branch:** `neon/049-static-lines` (new, from `main`) · Follow `AGENTS.md`.
Runs **in parallel** with NEON-047 and NEON-048 (only `src/main.js` is shared, on different lines; Claude merges them). **No Blender**, so a remote session can do it.
If `node` isn't available where you run, say so in your notes and push anyway: Claude runs the checks.

## Goal
At "HOOK UP!" (216 s in `director.js`) each standing man's **static line** (the yellow-olive webbing from the top of
his main chute to a snap hook on the anchor cable) appears, hanging with a little slack. As the stick shuffles to the
door the hooks slide along the cable with their men; when a man goes out the door his line snaps taut toward the door
for a moment and then hangs from the cable, swinging gently, trailing out of the door (as real lines did after the
jump). This is C3 groundwork; it works with today's standing stand-ins and later with the skinned men.

## Your task
1. **`src/scene/static-lines.js`** (`create(ctx)`, returns `{ update }`; on in the normal ride, `?nolines` turns it
   off for comparison).
   - One **single mesh** for all lines (18 troopers + jumpmaster): each line a thin flat ribbon (≈ 2.5 cm wide) of
     ~8 segments, positions rewritten each frame in one `BufferGeometry` (`needsUpdate`), one material
     (olive-khaki, slightly lighter than the uniforms), double-sided. Snap hooks = small boxes in the same geometry.
   - Each line: from the man's **upper back / top of the main** (standing instance matrix of `ctx.stick.standing`,
     index = seat index; read it with `getMatrixAt`, never write) to a hook on the cable at **y = 1.74, x = 0**
     (`anchorCable()` in `cabin-parts.js`), hook ~0.35 m forward of the man. Slack: a sagging curve (catenary or
     a simple parabola) ~8–12 cm below the straight line, eased by plane `ctx.motion` sway so it moves a little.
   - Hidden before 216 s (or before `standUp`), appear one by one over ~3 s from the door end (men hook up in turn).
   - A man whose standing matrix becomes the hidden matrix (scale 0) has gone out: his line swings **taut toward
     the door** over 0.3 s, then hangs from its hook as a ~1.2 m loose line out of the door, swinging (simple damped
     sine), hook slides to the cable end by the door.
2. Register it in `src/main.js`: `import * as staticLines from './scene/static-lines.js';` and put `staticLines` in `SCENE_MODULES` **right after `stick`**;
   nothing else.

## Allowed files
- `src/scene/static-lines.js`
- `src/main.js` (the import + one `SCENE_MODULES` entry only)
- `review/NEON-049/*`

## Read first (don't change)
- `src/scene/stick-moves.js` (standing slots, `AISLE_X`, exit order, hidden matrix), `src/scene/stick.js`,
  `src/scene/cabin-parts.js` (`anchorCable`, door), `src/scene/director.js` (216 s HOOK UP, 264 s GO),
  `reference/kit-dossier.md` (static line, snap fastener), `reference/motion-notes.md` §17–19.

## Budget (phone)
**+1 draw call** (+1 in the jump-light shadow pass only if it casts; prefer `castShadow = false`), < 3k triangles,
per-frame JS < 0.15 ms. Each `.js` file under 15 KB.

## Look at it
`node tools/serve.mjs`, browser at 844×390. Save to `review/NEON-049/`:
1. `hooked.jpg`: `/?story&t=222` (all lines hooked, slack, nothing passing through heads or helmets)
2. `shuffle.jpg`: `/?story&t=258` (hooks moved toward the door with the line)
3. `out.jpg`: `/?story&t=272` (lines of the men already out trailing from the door)
4. `off.jpg`: `/?story&t=222&nolines` · plus the six trailer shots in `trailer/`.

## Done when
- Lines appear at hook-up, sag naturally, follow their men, and trail out of the door after the jump; no line
  through a body; no page errors; readout within budget.
- `node tools/check.mjs NEON-049` prints PASS (or say node is missing), `SELF-CHECK.md` saved, branch pushed,
  ≤ 5 lines of notes.

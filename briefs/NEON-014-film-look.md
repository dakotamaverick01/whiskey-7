# NEON-014 — The film look: post-processing, sharper picture, three colour grades

**Branch:** `neon/014-film-look` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).

## Goal
The whole ride should look like it was shot on a cinema camera, not drawn by a game engine. The picture
is sharper. Lamps, jump lights, flak bursts, searchlights and moonlit windows **glow**. The frame has a
cinematic colour grade, fine moving film grain and darkened corners. The owner can switch between **three
grades** on his iPhone and pick one. This is the first of four big visual upgrades (see PLAN.md, "Visual
upgrade"). The target is a AAA game trailer, so be bold, but never muddy.

## Why
The iPhone 17 holds 60 fps with lots to spare, because the renderer is bare: `src/core/renderer.js`
draws at 1.5× pixels (the phone has 3×), antialiasing is off, and there is **no post-processing** (the
finishing done to each frame after it's drawn). `src/main.js` calls `renderer.render()` straight to the
screen. This pass spends the spare capacity where it shows on every frame.

## Your task
1. **Post-processing pipeline**, in a new file `src/core/post.js`:
   `export function createPost(ctx) → { render(), setSize(w, h) }`. Use `EffectComposer` from
   `three/addons`, with a HalfFloat render target and **4× MSAA** (`samples: 4`) so edges are smooth.
   Passes in this order:
   - `RenderPass`
   - `UnrealBloomPass` at **half resolution**. Set the threshold so only light sources glow (lamp
     bulbs, jump lights, indicators, flak, searchlight beams, bright windows), never walls, men or
     floor. Keep it soft and tight; no cabin-wide haze.
   - `OutputPass` (tone mapping and sRGB)
   - one custom `ShaderPass` called "grade", doing, in order: colour grade (lift/gamma/gain,
     saturation, a shadow tint and a highlight tint), vignette, slight chromatic aberration (colour
     fringing) at the edges only, and **animated** film grain. Make the grain luminance-aware, so dark
     areas get grain without turning into grey fog. Blacks must stay black.

   In `main.js`, replace `ctx.renderer.render(...)` with `post.render()` and hook up resize.
   `?post=0` falls back to the plain render so the owner can compare. If the composer fails to build
   (old browser), fall back to the plain render automatically.
2. **Three grades**, chosen with `?grade=1|2|3` (default 1 until the owner picks):
   - **1, "War film":** desaturated (about 55%), hard contrast, crushed but not clipped blacks,
     cool green-grey shadows, warm highlights, heavy grain, strong vignette.
   - **2, "Modern AAA":** richer colour, deep blacks, teal shadows and warm-orange highlights, light
     grain, soft vignette, bloom a touch stronger.
   - **3, "Polished current":** today's colours, plus bloom, light grain and vignette.

   Each grade must work in all three looks (`?look=a|b|c`). In the red look (b) the red must not clip
   to flat pure red, and the red lamp's glow must not flood the cabin. Try AgX against ACES tone
   mapping for each grade (set `renderer.toneMapping`; `OutputPass` applies it). Pick whichever looks
   best and say which in your notes.
3. **Sharper picture and an honest readout.**
   - `renderer.js`: raise `MAX_PIXEL_RATIO` from 1.5 to 2, and add a `?pr=1.5|2|2.5|3` override so
     The owner can test on the phone.
   - `perf.js`: with several passes, `renderer.info` resets on every pass. Count the whole frame
     instead: set `autoReset = false` and reset once per frame.
   - Add the pixel ratio and grade to the readout, e.g. `draws 38  tris 121k · pr 2 · g1`.

## Allowed files
- `src/core/post.js` (new)
- `src/core/renderer.js`
- `src/core/perf.js`
- `src/main.js`
- `review/NEON-014/*` (your screenshots)

## Read first (don't change)
- `src/scene/looks.js`, `src/scene/lighting.js`: the three looks and their exposure.
- `src/scene/cabin.js` (materials, about lines 70–80), `src/scene/lighting-lamps.js`,
  `src/scene/flak.js`: the bright things that should glow. **Don't edit scene files.** If a light
  source is too dim to bloom with a sensible threshold, list it in your notes and Claude will change
  it.

## Budget (phone)
Current: up to 26 draw calls and 120k triangles. The post passes may add **up to 15 draw calls**, with
no new triangles. Each `.js` file stays under 15 KB. The real phone cost is pixels: bloom stays at half
resolution. No SSAO, depth of field or motion blur in this pass.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. These are three of the fixed **trailer shots**; the
full list is in `tools/shoot.mjs`. Save to `review/NEON-014/` (JPG, ≤ 300 KB each):
1. `g1-aisle.jpg`, `g2-aisle.jpg`, `g3-aisle.jpg`: `/?story&t=45&look=a&grade=N` (warm boarding light)
2. `g1-flak.jpg`, `g2-flak.jpg`, `g3-flak.jpg`: `/?story&t=165&cam=-0.2,1.0,2.05,-0.05&grade=N` (flak through the door side)
3. `g1-red.jpg`, `g2-red.jpg`, `g3-red.jpg`: `/?story&t=214&grade=N` (red light, stick standing)
4. `off-red.jpg`: `/?story&t=214&post=0` (the old render, for comparison)

Wait about 5 s after tapping "board" before each shot.

## Done when
- Next to `off-red.jpg`, every grade clearly looks like a film frame: light sources glow, edges are
  smooth, the grade and grain show, and nothing but light sources blooms.
- The three grades look clearly different from one another.
- `node tools/check.mjs NEON-014` prints PASS, the branch is pushed, ≤ 5 lines of notes (see AGENTS.md).

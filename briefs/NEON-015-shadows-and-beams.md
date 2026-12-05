# NEON-015 — Shadows and light beams: moonlight and flak through the windows, jump-light silhouettes

**Branch:** `neon/015-shadows-beams` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).
This is tier 2 of the Visual upgrade (PLAN.md). Tier 1 (NEON-014, `src/core/post.js`) is on `main`: bloom,
grade and grain now finish every frame. Build on it, don't change it.

## Goal
Light now **comes from somewhere**. Moonlight and flak flashes come in through the windows as bright
patches that fall on the men, the seats and the floor, and slide across them as the plane rolls. Faint
beams of light hang in the hazy air between each window and the patch it makes. At the red and green light,
the jump lamp throws the standing stick's shadows down the aisle: long, hard silhouettes. The cabin stays
**dark and low-key** (the owner's rule): this pass adds contrast and direction, not brightness.

## Why
Nothing in the scene casts a shadow (`renderer.shadowMap` is off), so every light leaks through the hull
and the cabin reads flat. The owner's last note on the aisle: "they look like the yet-unfinished components of a
SEPTA bus." The ribs, seat rows and men are there but nothing anchors them: no window light on the floor, no
rib shadows, no men blocking light. Shadows are the cheapest way to make the same shapes read as a real space.

How the light works now (read `src/scene/lighting.js`, around lines 88–100 and 300–320):
- `moon` is a `DirectionalLight` in the world (`scene`), not in the plane. The plane (`ctx.plane`) rolls
  under it, so window patches from it **will slide by themselves** as `motion.js` banks the plane.
- Flak flashes **reuse the moon light**: it's moved outside the windows on one side and brightened.
  So moon shadows give flak shadows for free.
- `red` (the jump lamp, by the door) is a `PointLight` inside the plane. Point-light shadows cost 6
  renders; don't use them.

## Your task (a pack of 3; all judged in the same trailer shots)
1. **Moon and flak shadows.**
   - `renderer.js`: turn on `shadowMap` (`PCFSoftShadowMap`). Add `?shadows=0` to switch all shadows off
     for comparison.
   - `lighting.js`: `moon.castShadow = true`, 2048 map. Fit the shadow camera **tightly around the cabin**
     (about 3 m wide × 3 m tall, front to back from `ctx.cabin.walkBounds` plus a little), and keep it fitted
     while the moon light moves for flak flashes. Fix acne and peter-panning with `bias`/`normalBias`.
     Expose the light read-only as `ctx.lighting.moon` so other modules can read its direction.
   - New `src/scene/shadows.js` (module contract): walk `ctx.cabin.group` and `ctx.stick.mesh` and set
     `castShadow`/`receiveShadow`. Hull, ribs, seat rows, bulkhead, men: cast and receive. Floor: receive.
     Window glass and anything glowing: neither. The hull must block the moon everywhere except the
     window openings and the open door.
   - Result to aim for: in `t3_coast` and `t4_flak`, sharp-edged window shapes of cold light lie across
     the seated men and the floor, with rib shadows striping them.
2. **Jump-light shadows.** Add a `SpotLight` with a shadow (1024 map) at the jump lamp, aimed forward
   down the aisle, coloured and timed exactly like `red` (red, then green; off when the lamp is off).
   Keep the old `red` point light for the soft fill but lower it so the total stays as dark as now.
   Result: in `t5_red` and `t6_door`, the standing men throw long shadows forward along the floor and
   onto the men in front of them.
3. **Beams and haze.** New `src/scene/beams.js`: one soft, see-through shaft per window (and one wider one
   for the door) along the moon's direction from `ctx.lighting.moon`, so each beam joins its window to
   the patch it makes. Additive, fading with distance from the window and toward the edges, drawn without
   depth writes. **One** `InstancedMesh` (one draw call) for all of them. Brightness follows the moon
   intensity, so beams flare during flak flashes and almost vanish in calm moments. A shaft that would
   point away from the cabin (moon on the other side) fades out. Add a very light, slowly drifting dust
   or haze texture inside the beams so they read as air, not glass. Must not show as a solid white bar
   at grade 2 (bloom is stronger there).

Register `shadows` and `beams` in `SCENE_MODULES` (`src/main.js`), after `stick`. Add `· sh` to the readout
(`perf.js`) when shadows are on.

**Searchlights:** their window glow in `flak.js` is painted on, not a light, and `flak.js` is full
(14.9 KB). Leave them alone this pass.

## Allowed files
- `src/core/renderer.js` (shadow map + `?shadows=0` only)
- `src/core/perf.js` (readout only)
- `src/main.js` (register the two modules only)
- `src/scene/lighting.js`
- `src/scene/shadows.js` (new)
- `src/scene/beams.js` (new)
- `review/NEON-015/*` (your screenshots)

## Read first (don't change)
- `src/core/post.js`: bloom threshold per grade. Beams should sit just under it, glowing only at the core.
- `src/scene/cabin.js`, `cabin-parts.js`, `cabin-detail.js`: what the hull, windows, door and floor are
  called, and `ctx.cabin`. **Don't edit them**: set shadow flags from `shadows.js`.
- `src/scene/stick.js`: the men are one `InstancedMesh` (`ctx.stick.mesh`).
- `src/scene/looks.js`, `motion.js`: exposures and the plane roll.

## Budget (phone)
Current: up to 42 draw calls (with post), ~218k triangles. Shadow passes redraw what casts shadows, so
draws go up. Allowed: **up to 110 draw calls total** at the worst trailer shot, triangles unchanged in
the main view, 2 shadow-casting lights max (moon 2048, spot 1024). Each `.js` file under 15 KB.
`lighting.js` is at 11.8 KB: put new code in the new files where you can. The owner checks fps on his iPhone
straight after; if it drops below 50 the maps get smaller.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Wait about 5 s after tapping "board" before each shot.
Save to `review/NEON-015/` (JPG, ≤ 300 KB each), using the six trailer shots from `tools/shoot.mjs`:
1. `t1_aisle.jpg` `/?story&t=45&look=a` · `t2_faces.jpg` `/?story&t=60&cam=0.1,-1.6,1.9,-0.12`
2. `t3_coast.jpg` `/?story&t=128&cam=0.25,0.4,1.57,-0.15` · `t4_flak.jpg` `/?story&t=165&cam=-0.2,1.0,2.05,-0.05`
3. `t5_red.jpg` `/?story&t=214` · `t6_door.jpg` `/?story&t=272`
4. `off-coast.jpg`: the `t3_coast` address plus `&shadows=0` (for comparison)

For `t4_flak`, retake until a flash is going off.

## Done when
- Next to `reference/trailer-shots/02-film-look/`, at least four of the six shots visibly change: window
  patches on men and floor (t2, t3, t4), rib shadows, stick silhouettes down the aisle (t5, t6),
  beams visible in t3/t4.
- No light leaks through the hull. No shadow acne (stripy dark speckle) on walls or men. Overall the
  cabin is no brighter than before.
- `node tools/check.mjs NEON-015` prints PASS, branch pushed, ≤ 5 lines of notes including the draw
  calls at `t4_flak` and `t5_red`.

# NEON-012 — The men, round 2: smoother shapes, three variants, rim light

**Branch:** `neon/012-men` · Follow `AGENTS.md`. Runs in parallel with NEON-013 (cabin); the files don't overlap.

## Goal
Up close and in the real dim cabin light, the troopers read as 1944 paratroopers: you can see the
netted helmet edge, the chest reserve, the harness straps and gear by a thin rim of light, and the
18 men don't all look like copies.

## Why
NEON-011 improved the outline (net, reserve, pack, bulk), but Claude's check found three problems:
1. **Blocky:** heads, helmets and limbs read as boxes; triangles used ~3k per pose of the 5k allowed.
2. **Heads bowed so far you only see helmet tops**; no brim, jaw or chin strap ever shows.
3. **In the real cabin light the new figure is nearly indistinguishable from the old one**
   (compare `?cam=-0.05,-1.3,1.57,-0.45` with and without `&oldmen`). Shape gains are invisible
   because nothing lights the men's edges.

## Your task (three parts)
1. **Shape round 2** (`trooper2.js`, `trooper2-parts.js`): rounder helmet (proper M1C dome with a
   slight brim, net hanging over the edge, a few scrim tufts), a head and jaw under it, rounded
   shoulders, arms and legs (more sides on cylinders, rounded box edges). Raise the heads: most men
   look forward or slightly down so the helmet brim and jaw read. Spend up to **5,000 triangles per
   pose**. Same conventions, origin and palette approach as now.
2. **Three variants, +0 draw calls:** variant A as now (Griswold bag between knees), B with a leg
   bag on the right leg instead of the Griswold, C with no helmet net (plain M1C) and the gas-mask
   bag on the left thigh. Do it in one geometry: give each vertex a part-mask attribute, give each
   instance a variant number (an `InstancedBufferAttribute` on both the seated and standing meshes
   in `stick.js`), and in the material's shader (`onBeforeCompile`) collapse the vertices of parts
   that aren't in that man's variant. Spread variants so neighbours differ.
3. **Rim light on the men** (`stick.js`, material only): add a subtle rim term in the men's material
   (`onBeforeCompile`, fresnel-style: brighter where the surface turns away from the camera), tinted
   by the current cabin light: warm in look A, red in look B, cool in look C (read `ctx.lighting.look`
   each frame, fade with the look changes). Strongest on the light-catcher colours from NEON-011
   (helmet shell, buckles, reserve edges). It must stay **subtle**: edges catch a thin line, faces stay
   dark. The owner wants low-key, dramatic light, not brighter men.

## Allowed files
- `src/scene/trooper2.js`
- `src/scene/trooper2-parts.js`
- `src/scene/stick.js` (material, variant attribute; don't change seating or the API)
- `review/NEON-012/*`

## Read first (don't change)
- `reference/interior-and-kit.md` + `reference/photos/` (kit, silhouette ranking, posture).
- `src/scene/stick-moves.js`: it swaps men between the seated and standing meshes; variants must survive that.
- `src/scene/lighting.js`, `looks.js`: the looks and their fade, for the rim tint.

## Budget (phone)
Now: 26 draws, ~119k tris (start view). After: **+0 draws**, men ≤ 5k tris per pose (total ≤ ~200k),
no new lights, no textures. Each `.js` under 15 KB.

## Look at it
`node tools/serve.mjs`, 844×390. Save to `review/NEON-012/`:
1. `close-a.jpg`: `?cam=-0.05,-1.3,1.57,-0.45` (real light, look A)
2. `close-b.jpg`: same + `&look=b`
3. `close-old.jpg`: same as 1 + `&oldmen`
4. `row.jpg`: `?cam=0,3.3,0,0`
5. `standing.jpg`: `?story&t=225`

## Done when
- In shots 1–2 helmet edges, reserve and straps show as thin rims of light; faces stay dark; shot 1
  is clearly different from shot 3. Neighbours differ in shot 4. Standing men keep their variants.
- Draw calls unchanged; triangles on the readout ≤ ~200k.
- `node tools/check.mjs NEON-012` PASS, branch pushed, ≤ 5 lines of notes (include tris per pose).

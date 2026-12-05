# GROK-007 — Tier 3 real surfaces: exact texture picks and how to use them on a phone

**For:** Grok (research only, no code). **Output:** `reference/textures-tier3.md`, or paste your reply back to the owner.

## Why
Whiskey 7 is a phone-first 3D ride inside the C-47 "Whiskey 7" on D-Day night (Three.js r169, plain files,
public GitHub Pages, non-commercial hobby). Everything is still flat colour. Tier 3 of the visual upgrade puts
**real photo-scanned surfaces** on the cabin and the men: colour, normal and roughness maps. It's dark in
there (moonlight through windows, a red jump lamp, flak flashes), so what matters is how surfaces catch a
rim of light: chipped paint edges, rivet heads, the weave of canvas, scuffed floor.

Your last pass (GROK-006, `reference/sources-cc0.md`) confirmed the libraries but mostly gave search pages.
**This pass needs exact assets**: one named texture that someone can download in one click.

## Part A: one pick + one backup per surface
For each: library, **exact asset name and ID**, the asset's own page URL (not a search page), licence as
stated, the **exact download option** to take (e.g. "1K-JPG" zip on ambientCG, "1k" JPG on Poly Haven), the
maps in that download, and one line on why it fits. CC0 only (ambientCG, Poly Haven first; others only if
clearly CC0).

| # | Surface | What it really looked like (from `reference/interior-and-kit.md`) |
|---|---------|-----|
| 1 | Cabin walls and skin between ribs | Bare or lightly painted aluminium, green interior paint, worn and chipped; riveted |
| 2 | Ribs / frames and stringers | Zinc-chromate green/yellow primer or painted aluminium, edges worn to metal |
| 3 | Floor | Reinforced aluminium with plywood or tread sections, scuffed by boots |
| 4 | Seat rows | Metal bucket seats / trough (the owner's wartime photos), painted, scratched |
| 5 | Kit bags and canvas | Heavy olive-drab cotton duck canvas |
| 6 | Webbing (harness, belts) | Woven cotton webbing, khaki/OD |
| 7 | Uniform cloth | M1942 jump suit cotton twill, khaki (an HBT-like or plain twill weave) |
| 8 | Helmet | Painted steel, rough sandy finish, often under netting |
| 9 | Boots and gloves | Worn brown leather |
| 10 | Grime / wear overlay | A tileable dirt, smudge or scratch map to break up repetition on big surfaces |

Also find **one CC0 or SIL-OFL stencil font** usable for painted placards and stencils, with its link.

## Part B: how to use them in Three.js on an iPhone (a short, practical section)
Answer each in a few lines, with a link to the source (Three.js docs, examples, or a well-known article):
1. **Texture compression.** Is KTX2/Basis (`KTX2Loader` in `three/addons`, the transcoder from the CDN) worth
   it for ~10 texture sets on iPhone Safari, versus plain 1K JPG/PNG? GPU memory per 1K set either way, and
   the iPhone texture-memory pitfalls to avoid.
2. **Mapping onto code-built shapes.** Our cabin and men are built from Three.js primitives in code, so their
   texture coordinates (UVs) are uneven or stretched. Compare: fixing UVs per shape, box/planar projection,
   and **triplanar mapping** in a shader (`onBeforeCompile`). Which is the right default for a phone, and
   what does triplanar cost?
3. **Hiding tiling** on long walls and floors: the cheapest tricks that work (a second detail scale, a
   grime overlay, random rotation, colour variation). Which two give the most for the least?
4. **Tinting** a neutral texture to our exact olive drab / zinc-chromate colours without it going muddy.

## Rules
- **Every link must open.** Open it yourself; write "unverified" next to any you couldn't confirm.
- Licence names exactly as the source states them. If unsure, mark the item unusable.
- No game or film rips. No "editorial" or non-commercial licences.
- Plain markdown, tables welcome. Under ~200 lines.

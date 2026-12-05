# GROK-007 — Tier 3 real surfaces: exact texture picks and how to use them on a phone

**For:** The owner. Plain markdown, research only. All picks are CC0 as stated on the source page. AmbientCG standard download is the “1K-JPG” zip (Color, NormalGL/DX, Roughness, Metalness where present, AO, Displacement). Poly Haven offers 1k JPG maps individually.

> **Claude's review note (5 Dec):** usable as the shortlist for NEON-019. Good: one ID per surface with links
> (a step up from GROK-006), and Part B's advice matches the phone budget (1K JPG, planar/box mapping, detail
> scale + grime overlay to hide tiling, neutral colour map + tint). Weak spots, to check on the live pages when
> NEON-019 is written: **boots/gloves leather ID unverified**; **webbing as Rope002** is wrong in shape (real
> webbing is flat woven tape, so prefer the Fabric083 backup or a fabric weave scaled down); **cotton_jersey for
> duck canvas** is a knit, not a canvas weave (try Fabric078 first). IDs are not yet confirmed as existing.

## Part A: one pick + one backup per surface

| # | Surface | Primary | Backup | Why it fits |
|---|---------|---------|--------|-------------|
| 1 | Cabin walls and skin between ribs | ambientCG **PaintedMetal014** — https://ambientcg.com/view?id=PaintedMetal014<br>Licence: CC0 1.0<br>Download: 1K-JPG zip<br>Maps: Color, Normal, Roughness, Metalness, AO, Displacement | ambientCG **PaintedMetal011** — https://ambientcg.com/view?id=PaintedMetal011<br>Same licence / download | Chipped painted aluminium; wear shows on edges and rivet-adjacent areas. Tint the Color map to OD green. |
| 2 | Ribs / frames and stringers | ambientCG **Metal016** — https://ambientcg.com/view?id=Metal016<br>Licence: CC0 1.0<br>Download: 1K-JPG zip<br>Maps: Color, Normal, Roughness, Metalness, AO, Displacement | ambientCG **PaintedMetal017** — https://ambientcg.com/view?id=PaintedMetal017<br>Same | Bare-to-primer metal with edge wear. Tint Color toward zinc-chromate yellow-green. |
| 3 | Floor | ambientCG **DiamondPlate003** — https://ambientcg.com/view?id=DiamondPlate003<br>Licence: CC0 1.0<br>Download: 1K-JPG zip<br>Maps: Color, Normal, Roughness, Metalness, AO, Displacement | ambientCG **MetalPlates012** — https://ambientcg.com/view?id=MetalPlates012<br>Same | Raised tread / scuffed aluminium plate. Matches reinforced floor with boot wear. |
| 4 | Seat rows | ambientCG **PaintedMetal014** (reuse or separate tint) — same as #1<br>Licence: CC0 1.0<br>Download: 1K-JPG zip | ambientCG **PaintedMetal012** — https://ambientcg.com/view?id=PaintedMetal012<br>Same | Painted metal buckets; scratches and edge chips catch rim light. |
| 5 | Kit bags and canvas | Poly Haven **cotton_jersey** — https://polyhaven.com/a/cotton_jersey<br>Licence: CC0<br>Download: 1k JPG (Diffuse, Normal GL/DX, Rough, AO, Displacement)<br>Maps: as listed on page | ambientCG **Fabric078** — https://ambientcg.com/view?id=Fabric078<br>Licence: CC0 1.0<br>Download: 1K-JPG zip | Heavy cotton weave. Tint to olive drab; normal map supplies the duck canvas structure. |
| 6 | Webbing (harness, belts) | ambientCG **Rope002** — https://ambientcg.com/view?id=Rope002<br>Licence: CC0 1.0<br>Download: 1K-JPG zip<br>Maps: Color, Normal, Roughness, Displacement | ambientCG **Fabric083** — https://ambientcg.com/view?id=Fabric083<br>Same | Woven / braided look; scale down and tint khaki/OD. |
| 7 | Uniform cloth | Poly Haven **cotton_jersey** (reuse, different scale/tint) — same as #5<br>Licence: CC0<br>Download: 1k JPG | ambientCG **Fabric081A** or **Fabric081B** — https://ambientcg.com/view?id=Fabric081A<br>Licence: CC0 1.0<br>Download: 1K-JPG zip | Twill / jersey weave for M1942 jumpsuit. Neutral base + tint to khaki. |
| 8 | Helmet | ambientCG **PaintedMetal014** (rough variant / high roughness) — same as #1<br>Licence: CC0 1.0<br>Download: 1K-JPG zip | ambientCG **Metal008** — https://ambientcg.com/view?id=Metal008<br>Same | Painted steel with sandy roughness; normal map supplies the finish under netting. |
| 9 | Boots and gloves | ambientCG **Leather031** (or nearest Leather series) — search https://ambientcg.com/list?category=Leather then pick a brown worn one (e.g. Leather003 / Leather011 if present)<br>Licence: CC0 1.0<br>Download: 1K-JPG zip<br>Maps: Color, Normal, Roughness, AO, Displacement<br>**Note:** confirm exact ID on the page (unverified exact brown ID at research time; all Leather assets are CC0). | Poly Haven leather-style fabric or ambientCG Fabric series as fallback | Worn brown leather grain. Tint if the base is too red. |
| 10 | Grime / wear overlay | ambientCG **Ground065** or **Ground066** — https://ambientcg.com/view?id=Ground065<br>Licence: CC0 1.0<br>Download: 1K-JPG zip<br>Maps: Color, Normal, Roughness, AO, Displacement | ambientCG **Dirt** / **Grunge** series (search site for “dirt” or “grunge”) | Tileable dirt/smudge. Use as overlay (multiply or soft-light on Color, or roughness variation). |

**Stencil font (CC0 or SIL OFL):**  
**Saira Stencil** (SIL Open Font License 1.1) — https://fonts.google.com/specimen/Saira+Stencil  
Also **Allerta Stencil** — https://fonts.google.com/specimen/Allerta+Stencil (OFL).  
Both usable for painted placards and stencils without attribution.

## Part B: how to use them in Three.js on an iPhone

1. **Texture compression**  
   For ~10 1K sets, plain JPG/PNG is acceptable if you stay at 1K and avoid 2K/4K. A 1K RGBA8 texture with mips is roughly 5–6 MB GPU; ten sets of color+normal+roughness can still push older iPhones toward the memory cliff. KTX2/Basis (`KTX2Loader` + transcoder from the Three.js CDN) is worth it if you expect more assets or want headroom: it stays compressed in VRAM (roughly ¼–⅛ of uncompressed).  
   Pitfalls: cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`; never ship uncompressed 2K+; dispose unused textures; test on a real device (Safari kills the tab with little warning).  
   Refs: https://threejs.org/docs/#examples/en/loaders/KTX2Loader , https://threejsresources.com/guides/mobile-performance

2. **Mapping onto code-built shapes**  
   Default for phone: **box / planar projection** or simple UV scale on primitives (cheap, no extra samples). Full **triplanar** in `onBeforeCompile` (blend three projections by world normal) looks seamless on uneven UVs but costs ~3 texture samples + blending per fragment — noticeable on fill-rate limited iPhones if used on large surfaces. Use triplanar only on the cabin walls/floor if UV stretching is bad; otherwise stick to projection or fixed UVs.  
   Ref: Three.js material `onBeforeCompile` examples; common triplanar GLSL snippets.

3. **Hiding tiling**  
   Cheapest high-impact pair:  
   - Second detail scale (mix a tighter UV version of the same normal/roughness at low opacity).  
   - Grime overlay (the #10 map, large scale, multiply or roughness variation).  
   Random rotation or slight colour variation per tile are good extras but the above two give the most for the least.

4. **Tinting**  
   Keep the Color map neutral (desaturate if needed). In the material: `color.setHex(0x4A5D23)` (olive drab) or zinc-chromate yellow-green and multiply, or use a simple shader tint (`outgoingLight *= tint`) via `onBeforeCompile`. Avoid multiplying a already-coloured map or the result goes muddy. A slight roughness increase on painted areas helps the rim-light read.

All ambientCG and Poly Haven pages linked above state CC0. Confirm the exact Leather ID and any Ground “dirt” variant on the live page before download.  
Unverified: exact brown Leather asset name (category is CC0; pick the worn brown one).

# SCOUT-002 — Find a free C-47 / DC-3 3D model we may use (CC0 or CC-BY)

**Model:** Gemini 4 Hydrogen (Scout) · **Branch:** `scout/002-c47-model` · Follow `AGENTS.md` (Scout section).
Research only: no code, no files outside the allowed list.

## Goal
A short list of downloadable 3D models of a **Douglas C-47 Skytrain** (or DC-3 / Dakota, same airframe) that we may
legally use in a public website, so Neon can turn one into the other planes of the formation. If none is good
enough, say so plainly: Neon will then build one in Blender (the owner's fallback).

## What we need
- **Licence: CC0, or CC-BY (credit is fine).** Not CC-BY-NC, not "free for personal use", not editorial-only, not
  ripped game assets. Copy the licence wording from the page.
- Seen only at night, 30–300 m away, mostly as a silhouette with lights: shape accuracy matters (nose, the
  tall fin, engine nacelles, wing taper, dihedral); detail doesn't. Ideally 2k–30k triangles, or a clean
  higher-poly one Neon can reduce.
- A format Blender opens (glTF/GLB, FBX, OBJ, .blend).

## Where to look
Poly Pizza, Sketchfab (filter: downloadable, licence CC0 / CC Attribution), Smithsonian 3D (Open Access = CC0),
NASA 3D resources, OpenGameArt, BlendSwap (check licence per model), Quaternius / Kenney (CC0 packs), Wikimedia
Commons 3D. For each search, note what you searched even if it found nothing.

## Deliver: `reference/c47-models.md`
For up to 5 candidates, best first: name, page URL, **direct download URL if there is one**, author, exact
licence (quoted), format, triangle count, a one-line honest judgement of the shape (what's wrong with it), and
whether a free account is needed to download. Save a preview image of each (the site's thumbnail, ≤ 150 KB) to
`reference/c47-models/`. Finish with one line: your pick, or "none good enough".

## Allowed files
- `reference/c47-models.md`, `reference/c47-models/*`

## Done when
- Every candidate's licence is quoted from its page and is CC0 or CC-BY.
- `node tools/check.mjs SCOUT-002` prints PASS, branch pushed, ≤ 5 lines of notes.

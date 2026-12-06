# SCOUT-003 — Animation sources for the men: what we may use, and which clips fit

**Model:** Gemini 4 Hydrogen (Scout) · **Branch:** `scout/003-animation-sources` · Follow `AGENTS.md` (Scout section).
Research and downloading only: no code, nothing under `src/`, no Blender scripts.

## Goal
The men are getting a skeleton and real motion (PLAN.md, "Crew plan"). We want a **motion-capture base**: clips
recorded from real people, so the men don't move like robots. Find out exactly which free clips we may use and which
ones fit our scenes, and tell Neon exactly where to get them.

## Your task
1. **Quaternius Universal Animation Library 1 and 2** (https://quaternius.com/packs/universalanimationlibrary.html,
   https://quaternius.com/packs/universalanimationlibrary2.html, itch.io pages, preview: https://quaternius.com/animviewer.html).
   - Copy the licence wording for the **free Standard** versions (we expect CC0). Note anything that's only in the
     paid Source/Pro versions.
   - Download the Standard zips (glTF/GLB version). Confirm they use the **same bone names** as our base body
     (`tools/blender/sources/quaternius/`, bone list in `tools/blender/README.md`: `pelvis`, `spine_01` … `hand_r`).
     Open both files' bone lists (any glTF viewer or a short look at the JSON); list any differences.
2. **Clip shortlist.** From both libraries, list every clip that could serve one of these moments, best first, with the
   exact clip name, length in seconds, and one line on what it shows and how close it is:
   - seated idles (sitting still, sitting nervous, sitting and looking around, sleeping seated, any seated talk);
   - **sitting down → standing up** (the most important one), and standing → sitting;
   - standing idles (waiting, nervous), a slow small step forward / shuffle, a turn on the spot;
   - reaching up with one arm (for the hook-up), checking or patting something at chest height;
   - any prayer, eating/drinking, yawning, stretching, looking at a watch, wiping the face, nodding, flinching or
     ducking, jumping or stepping off a ledge (for going out of the door).
   Mark each: **fits as is / fits as a base with changes / no**. Our men sit on a low metal seat (top 0.46 m) wearing
   ~40 kg of kit: a parachute on the back and a reserve on the chest, so arms can't fold across the stomach.
3. **Mixamo check:** read Adobe's Mixamo terms (FAQ / licence page). One paragraph: may the downloaded animation files
   sit in a **public** GitHub repo that anyone can download? Quote the line that decides it. We only need the answer;
   don't download Mixamo files.
4. **One more CC0 source** in case UAL lacks the stand-up: CMU motion capture database (check its terms) and one or two
   others you find. Licence + whether a seated stand-up exists. Short.
5. **Download list for Neon** (you don't commit models: Scout never touches `tools/` or `assets/`): the direct
   download URL of each Standard pack, which file inside the zip is the GLB with the animations, its size, and the
   licence file's name. NEON-044 commits them.

## Allowed files
- `reference/animation-sources.md`
- `review/SCOUT-003/*`

## Deliver: `reference/animation-sources.md`
Sections in this order: Verdict (5 lines: what we may use, the best stand-up clip, the best seated idle) · Licences
(quoted) · Bone-name check · Clip shortlist (table) · Mixamo answer · Other sources · Searches done. Every claim links
to its page.

## Done when
- The report answers 1–4 with quotes and links; the shortlist has exact clip names Neon can type.
- The download list gives Neon exact URLs and file names.
- `node tools/check.mjs SCOUT-003` prints PASS, branch pushed, ≤ 5 lines of notes.

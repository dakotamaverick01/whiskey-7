# QA-002 — Pre-review of a Neon push (reusable)

**For:** Scout (Gemini 4 Hydrogen, testing, no code) · Follow `AGENTS.md` ("Scout" section).
The owner starts it with: **"Do brief QA-002 for NEON-NNN."** (NNN = the Neon job that was just pushed.)
**Branch:** `scout/qa-002-NNN` (new, from `main`), e.g. `scout/qa-002-025b`.

## Why
Neon now runs several jobs at once. Claude's time is the bottleneck, so you do the first look: you check the
branch against its brief and leave a short pass/fail note with pictures. Claude then reads your note instead of
re-running everything. Be strict and literal: **you report, you don't fix.**

## Your task
1. Find the Neon branch: `git fetch origin` and look for `origin/neon/NNN-…`. Put it in a side folder so your own
   branch stays clean: `git worktree add ../w7-NNN origin/neon/NNN-…`.
2. In `../w7-NNN`: run `node tools/check.mjs NEON-NNN` and copy its last lines into your report.
3. Still in `../w7-NNN`: `node tools/serve.mjs`, browser at **844×390**. Open every link in the brief's
   "Look at it" section, and the **six trailer shots** (the `TRAILER` list at the top of `tools/shoot.mjs`;
   open each as `http://localhost:8000/?<that query>` plus any flag the brief names). Write down the readout
   (draw calls / triangles) on each and any red errors in the browser console.
4. Compare each trailer shot with the latest set in `reference/trailer-shots/` (highest number). For each:
   **changed / unchanged**, and one line on what changed.
5. Go through the brief's **"Done when"** list line by line: ✓ met, ✗ not met, ? can't tell, each with a
   one-line reason pointing at a screenshot. Then check the brief's **Budget** numbers against the readout.
6. Check Neon's own screenshots in `review/NEON-NNN/` exist as the brief lists them; note any missing.
7. Back in the main folder (your `scout/qa-002-NNN` branch), save your screenshots to `review/QA-002/NNN/`
   (JPG, ≤ 300 KB) and write `qa/pre-NEON-NNN.md`:

```
# Pre-review NEON-NNN — VERDICT: READY / FIX FIRST / BROKEN
check.mjs: PASS/FAIL (last lines)
Console errors: none / list
Budget: draws X (allowed Y), tris X (allowed Y)
Done when: ✓/✗/? per line with screenshot names
Trailer shots: t1 changed/unchanged — one line … t6
Biggest problem (if any), in one sentence:
```
   **READY** = all ✓ and in budget. **FIX FIRST** = something ✗ that Neon can fix (list it as numbered fixes).
   **BROKEN** = page errors, blank screen, or check FAIL.
8. `git worktree remove ../w7-NNN`, `node tools/check.mjs QA-002` prints PASS, commit (`QA-002 NNN: …`), push,
   ≤ 5 lines of notes ending with the verdict.

## Allowed files
- `qa/*`
- `review/QA-002/*`

## Rules
- Never change files in the Neon branch, never push to it, never merge.
- Report what you see. If you're unsure whether something is a fault, mark it `?` and say why.

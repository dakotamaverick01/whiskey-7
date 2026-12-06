# SCOUT-005 — Red light to the door: how long each beat really took, and how films pace it

**Model:** Gemini 4 Hydrogen (Scout) · **Branch:** `scout/005-red-light-pacing` (new, from `main`) · Follow
`AGENTS.md` (Scout section). Research and writing only: **text only**, no code, nothing under `src/` or `tools/`, no
downloads, no screenshots or film stills. Runs in parallel with NEON-053/054. Two pushes allowed (a first draft, then
the finished file).

## Goal
Our climax runs **64 seconds** of story time: red light at 200 s, "STAND UP!" 208, "HOOK UP!" 216, "CHECK
EQUIPMENT!" 226, "SOUND OFF" 238, "STAND IN THE DOOR!" 256, green + "GO!" 264, then the stick goes out
(`EXIT_EVERY` = 0.85 s apart in `src/scene/stick-moves.js`). In reality the red light came about four minutes out.
Give Claude and Neon the **real beats and timings** and **how the best films and games compress them**, so NEON-053
(and the Blender clips after it) can be timed like the real thing, not guessed.

## Your task
Write `reference/red-light-pacing.md` with:
1. **Real timeline, red light to last man out**, as a table: beat · what the jumpmaster said and did · what the men
   did (bodies, hands, faces, the aisle) · how long it took (range, and what it depended on: load, plane jinking,
   wounded/sick men, the door bundle). Include: standing up under ~40 kg of kit in a bucking plane, the hook-up and
   safety-pin check, equipment check front to back, sound-off order and wording, the jumpmaster in the door, stand
   in the door posture, exit rate per man (seconds), how long a 16–18 man stick took to clear, men falling in the aisle,
   men held up or refused. 82nd Airborne / 505th PIR / C-47s on 6 June first; other WWII drops only to fill gaps.
2. **How it was taught**: what the WWII jump school and training films prescribed (commands, order, timing,
   "stand in the door" stance, the shuffle), and where the night of 5–6 June broke that order.
3. **How screen versions pace it** (described in your own words, no long quotes): at least three of Band of Brothers
   ep. 2 "Day of Days", The Longest Day, and the airborne openings of Medal of Honor: Airborne, Brothers in Arms: Road
   to Hill 30 or Call of Duty. For each: total screen time red→jump, which beats they keep, cut or stretch, what they
   show of the men (close-ups vs the whole stick), and the one thing that makes it land.
4. **Our 64 s, re-timed**: a proposed beat table for 200–264 s and the exits after, with times and what the men
   should be doing at each moment, and **≤ 10 lines "change our numbers"**: e.g. is 0.85 s between exits right, is
   `PITCH` 0.40 m right for loaded men, should standing up take longer, how long the jumpmaster stands in the door.
   Mark each number as *real*, *film* or *your judgement*.

## Allowed files
- `reference/red-light-pacing.md`

## Read first (don't change)
- `src/scene/director.js` (the story beats), `src/scene/stick-moves.js` (timings), `reference/motion-notes.md`
  (SCOUT-004: stand-up, hook-up, check, shuffle; don't repeat it, build on it), `reference/kit-dossier.md`,
  `PLAN.md` "Crew plan" §6 (C3).

## Done when
- All four sections filled; every real timing has a source link (veterans' accounts, unit histories, US Army field
  manuals or training films on archive.org / NARA, reputable histories); ≥ 6 distinct sources.
- Quotes are short (under 15 words) and rare; everything else in your own words.
- `node tools/check.mjs SCOUT-005` prints PASS (or say node is missing), branch pushed, ≤ 5 lines of notes.

# QA-001 — Ride the whole story and report every visible fault

**For:** Scout (testing, no code) · **Branch:** `scout/qa-001` · Follow `AGENTS.md` ("Scout" section).

## Why
Several helpers are changing the ride at once (shadows, the wing, the formation, flak, textures). Claude reviews
each change in six fixed shots, which miss things that only show **in motion or at other moments**: a part poking
through a wall, a flicker, a pop, a white-out. You're the test pilot: ride it end to end, as a viewer would, and
write down everything that looks wrong. Don't fix anything.

## Your task
1. `git checkout main && git pull`, run `node tools/serve.mjs`, browser at **844×390**.
2. **Story ride:** open `http://localhost:8000/?story`, tap "board", and watch the whole ride (about 5 minutes) to
   the fade at the door. Take a screenshot about every 15 seconds, and **extra ones whenever something looks
   wrong**. Save to `review/QA-001/` as `mm-ss-short-name.jpg` (≤ 300 KB each).
3. **Second pass, looking around:** ride it again, this time dragging the view around (right side of the screen):
   look out both sides' windows, at the door, at the ceiling, at the men up close, and behind you.
4. **Free roam:** `http://localhost:8000/`: walk the aisle front to back with the left thumb, looking at walls,
   seats, men and windows.
5. **Report**, `qa/QA-001.md`, a table of faults, most serious first:

| # | Time (or place) | What's wrong | Where on screen | How bad (1 = ruins the moment, 2 = noticeable, 3 = nitpick) | Screenshot |
|---|---|---|---|---|---|

What to look for: things cutting through other things (men through seats, walls or each other; the wing or
engines through the cabin; anything floating); flicker or stripes on surfaces; things popping in or out;
the screen going white, black or flat grey; light where there should be dark (or leaking through walls); text
or buttons at wrong moments; motion that jerks; anything that looks broken or unfinished. Also note the
**fps / draws / tris** readout at 0:30, 2:45 (flak) and 3:35 (red light), and any errors in the browser console.
End with **the 5 things a first-time viewer would notice most**, in one short list.

## Allowed files
- `qa/QA-001.md` (new)
- `review/QA-001/*`

## Rules
- Report only what you see; don't guess at causes in code, and don't change any file outside the two above.
- `node tools/check.mjs QA-001` prints PASS, commit (`QA-001: …`), push, ≤ 5 lines of notes.

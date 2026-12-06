# NEON-048 — Crew schedule: each man's idle plus his own one-offs on his own timer (code only)

**Model:** Gemini 4 Neon · **Branch:** `neon/048-crew-schedule` (new, from `main`) · Follow `AGENTS.md`.
Runs **in parallel** with NEON-047 and NEON-049 (no shared files). **No Blender**, so a remote session can do it. If
`node` isn't available where you run, say so in your notes and push anyway: Claude runs the checks.

## Goal
With `?crew`, every man follows the Cast table in `PLAN.md`: his idle loop, and now and then one of **his own**
one-off moves (a glance, a buckle check, wiping his face), crossfaded in and back out with no snap, never in step
with anyone. Story moments trigger the rest: sleepers **jolt awake at the first big flak burst** (and stay awake),
Port 2 **crosses himself** when the red light comes on. The clips mostly don't exist yet (the C2b clip packs make them);
your code must run cleanly with whatever clips are there and pick up new ones with **no code change**.

## Your task
1. **`src/scene/crew-schedule.js`**: export `createSchedule(ctx, men, entries, rand)` → `{ update(dt) }`.
   - Per man: next one-off fires after a random wait **20–60 s** (seeded); picks one of his `oneOffs` whose clip
     exists in `entries`; skips silently if none exist.
   - Playing a one-off: `LoopOnce`, crossfade idle → one-off **0.3 s**, at the end crossfade back to the idle
     **0.4 s** (`clampWhenFinished`, then fade). Never two one-offs on one man at once. At most **3 men** in a one-off
     at the same time across the stick (keeps the cabin calm and the CPU cost flat).
   - **Story triggers** (read-only signals, same way `crew-layer.js` reads them): `wake` on the first jolt jump
     ≥ 0.5 after 135 s → men whose idle is `idle_sleep` play `once_wake_jolt`, then switch their idle to
     `idle_awake_after` (fallback `idle_nervous`) for the rest of the ride; `red` (jump light red) → Port 2 plays
     `once_cross_self`. A trigger clip that doesn't exist yet: just do the idle switch / nothing.
   - Readout: append ` · oneoffs n/m` (n playing now, m clips found out of the names used in `CAST`).
2. **`src/scene/crew.js`**: extend `CAST` entries with `oneOffs: [...]` using **exactly these clip names** (the clip
   packs will produce them; this list is the contract):
   Port 1 `once_glance_door, once_check_buckle` · Port 2 `once_cross_self` (red only) · Port 3 `once_lean_word` ·
   Port 4 `once_nod_reply, once_helmet_adjust` · Port 5 / Starboard 5 `once_wake_jolt` (trigger only) ·
   Port 6 `once_wipe_face, once_tug_strap` · Port 7 `once_look_boots` · Port 8 `once_wipe_mouth` ·
   Port 9 `once_check_buckle, once_look_lights` · Jumpmaster `once_check_watch` · Starboard 1 `once_pat_pockets,
   once_glance_you` · Starboard 2 `once_lean_word` · Starboard 3 `once_nod_reply` · Starboard 7 `once_wipe_face,
   once_helmet_adjust` · Starboard 9 `once_look_lights`. (Chocolate hand-off and the cigarette moves come later.)
   Then create the schedule after the men are built and call its `update(dt)` each frame. Keep the near/far rule:
   far men's mixers still update every 2nd frame. Don't change anything else in `crew.js`; keep it under 15 KB.
3. Test with the clips that exist: add a `&oneoffs=fast` flag (waits 3–8 s instead of 20–60 s) so the shots can show
   it. With only `idle_nervous` on main, borrow `move_hook_up` as a stand-in one-off **only when**
   `&oneoffs=fast&stand_in` is set, to prove the crossfade (a seated man raising his arm is fine for the test).

## Allowed files
- `src/scene/crew-schedule.js`
- `src/scene/crew.js`
- `review/NEON-048/*`

## Read first (don't change)
- `src/scene/crew-layer.js` (signals, flinch timing), `src/scene/anim-lab.js` (how the lab crossfades),
  `assets/men/anims/clips.json`, `PLAN.md` "Cast" and "Crew plan" §3 (budget), `reference/motion-notes.md`.

## Budget (phone)
No new draw calls. Men JS stays ≤ **1.0 ms** total on the readout (`crew 19 · near 6 · js x.xx ms`).

## Look at it
`node tools/serve.mjs`, browser at 844×390. Save to `review/NEON-048/`:
1. `fast-1.jpg`, `fast-2.jpg` (2 s apart): `/?story&t=60&crew&oneoffs=fast&stand_in&cam=0.1,-1.6,1.9,-0.12`
   (some men mid one-off, never more than 3, no snap).
2. `normal.jpg`: `/?story&t=60&crew` (looks as on main; readout shows `oneoffs 0/…`).
3. `wake.jpg`: `/?story&t=135&crew` a few seconds after the first big burst (no errors with the clip missing).

## Done when
- One-offs crossfade in and out with no snap; at most 3 at once; triggers fire once; missing clips never error.
- Without `&oneoffs=fast` the ride looks as today until clip packs land. JS within budget. No page errors.
- `node tools/check.mjs NEON-048` prints PASS (or say node is missing), `SELF-CHECK.md` saved, branch pushed,
  ≤ 5 lines of notes.

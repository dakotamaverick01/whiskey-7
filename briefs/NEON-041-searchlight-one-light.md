# NEON-041 — Searchlight: keep the haunting window sweep, remove the "alien scan"

**Branch:** `neon/041-searchlight` (new, from `main`) · Follow `AGENTS.md`. **Model:** Gemini 4 Neon.
Runs alongside NEON-025b, 022b and 042 (no shared files).

## Goal
When a searchlight passes, the owner sees **two different lightings take turns** (his r20 note):
- one **sweeps through the windows**, haunting and realistic: **keep it exactly as it is**;
- the other is a **dull white scan of the whole cabin, "like being scanned by aliens"**: remove it, or replace it
  with light that only lands where the window shafts land.
After this pass a searchlight pass should read as **one** thing: cold shafts through the windows, patches sliding
over the men and floor on that side, the rest of the cabin staying dark.

## Why (what's in the code)
A searchlight pass is one `flash` of type `searchlight` in `src/scene/lighting.js` (`triggerFlash`,
`updateBlackoutFlash`, ~lines 270–360). It does three things at once:
1. **Window shafts** in `src/scene/beams.js` (~line 223 on), driven by `ctx.lighting.searchlight` (`side`, `z`,
   `strength`). This is the good one.
2. **The jump spot is borrowed** while the jump light is off: moved to the window side at height 1.18 and aimed
   across the cabin, coloured `SEARCH_COLOR`, sliding front to back. A wide spot (60° cone) across the whole cabin.
3. **Whole-cabin boosts** from `looks.js` `flash.searchlight`: moon ×1.5, door fill ×1.7, hemi tint/boost, glass,
   door, fog and background colours. These lift the entire cabin evenly.
Likely the "alien scan" is 2 + 3 (flat, even, everywhere). Confirm by switching each off before deciding.

## Your task
1. **Find the culprit.** In the browser, catch a searchlight pass (`?story&t=150`, look aft; passes come every
   few seconds in flak). Try: whole-cabin boosts off; borrowed spot off; both off. Screenshot each at the same
   moment of a pass. Say in your notes which one is the "scan".
2. **Fix it.** Default plan: whole-cabin boosts for the searchlight **off or near off** (≤ 15% of today), and the
   borrowed spot made **narrow and window-shaped** (cone ≤ 25°, aimed down and across from the active window so
   it puts a moving cold **patch** on the opposite seats and floor, sharp falloff), or removed if the patch can't
   be made to read. Flak flashes are **not** part of this job: leave `flash.flak` and the flak envelope alone.
3. **Keep the sweep.** The window shafts in `beams.js` must look the same or better. Only touch `beams.js` if the
   patch from step 2 needs to stay in step with the shaft (same `z`, same side).

## Allowed files
- `src/scene/lighting.js`
- `src/scene/looks.js`
- `src/scene/beams.js`
- `review/NEON-041/*`

## Read first (don't change)
- `src/scene/shadows.js`: the jump spot casts shadows at red/green only; keep it that way (no new shadow casters).
- `PLAN.md`, "Performance plan": the cabin is right at the phone's limit in flak. **This job must not add cost.**

## Budget (phone)
**+0 draw calls, +0 lights, +0 shadow maps, +0 full-screen passes.** Each `.js` file under 15 KB.

## Look at it
Browser 844×390. Save to `review/NEON-041/`:
1. `before-pass.jpg` and `after-pass.jpg`: `?story&t=150`, mid-pass, looking aft (same moment if you can).
2. `culprit-boosts-off.jpg`, `culprit-spot-off.jpg` (step 1).
3. `after-pass-side.jpg`: `?story&t=150&cam=0.25,0.4,1.57,-0.15` mid-pass (across at the port bench).
4. The six trailer shots (`tools/shoot.mjs`, `TRAILER`) as `trailer/t1…t6.jpg`. t4 (flak) is the one that matters;
   the others must not change.

## Done when
- A searchlight pass shows window shafts plus at most a moving patch on the far side; **no even white lift of the
  whole cabin** (compare `before-pass` / `after-pass`).
- Flak flashes look the same as before; t1–t3, t5, t6 unchanged.
- `node tools/check.mjs NEON-041` prints PASS; branch pushed; notes include the **self-check** (see `AGENTS.md`).

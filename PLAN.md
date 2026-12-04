# Whiskey 7 — Plan

**Live link:** https://dakotamaverick01.github.io/whiskey-7/ · **Review page:** https://claude.ai/artifact/Pc5h9NwVJH5R9fZH3Ra3NR
**Finish line:** a public link that runs smoothly on the owner's iPhone: about 5 minutes riding in
Whiskey 7's cabin with the stick, from the Channel crossing through the flak to the green
light, ending as you go out the door. When it does that, it's done, polished or not.

## Status — updated 4 Dec 2026
- **Stage:** 1, Setup. Repo, live link, plan and review page are up. Blockout cabin with
  joystick + look controls and an fps readout is live.
- **Out with helpers:** NEON-001 (three look presets) · GROK-001 (cabin + night references)
- **Waiting on the owner:** test the live link on the iPhone and note the fps line + iPhone model on
  the review page; run NEON-001 and GROK-001.
- **Next:** review NEON-001 → the owner picks a look → close stage 1 → write stage 2 briefs.

## Decisions
| Date | Decision |
| --- | --- |
| 4 Dec | Look: moody realism (dark, lit by moon, red jump light and flak). Exact preset picked from NEON-001. |
| 4 Dec | Tech: Three.js from a CDN, plain files, no build step, GitHub Pages. |
| 4 Dec | Movement: left-thumb joystick to walk, right-thumb drag to look. |
| 4 Dec | Ends at the door (canopy crack, fade to black). The descent over Sainte-Mère-Église is parked. |
| 4 Dec | ~5 minutes long, not 10. |
| 4 Dec | Helpers early and often: Claude leads and reviews, Neon builds, Grok researches (see Workflow). |

## Stages
Each stage ends with something on the phone. Don't start the next one until the current one is done.
1. **Setup + look.** Repo, live link, plan, review page, blockout, controls. *Done when* the look is picked from NEON-001 and the references from GROK-001 are in.
2. **The cabin + stand-ins.** Real C-47 interior (benches, ribs, door, jump lights, anchor line, bulkhead) **plus 18 plain stand-in figures**. *Done when* the owner's iPhone holds the budget with all of it.
3. **The night outside.** Moonlit sea and coast, cloud banks, formation C-47s with lights, engine drone and vibration.
4. **The stick.** The stand-ins become paratroopers with idle motion; jumpmaster; a few lines.
5. **The run-in.** Flak, tracers, searchlights, the plane bucks; red light; stand up, hook up, sound off.
6. **The jump.** Green light, the stick shuffles out, you step out, canopy crack, fade. Then ship it.

## Phone budget (checked on the iPhone every stage)
fps ≥ 50 typical and ≥ 30 worst · draw calls ≤ 150 · triangles ≤ 300k · total download ≤ 15 MB · each JS file ≤ 15 KB.
iPhone model: _(The owner to fill in)_ · Last measured: _(not yet)_

## Workflow
- **Claude (chief of staff):** plans, writes one brief per task in `briefs/`, reviews, merges, keeps this plan current, and is **accountable for everything that lands on `main`**. Repairs: by default fixes go back to the helper as a numbered list (it spends its usage, not Claude's). Claude repairs directly when that's quicker than another round, when the problem is in the foundation (core code, module contract, performance), or after two rounds. Every Claude repair is logged below, so we learn which tasks are worth delegating.
- **Neon:** builds. One brief at a time, only the files it lists, on its own branch; must pass `node tools/check.mjs <ID>` and hand back screenshots and fps numbers. Rules: `AGENTS.md`.
- **Grok:** research and second opinions. Writes `reference/*.md`, no code.
- **The owner:** pastes briefs to Neon/Grok ("Do briefs/NEON-001 in github.com/dakotamaverick01/whiskey-7, following AGENTS.md"), tests on the iPhone, notes go in the review page.
- Neon and Grok can run at the same time; two Neon tasks can too if their allowed files don't overlap.
- Anything new ("let's also add…") goes in *Parked* below and gets decided the next day, not mid-stage.

## Helper log (does delegating pay off?)
| Task | Who | Rounds | Claude repairs | Result |
| --- | --- | --- | --- | --- |
| NEON-001 looks | Neon | – | – | out |
| GROK-001 references | Grok | – | – | out |

## Parked
- Parachute descent over Sainte-Mère-Église (possible stage 7 after shipping).
- Tilt-the-phone-to-look option.

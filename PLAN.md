# Whiskey 7 — Plan

**Live link:** https://dakotamaverick01.github.io/whiskey-7/ · **Review page:** https://claude.ai/artifact/Pc5h9NwVJH5R9fZH3Ra3NR (the owner's hub. **One** card: what to test right now (db doc `focus/current`: id, title, link, lookFor list) and **one** note box, saved to `feedback/<focus id>`. Below it: quick links and the helper-job list (`jobs`). Claude reads `feedback/` at the start of each session, sets a new `focus/current` when the thing to test changes, and keeps `jobs` current whenever a brief is written, sent or merged.)
**Finish line:** a public link that runs smoothly on the owner's iPhone: about 5 minutes riding in
Whiskey 7's cabin with the stick, from the Channel crossing through the flak to the green
light, ending as you go out the door. When it does that, it's done, polished or not.

## Status — updated 4 Dec 2026 (overnight)
- **Stage 1: done except your pick of look.** Neon's three looks are in (Neon's reply was cut
  off; Claude finished it). Grok's references are in `reference/cabin-and-night.md`.
- **Stage 2: built, waiting on your iPhone check.** Real C-47 proportions from Grok's numbers,
  an open jump door with the night outside, 24 bucket seats, ribs, stringers, jump light box,
  centreline anchor cable, windows, cockpit door with light leaking round it. The stick sits on
  the real seats; front seats hold equipment bundles; the starboard seat opposite the door is yours.
  Start: front of the aisle looking aft. Cost: ~16 draw calls, ~20k triangles.
- **Pulled forward from stage 3 (Claude's lane, no overlap with Neon):** the aircraft now rolls,
  bobs and vibrates (`?still` turns it off), and there is live engine drone and door slipstream
  sound (no audio files; mute button top-right).
- **The whole ride, roughly, is now watchable: add `?story` to the link.** ~4½ minutes: title
  card, the crossing (moonlight look), cloud, flak (blackout look with flashes and jolts), red
  light (red look) and the jump commands as captions, sound-off, green light, walk to the door,
  fade to an end card. The looks turned out to be the story's three acts.
- **Morning pass (stages 5–6 mechanics, rough):** on "Stand up!" the stick rises and forms one
  line in the aisle facing the door; on "Go!" they go out one by one and you, the 20th man,
  follow them to the door. Three tap jobs: hook up, check the man in front, and start the
  sound-off ("Twenty OK!"). Flak thumps in the sound. Still stand-in box men; NEON-003 now asks
  for both poses. NEON-004 (flak, tracers, searchlights outside) is written and queued after NEON-002.
- **NEON-002 merged:** moonlit sea with a glitter path, drifting cloud, and eight C-47s in formation with blue lights and exhaust glow, seen through the door and windows.
- **NEON-003 merged:** proper paratroopers, seated (helmet with netting, Mae West, reserve, Griswold bag between the knees) and standing hooked up, right hand on the static line.
- **NEON-004 merged:** flak bursts with drifting smoke, tracer streams and sweeping searchlights outside during the flak act.
- **GROK-002 filed** (`reference/views-and-stick.md`): formation now trails behind us (Whiskey 7 led its serial); moon lowered to ~22°.
- **Out with helpers:** nothing. Next briefs wait for the owner's notes on the full ride.
- **Waiting on the owner:** iPhone model + fps on the new cabin; pick a look (A/B/C, or "A but…");
  is the motion pleasant or queasy; does the sound work with the ringer off; paste the three briefs.
- **Next:** The owner plays the full ride and writes one note on the review page; Claude turns it into the next round of briefs. (Older:) wire in NEON-002 and NEON-003 → close stage 2 and 3 → stage 5 run-in.

## Decisions
| Date | Decision |
| --- | --- |
| 4 Dec | Look: moody realism (dark, lit by moon, red jump light and flak). Exact preset picked from NEON-001. |
| 4 Dec | Tech: Three.js from a CDN, plain files, no build step, GitHub Pages. |
| 4 Dec | Movement: left-thumb joystick to walk, right-thumb drag to look. |
| 4 Dec | Ends at the door (canopy crack, fade to black). The descent over Sainte-Mère-Église is parked. |
| 4 Dec | ~5 minutes long, not 10. |
| 4 Dec | Helpers early and often: Claude leads and reviews, Neon builds, Grok researches (see Workflow). |
| 4 Dec | Neon has no repo access: briefs are self-contained paste-in prompts; Claude commits Neon's files. |
| 4 Dec | Stand-in stick pulled forward into stage 1 while helpers work (lighting files untouched). |
| 4 Dec | Story skeleton (`director.js`, `?story`) built overnight as the backbone for stages 5–6; content still to come. |

## Stages
Each stage ends with something on the phone. Don't start the next one until the current one is done.
1. **Setup + look.** Repo, live link, plan, review page, blockout, controls. *Done when* the look is picked from NEON-001 and the references from GROK-001 are in.
2. **The cabin + stand-ins.** Real C-47 interior (benches, ribs, door, jump lights, anchor line, bulkhead) **plus 18 plain stand-in figures** (stand-ins already in, 4 Dec). *Done when* the owner's iPhone holds the budget with all of it.
3. **The night outside.** Moonlit sea and coast, cloud banks, formation C-47s with lights, engine drone and vibration.
4. **The stick.** The stand-ins become paratroopers with idle motion; jumpmaster; a few lines.
5. **The run-in.** Flak, tracers, searchlights, the plane bucks; red light; stand up, hook up, sound off.
6. **The jump.** Green light, the stick shuffles out, you step out, canopy crack, fade. Then ship it.

## Phone budget (checked on the iPhone every stage)
fps ≥ 50 typical and ≥ 30 worst · draw calls ≤ 150 · triangles ≤ 300k · total download ≤ 15 MB · each JS file ≤ 15 KB.
iPhone model: _(The owner to fill in)_

| Date | Build | iPhone fps | Draws / tris (start view) |
| --- | --- | --- | --- |
| 4 Dec | Blockout cabin | steady 59–60 | 21 / 3.5k |
| 4 Dec | + stand-in stick (19 figures) | _(to check)_ | 22 / 9.7k |
| 4 Dec | Stage 2 cabin + stick + motion + sound | _(to check)_ | 15 / 19.9k |

## Workflow
- **Sessions stay short.** When a chat gets long enough to waste usage (roughly: a stage or two of work, lots of screenshots, or hours of back-and-forth), Claude says so and gives the owner a ready-to-paste prompt for a new chat that starts from this plan.
- **Claude (chief of staff):** plans, writes one brief per task in `briefs/`, checks, commits,
  keeps this plan current, and is **accountable for everything that lands on `main`**. Repairs:
  by default fixes go back to the helper as a numbered list in a follow-up prompt (it spends its
  usage, not Claude's). Claude repairs directly when that's quicker than another round, when the
  problem is in the foundation (core code, module contract, performance), or after two rounds.
  Every Claude repair is logged below.
- **Neon (Google AI Studio on the owner's phone, no repo access):** builds. Each brief is a
  **self-contained prompt**: everything Neon needs is pasted in, including current code. Neon
  replies with complete files. Rules and Claude's prompt checklist: `AGENTS.md`.
- **Grok:** research and second opinions. Writes `reference/*.md`, no code. Same paste-in route
  if it can't reach the repo.
- **The owner:** the courier and the tester.
  1. Open the brief's raw link (Claude gives it), select all, copy, paste into a new AI Studio chat.
  2. Copy Neon's whole reply, paste it to Claude: "Neon's reply to NEON-001".
  3. Claude checks it (`tools/check.mjs`), screenshots it (`tools/shoot.mjs`), commits and
     merges, or sends a follow-up prompt. The owner tests the live link on the iPhone and notes go
     in the review page.
- Neon and Grok can run at the same time; two Neon tasks can too if their allowed files don't overlap.
- Anything new ("let's also add…") goes in *Parked* below and gets decided the next day, not mid-stage.

## Helper log (does delegating pay off?)
| Task | Who | Rounds | Claude repairs | Result |
| --- | --- | --- | --- | --- |
| NEON-001 looks | Neon | 1 | **Yes:** reply cut off mid-`lighting.js`, no `looks.js`. Claude finished both (~150 lines), then retuned the looks for the new cabin. Lesson: briefs now ask Neon to stop at a clean point and say CONTINUE NEXT. | merged 4 Dec |
| GROK-001 references | Grok | 1 | none (review note added: modern-manual commands, vague photo links) | merged 4 Dec |
| NEON-002 outside | Neon | 1 (2nd chat; 1st got NEON-001 by mistake) | Minor: split the 29 KB file into four files under 15 KB, registered the module. Code itself unchanged. Excellent work: +4 draw calls, ~6k triangles. | merged 4 Dec |
| NEON-003 trooper figure (seated + standing) | Neon | 1 | Minor: wired both poses into `stick.js` (old box men kept behind `?boxmen`). Code unchanged. ~1,500 triangles per pose vs 1,200 asked; accepted (scene total ~61k of 300k). | merged 4 Dec |
| NEON-004 flak outside | Neon | 1 | none: registered the module only. 14.8 KB, +3 draw calls. Bursts, smoke, tracers and sweeping searchlights all work with the story's hooks. | merged 4 Dec |
| GROK-002 views & stick | Grok | 1 | none. Led to two fixes by Claude: formation moved behind us (W7 led its serial), moon lowered to ~22°. | merged 4 Dec |
| Stand-in stick | Claude | – | – | done 4 Dec (pulled forward, not delegated) |

## Parked
- Parachute descent over Sainte-Mère-Église (possible stage 7 after shipping).
- Tilt-the-phone-to-look option.
- You can walk through the seated men's boots (they reach into the aisle, as in the real plane).
  Narrow the walk area or add simple collision in stage 2 or 4.

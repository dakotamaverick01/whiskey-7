# SCOUT-004 — Motion notes: how real men moved, timed, for the clip packs

**Model:** Gemini 4 Hydrogen (Scout) · **Branch:** `scout/004-motion-notes` · Follow `AGENTS.md` (Scout section).
Research and writing only: no code, nothing under `src/` or `tools/`, no downloads of films or images.

## Goal
Neon is about to make ~15 short animation clips for the 19 men (PLAN.md "Cast"). Keyframes typed from Python look
stiff unless they follow real timing. Give Neon **numbers and key poses** for each behaviour, so every clip moves
like a real, heavily loaded, frightened young man.

## Your task
Write `reference/motion-notes.md`. One short section per behaviour below, each with:
- **Timing**: seconds per cycle or per move, rhythm (e.g. knee bounce in beats per second, irregular how?), pauses.
- **Key poses** (3–5): where head, spine, hands and feet are, in plain angles (head down ~30°, hands on the reserve
  at chest height…). Seated men: seat ~0.47 m high, ~40 kg of kit, chest reserve, legs bag, Mae West.
- **What makes it read at 2–3 m** in a dim cabin (the one or two things the eye catches).
- **Base clip**: which UAL1/UAL2 clip from `reference/animation-sources.md` could start it, or "scripted".
- **Source** links (public-domain footage such as US Army Signal Corps / NARA / archive.org D-Day loading and
  in-flight films, veterans' accounts, studies on fidgeting, breathing or sit-to-stand timing).

Behaviours (seated unless noted): nervous knee bounce · chewing gum · praying with a rosary · praying hands clasped ·
dozing slumped forward on the reserve · dozing head back against the wall · waking with a jolt · smoking (drag,
exhale, ember) · eating a chocolate bar, breaking off and handing a piece across the aisle · staring out of the far
windows · checking a buckle · adjusting the helmet / chin strap · wiping the face · leaning over to say a word and
the nod back · queasy swallowing · **standing up under the load** · **hooking up to the cable** · **equipment check
(hand on the shoulder of the man in front, sound-off)** · **the shuffle to the door**.
End with a 10-line "rules of thumb" list (e.g. anticipation before every big move, nothing perfectly still).

## Allowed files
- `reference/motion-notes.md`

## Read first (don't change)
- `PLAN.md` "Crew plan" and "Cast", `reference/kit-dossier.md`, `reference/animation-sources.md`

## Done when
- Every behaviour above has timing, key poses, the read-at-distance note, a base clip (or "scripted") and ≥ 1 source.
- `node tools/check.mjs SCOUT-004` prints PASS, branch pushed, ≤ 5 lines of notes.

# NEON-028 — Clouds: a dark deck far below, and one fog bank we fly through

**Model:** Gemini 4 Neon · **Branch:** `neon/028-clouds` · Follow `AGENTS.md`.

## Goal
Out of the windows and the door, the night sky stops looking like dusk. Most of the ride you see **no cloud near the
plane**: moon, stars, the formation's lights, and far below a **flat, broken cloud deck** catching a little cold
moonlight on its tops, with gaps showing the black sea or land. Then, at **1:45** (the director's
"Cloud. The formation loosens."), we **fly into a bank**: in a few seconds the windows go milky grey, the formation
planes and their lights fade out, the moon becomes a dim smear; ~20 s later we come out the other side and the
formation reappears, a bit more spread out. This really happened to the 505th's serials over the Cotentin.

## Why
The owner, r11: "The clouds are distracting and need serious attention. They're the biggest point of failure in the
project at this point." Claude's look (5 Dec): today's puffs (`src/scene/outside-clouds.js`, NEON-017) sit right
beside our wing, are lit like dusk (too bright, warm-grey), and read as smeared soft swirls at window distance.
The owner chose (5 Dec): **remove the puffs, far deck + one fog bank.** Not volumetric clouds (the phone is at its limit).

## Your task (a pack of 3)
1. **Remove the near puffs** (the banks and mist veil that sit at our altitude). Nothing cloud-like within ~600 m of
   the plane except during the bank (item 3).
2. **The deck below.** A broken layer ~300–600 m below the plane, wide enough to reach the horizon from the door:
   flat-topped, dark blue-grey, only the tops facing the moon slightly lit (cold, low, never brighter than the
   moonlit sea is now), soft edges, irregular gaps (30–50 % open) through which the sea/land shows. It must thin out
   and end before the coast crossing (~2:08) so the land and the flak stay clear. One draw call ideally (a big plane
   or a few with a noise shader is fine; keep it cheap: phone GPU is the limit).
3. **The fog bank, 1:45 → ~2:05** (`ctx` story time; look how `director.js` cues and `flak.js` reads story time).
   In over ~3 s, out over ~4 s. While inside: a grey mist around the plane (e.g. a camera-centred shell or a fog
   term in the outside shaders) so the windows and door show flat milky grey with slow drifting density; the
   formation and its lights fade to invisible (they're in `outside-formation.js`: fade via its existing uniforms or
   opacity, don't rebuild it); moon dims. On exit the formation fades back in. The cabin itself is **not** fogged.

## Allowed files
- `src/scene/outside-clouds.js`, `src/scene/outside.js`, `src/scene/outside-formation.js` (a fade hook only)
- `review/NEON-028/*`

## Read first (don't change)
- `src/scene/director.js` (timeline), `src/scene/outside-shared.js`, `src/core/post.js` (bloom: keep mist below
  the bloom threshold), PLAN.md "Phone budget".

## Budget (phone)
**Cost ticket (new rule):** no more GPU work than today's clouds. Draw calls equal or fewer; no extra full-screen
pass; no raymarching. Each `.js` file under 15 KB.

## Look at it
`node tools/serve.mjs`, 844×390. Camera at the open door looking out: `cam=-0.85,3.3,1.57,-0.05` (adjust the yaw if
it faces the cabin; say which you used). Save to `review/NEON-028/`:
1. `deck-60.jpg`: `?story&t=60&cam=…` (deck below, no near puffs)
2. `deck-95.jpg`: `?story&t=95&cam=…`
3. `bank-in.jpg`: `t=110` (inside the bank)
4. `bank-out.jpg`: `t=125` (formation back)
5. `coast.jpg`: `t=135` (deck gone, land and flak clear)
6. the six trailer shots (`node tools/shoot.mjs . /tmp/x trailer`) as `t1.jpg`…`t6.jpg`.

## Done when
- Shots 1–2 read as night: dark, cold, nothing smeary next to the wing. Shot 3 is milky grey with no formation;
  shot 4 has the formation back. Shot 5 shows no cloud over the land.
- `node tools/check.mjs NEON-028` prints PASS, branch pushed, ≤ 5 lines of notes with draws/tris at t=60 and t=110.

# NEON-017 — The formation and the clouds at trailer quality

**Branch:** `neon/017-formation-clouds` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).
Runs **at the same time as NEON-015, 016 and 018**: stay inside your allowed files.

## Goal
Out of the door and the rear windows, the **other C-47s of the serial** look like real aircraft hanging in
the moonlight: proper silhouettes, a cold sheen along their backs, invasion stripes catching light, formation
lights and engine exhausts that **glow** (bloom is on now), and they shift slightly in the air as they fly.
The **cloud banks** look like real cloud, not flat sheets: soft, lumpy, lit silver on the moon side and dark
underneath, and the planes fly in and out of thin cloud. This is the shot every D-Day film opens with.

## Why
Built in NEON-002 when the budget was tiny: `outside-formation.js` uses eight low-poly hulls (one draw call)
with small light dots; `outside-clouds.js` is instanced flat sprites. Next to the new film look they read
like a model kit on a painted backdrop. The budget is now much larger (PLAN.md, "Phone budget").

## Your task (a pack of 3)
1. **Better aircraft.** Rebuild the C-47 shape in `outside-formation.js`: the round nose and stepped
   cockpit glazing, a fuselage that tapers to the tail, the tall rounded fin, tailplane, wings with
   dihedral and nacelles, invasion stripes on wings and rear fuselage. About **4–6k triangles per plane**,
   still all hulls in one draw call (merged or instanced). Moonlit material: dark olive drab, a faint
   specular streak along the top, slightly lighter edges against the sky.
2. **Lights and motion.** Formation lights (dim blue) and exhaust glows (orange-blue) bright enough at the
   core to bloom with grade 1 (threshold in `src/core/post.js`), tiny so they read as points. Each plane drifts
   slightly in position and roll (slow, different per plane), and holds station loosely, as real formations
   did. They stay **behind us** (Whiskey 7 led its serial; see `reference/views-and-stick.md`).
3. **Clouds.** In `outside-clouds.js` (and `buildCloudTexture` in `outside-shared.js`): soft, lumpy banks
   built from several layered, overlapping puffs with a lit silver edge facing the moon and darker
   bellies, fading softly where they meet. A thin layer the formation passes through (planes fade in and out,
   like flying through mist). No hard sprite edges, no visible repetition, no flicker as it scrolls.

## Allowed files
- `src/scene/outside-formation.js` (split into `outside-formation-ship.js` if it passes 15 KB)
- `src/scene/outside-clouds.js`
- `src/scene/outside-shared.js` (only `buildCloudTexture`, and new helpers you need)
- `review/NEON-017/*` (your screenshots)

## Read first (don't change)
- `src/scene/outside.js`: how these are built and updated (you can't change it; keep `buildFormation` and
  `buildClouds` returning the same things: `hullMesh`, `lightMesh`, `mesh`, `update`).
- `reference/views-and-stick.md`, `reference/cabin-and-night.md`: formation layout, moon height, cloud.

## Budget (phone)
Current: up to 42 draw calls, ~218k triangles. Allowed: **+2 draw calls, +45k triangles**, cloud textures
up to 1024×1024. Each `.js` file under 15 KB. Clouds are see-through and can fill the screen: keep overdraw
low (few large layers, not many small ones).

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Wait about 5 s after "board". Save to `review/NEON-017/`:
1. `door-formation.jpg`: `/?story&t=60&cam=-0.2,2.6,2.05,0.02` (at the door, looking out and back)
2. `t3_coast.jpg`: `/?story&t=128&cam=0.25,0.4,1.57,-0.15`
3. `cloud.jpg`: `/?story&t=103&cam=-0.2,2.6,2.05,0.02` (in the cloud at 1:43)
4. `t6_door.jpg`: `/?story&t=272`

If the door view doesn't show the planes, find one that does and write the `?cam=` in your notes.

## Done when
- The planes read as C-47s at a glance (nose, fin, stripes) with glowing lights; clouds read as soft volumes
  lit by the moon. Both clearly better than `main` in the same shots.
- `node tools/check.mjs NEON-017` prints PASS, branch pushed, ≤ 5 lines of notes.

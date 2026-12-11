# Whiskey 7 — Plan

**Live link:** https://dakotamaverick01.github.io/whiskey-7/ · **Review page:** https://claude.ai/artifact/Pc5h9NwVJH5R9fZH3Ra3NR (the owner's hub. **One** card: what to test right now (db doc `focus/current`: id, title, link, lookFor list) and **one** note box, saved to `feedback/<focus id>`. Below it: quick links and the helper-job list (`jobs`). Claude reads `feedback/` at the start of each session, sets a new `focus/current` when the thing to test changes, and keeps `jobs` current whenever a brief is written, sent or merged. Each job doc has **`state`**: `pushed` (finished, waiting for Claude), `running`, `todo` (start now), `waiting` (don't start yet) or `done` (page shows the last 3; delete older ones), **`say`** = the exact line the owner pastes, plus `who` = the model to use and a `status` line naming which chat reviews it. The page groups jobs by state. **Both chats must set `state` on every job write.**)
**Finish line:** a public link that runs smoothly on the owner's iPhone: about 5 minutes riding in
Whiskey 7's cabin with the stick, from the Channel crossing through the flak to the green
light, ending as you go out the door. **Visual bar (from 5 Dec): it should look like a AAA game trailer**,
on the same ride and the same scope. Smooth on the iPhone stays non-negotiable.

## Right now (overwrite every reply; a new chat resumes from here)
- **01:10 Publishing prep.** GoatCounter added (`index.html`, dashboard whiskey7.goatcounter.com, no cookies).
  **History clean (the owner asked):** 7 commits (5–6 Dec, from the owner's Mac) carry his full name + Mac-hostname email as
  author. Rewrote them with `git filter-repo --mailmap` to `dakotamaverick01 <331769427+…@users.noreply.github.com>`,
  but the session's git proxy refused the force-push (HTTP 403, policy) → **the owner runs it from his Mac** (commands in
  chat 29); then everyone re-clones / `git fetch && git reset --hard origin/main`. Future commits from his Mac: repo-local
  `git config user.name/user.email` set to the handle + noreply address. Files themselves: no surname, address, work,
  phone or email anywhere (checked); "the owner" (first name) is used throughout.
- **00:05 FLICKER FIXED? (The owner: `&post=0` link was clean → the bloom/film path).** Formation ship hull, prop discs and
  lights now clamp their output under the bloom threshold (hull/props ≤ 0.27, lights ≤ 0.29; thresholds 0.30–0.34),
  so the half-res bloom no longer sparkles on small moving highlights; ships still read (stripes visible in cruise).
  Stamp 1211-0003. **Next:** The owner confirms on `?v=1211-0003` at the door; then the ship check (full ride + ridetest)
  and posting. This chat is long: start a new one from here.
- **00:05 Flicker round 5 (the owner: "better, still noticeable").** Formation light sprites peaked at ~5.7 HDR → sparkle
  in the half-res bloom as they move sub-pixel; core ×1.35 → ×0.72. Headless ship-region shimmer now 8.1 vs film-grain
  background 7.4 (was 9.0, peak 36 → 24): nothing left that headless can see. **Next if still visible:** The owner compares
  `?v=1210-2358` with the same + `&post=0` (no bloom/grain/MSAA path): if `post=0` is clean → bloom/grain on the ships
  (raise bloom threshold for outside or kill grain on small bright areas); if not → thin-wing edge aliasing (fatten
  wing trailing edges / fade far ships' edges). **This chat is long: next session starts from here.**
- **00:00 Flicker FOUND (the owner: only when looking at the other C-47s).** Frame-stepped capture at the door
  (`cam=-0.3,2.65,2.30,-0.04`, t=60) with a temporal high-pass map: the hot spot is NEON-060's **prop discs** (3-blade
  pattern spinning 28 rad/s = ~13 Hz pattern, strobing at 60 fps), then the ship's exhaust glow flicker (19–21 rad/s)
  and fine panel/hash/stripe detail. **Claude repair (`outside-formation.js`):** prop disc is a static soft disc;
  exhaust flicker slower and ±5–7 %; footprint (fwidth) antialiasing on panel grid, hash noise, stripe edges and the
  glazing glint. Ship-region shimmer max 36 → 26 (rest = film grain + thin wing edges). Rounds 1–3 (exit lines, wisps,
  rumble tremor) stay: harmless and each removed a real but smaller source.
- **23:52 Flicker, round 3 (the owner: "constant shimmer when most of the screen looks out of the door").** Over land at the
  door there's no cloud deck or wisp, so round 2 wasn't it. Constant + only outside = camera micro-jitter on
  high-frequency procedural detail (land fields/hedges, wing): NEON-056's `shake.js` adds a constant 6–9 Hz, 0.1°
  "rumble tremor" whenever motion intensity > 1 (flak and green), ~1.5 px of jitter. **Claude repair:** `RUMBLE_ROT = 0`
  (burst shakes kept). Confirm with the owner (`&noshake` should now look the same as without).
- **23:55 Flicker, round 2 (the owner: "just standing in the doorway, something about the view out", exit fix didn't help).**
  Suspect: NEON-060's close wisps: camera-facing billboards 6.5–11.5 m wide at x = ±2.8–6.4 m, i.e. ~1.7 m outside the
  open door; one passes every 12 s in cruise (more in the cloud) and sweeps the whole doorway view in a fraction of a
  second. Frame capture at the door, t=60: old build shows the brightness bump as one passes, new build none.
  **Claude repair (`outside-clouds.js`):** wisps at x = ±5.5–9.1 m and faded out within 5–9 m of the camera. If the owner
  still sees it: ask whether it's a flash every ~12 s (wisps) or a constant shimmer (then suspect the new cloud-deck
  shader's precision on the iPhone GPU: try `?off=`… or an A/B link without 060).
- **23:45 the owner: "screen flicker when you look out the door".** Frame-stepped capture of `?exittest`: dark ribbons and
  shapes whip across the lens: the trailing static lines (hook → door jamb → aft along the hull) and, in the test
  (men still exiting because headless time is slow), men dropping past; the camera's last pose also left the hull
  (`doorX − 0.56`). **Claude repair (`exit-cam.js`):** `start()` hides the static-line mesh; the lurch stops at the door
  plane (`doorX − 0.18`). Real flow starts the exit only when the stick is clear (`director.js`), so men shouldn't
  cross the view. If the owner still sees it, ask: during the exit look, or when standing at the door before it?
- **23:35 NEON-060 MERGED (formation + clouds), stamp 1210-2332. ALL FOUR SHIP-PASS BRIEFS MERGED.** check PASS, allowed
  files only; `outside-formation.js` 15.3 → 12.5 KB (+ `outside-formation-ship.js` 9.8 KB). Ships: rounded nose, glazing
  band, tall fin, dihedral, nacelles, invasion stripes, OD/grey, blue formation lights, prop discs (35.9k tris all 8);
  cloud deck domain-warped, close wisps in the cloud stretch; +1 draw typical, +2 with a wisp. Claude's check: 0 page
  errors at t=60/110/150. No repairs. **Also 23:00–23:25:** Claude made a 24 s silent promo clip (title → flak → red
  light/STAND UP → GO → end card; frame-stepped headless capture, `/home/claude/scripts/rec.mjs`) and 7 stills for
  The owner; outside shots predate 060. NEON-050 (Blender seated-idle pack): no branch on the remote (the owner said "050 done";
  most likely he meant 060) → still `waiting`.
  **Next:** The owner's full ride on the phone (plain link + `?story&crew&ridetest`; gate: cruise 60, flak-on locked 30;
  watch green with the standing Meshy stick, 448k tris). Then ship: post, video with sound recorded on the iPhone.
- **22:50 NEON-059 MERGED (green light to the door), stamp 1210-2247.** check PASS, allowed files only; `crew-stick.js`
  15.3 → 13.9 KB (exit in new `crew-exit.js`); men turn, brace on the door edges, step out through the opening; static
  lines pay out, snap and trail (1 draw, 532 tris); `exit-cam.js` = `ctx.exitCam.start()` (2.3 s look out of the door
  over the wing and fields + lurch), called by 057's `finish()`. Only conflict: the module lists in `main.js` (order now
  … director, exit-cam, shake, story-ui). Claude's check: 0 page errors on `?exittest` and the green light; motion not
  judgeable in stills (dark, slow headless) → the owner's phone. **Watch:** at green looking aft the readout shows 94 draws /
  448k tris with the Meshy stick (same before 059: it's the standing Meshy men, not this job) → the owner's ridetest decides;
  if green misses the 30 lock, fewer near men while standing.
- **22:40 FIX (the owner: "figures regressed"):** the `?v=` test link I gave had a query, so the default rewrite (empty query
  only) didn't fire → no story/crew → old stand-in figures. Now any link without a mode flag (story, crew, animlab,
  crowd, bench, free) becomes `?story&crew&perf=0&<rest>`, so `?v=…`, `fbclid`, `utm_…` all get the real ride.
- **22:30 NEON-057 MERGED (opening + end card + chapters), stamp 1210-2227.** check PASS, allowed files only. Title screen
  (headphones note, "Loading the stick…" until 19 men or 12 s, Free roam / About & credits), end card with live
  credits from `CREDITS.md` + Ride again (plain link) / Free roam, `?chapters`; `finish()` waits for `ctx.exitCam`
  (059). Claude's check: start screen loading → ready and portrait fit OK; end card verified on Neon's shots (headless
  clock too slow to reach it). Duplicate Man 1 credit row removed. **Also (22:25, the owner: "is there an engine on fire?"):**
  `outside-wing.js` exhaust flames grew long and orange with flak intensity and glowed through the front starboard
  window like a fire → now always cruise-sized, blue with a pale tip, dimmer; the wing glow no longer scales with flak.
  Note for future headless stills: the test server must send `.css` as text/css and wait for `#go` to enable.
- **22:20 NEON-058 MERGED (cabin sound bed).** check PASS, allowed files only (`sound.js`, new `sound-bed.js`).
  Neon's numbers: engines 206/213 Hz firing + 63/65 Hz prop, 81 % of energy in 100–400 Hz; red light −8 % rpm,
  −1.7 dB; door roar −14 dB at the bulkhead → −0.5 dB in the door, +3 dB at green; bed 29 nodes, 1 shared noise loop,
  flak peak 49 then back to 32; silent `<audio>` keep-alive + `audioSession.type='playback'` + resume on
  visibility/pageshow/statechange/tap. Claude's check: 0 page errors; context running; 32 nodes; rpm 1 → 0.92 at red;
  door −13.5 → −1.6 dB walking aft. No repairs. **Not judged:** the sound itself and iOS silent switch/lock (needs
  The owner's iPhone). Old brown-noise airframe rumble is gone (the 63 Hz prop thrum replaces it): listen for thinness.
- **21:55 SHIP PASS STARTED (session 29). The owner: "get this ready to ship", 4 Neon briefs, Meshy men default now.**
  **Claude did (stamp 1210-2154):** plain link = story + full Meshy stick (`index.html` rewrites an empty query to
  `?story&crew`; `?free` = free roam; `&oldmen` = code-built men; `meshy` defaults to `all` in `crew.js`);
  `ctx.story` read-only clock in `director.js` (t, lamp, greenAt, ended) for the sound bed and exit; Meshy men credited
  in `assets/CREDITS.md`. **Briefs (all `todo`, code-only, remote OK, can run in parallel; only shared file = one line
  each in `main.js` for 057 + 059, Claude resolves):** **NEON-057** opening screen (headphones, loading gate), end card
  with credits from CREDITS.md + Ride again, `?chapters` · **NEON-058** code-made cabin sound bed (engines 100–400 Hz
  for the speaker, airframe, door roar by distance, follows the story, silent switch + lock resume) ·
  **NEON-059** green light to the door (split `crew-stick.js`, men turn/brace/leave through the door, static lines
  snap and trail, `ctx.exitCam` you-in-the-door, called by 057's `finish()`) · **NEON-060** formation C-47s (shape,
  invasion stripes, blue formation lights, split the file) + clouds (break repetition, close wisps).
  **Next:** The owner starts them ("Do brief NEON-057" … in 4 Antigravity chats, or 2 at a time); "Neon pushed 05N" → review
  chat. Ship after all four merge + the owner's full ride on the phone (gate: cruise 60, flak-on locked 30).
- **21:50 NEON-056 MERGED (session 29 review desk).** One push, all 3 parts. check PASS, allowed files only, no overlap
  with the Meshy work; `crew-layer.js` 15.3 → 12.5 KB (flinch now in `crew-flinch.js`). Self-check: close burst ≈0.8°
  / 1 cm camera shake + 1.5° plane kick, far ≈0.1–0.2°; flinchers 4/10/17 of 17 awake for far/mid/close, ≥18 ms
  apart; 13/16/20 audio nodes per burst, freed on end; shake+flinch ≈0.02 ms/frame; +0 draws. 0 page errors here on
  story t=40/150, `meshy=all`, `noshake`; probe: bumps fire, shake peaks 0.18° on far bursts, 13 nodes.
  **Claude repair (1 line, `director.js`):** the jolt now lands *with* the sound (after the flash, 0–0.08 s close,
  0.15–0.4 s far) via the director's `timers`, instead of at the flash with the boom trailing it; the men's flinch
  follows the jolt, so it moves too. **Not judged here:** the sound itself (no audio headless; Neon couldn't either).
  **The owner:** headphones, `?story&t=150&crew&meshy=all&ridetest` — does it crack/boom/rattle, close vs far clear, shudder
  "noticeable, not dizzying"? Gate unchanged (red/green locked 30). `?noshake` for comparison.
- **Session 29, figures bake-off part 3 (10 Dec ~21:00–21:40, Claude; Neon on NEON-056, its files untouched). DONE,
  on main.** Built **`man2` (sergeant) + `man3` (lieutenant)** through the Man 1 pipeline: near 17.2k + 2.5k T-5 main,
  far 5k + 1k, rig arm lengths, painted-variant skin mask, ~2.0–2.3 MB each (5 files, largest 1.1 MB). All **27 clips
  clean** on both (contact sheets). **Pipeline fixes** (README round 3): `transfer2.py` regions used the rig-length
  joints, not the A-pose ones → hip pouch/holster rode the forearm; plus pouch rules and no cross-bleed of weights
  (hand↔thigh) → the flaps in hooked/helmet clips are gone. Man 1 not rebuilt. **Helmet band:** all three atlases
  darkened (`helmet_band.py`): Port 7's cream band no longer blows out under the lamp (still reads as a lighter net).
  **Code:** `meshy-man.js` loads per body (`meshy1|2|3`, `&band` none); `crew.js` `meshy=all` rotates bodies 1/2/3 by
  seat (facing pairs never match), **Jumpmaster = lieutenant**, so the lieutenant body also sits on 5 other seats;
  `anim-lab.js` passes the body. **Bug fixed:** CAST face paint (clean/streak/full) never reached the Meshy men (face
  was overwritten with `meshy1`); now `paint` carries it. **Cost (headless, t=128):** `meshy=all` draws 44–62 (same as
  plain), tris max 281k (plain 210k). **Seen:** sergeant/lieutenant Meshy textures already carry dark camo/grime on
  the face, so both read darker than Man 1; a hand-palm fleck can stay at the lt's hip when he raises his arm.
  **Links:** `?story&t=128&crew&meshy=all&ridetest` (phone gate: red/green locked 30) · `?animlab&cam=front&face=meshy2`
  / `meshy3`. **Next:** The owner's phone test of the mixed stick; then NEON-056 review when Neon pushes ("Neon pushed 056").
  Open: lieutenant only at Jumpmaster (one officer per stick) vs mixed as now; face variety on 2/3.
- **Session 28, figures bake-off part 2 (10 Dec ~20:25). MAN 1 PHONE-READY, opt-in, MERGED to main (the owner said yes).
  Stamp 1210-2020.** Uploads: Sentinel_texture = **Man 1** (clean-faced private, A-pose); Sentinel_generate = same
  shape untextured (duplicate); Sentinel_texture_2 = sergeant; Soldier_Portrait = lieutenant; Vintage_Parachute_Pack =
  T-5 main; **no blackened rifleman** arrived. Part-1 findings (per the owner): Meshy men far better than the mannequins;
  no main chute on the men (use the prop); sergeant/lieutenant faces too alike.
  **Built (`tools/meshy/`, README there):** weld → decimate **40k near / 11.5k far** (+ T-5 main 6k/1.5k, 0.50 m, rigid
  to `spine_03`) · 2K normal baked from the full model · `w7_rig` fitted to his A-pose (upper arm 0.348 m vs 0.251;
  rest rotations unchanged) · weights copied from today's man, arm-only/body-only · one mesh + one material per level,
  2048×2560 atlas, WebP + Draco: `assets/men/meshy/man1.*` = **2.1 MB, 5 files, largest 0.79 MB**. All **27 clips**
  clean (contact sheet). Loader `src/scene/meshy-man.js` (own textured material, albedo ×0.78); hooks `anim-lab.js` +2,
  `crew.js` +4. **Links:** `?animlab&cam=front&face=meshy1` (vs `face=clean`) · `?story&t=128&crew&meshy=Port%207`
  (plain `&meshy` = Starboard 2, `&meshy=all` = everyone). Normal ride untouched without the flag.
  **Cost (headless):** one Man 1 = +34k tris, +0 draws; all 19 = 713k vs 278k tris → if he wins: near ≤ ~25k, far
  6–8k, phone `ridetest` decides; ~2 MB per unique man vs 3 MB for all men → 2–3 shared bodies, vary skin/grime/camo
  in the shader. **Seen:** lamp blows out the cream helmet band; longer arms put hands a few cm off (rosary, knees);
  AGENTS rule 6 doesn't cover the owner's own Meshy output (credited as his). **Next:** The owner tests on the phone, then decide
  sergeant/lieutenant (same pipeline) and the shared-body plan.
  **20:27 the owner's phone test** (`meshy=all&ridetest`, all 19 = Man 1): "fantastic", wants **more face variety**, says
  **some anatomy is off** (asked which). `cruise 58/53 · flak 40/28 · red 24/19 · green 28/20`, pr 1.5, 30 lock on 159 s
  → **red/green miss the 30 gate** (r25c had 30/29). Fix = lighter levels (near ~20k, far ~6k), then re-test.
  **20:30 the owner picked:** anatomy = **arms too long + hands in wrong places** → Claude shortens his arm mesh to the rig's
  own lengths (upper 0.251, lower 0.244, shoulder at the rig's joint) so every clip's hand targets land as designed;
  **faces = painted variants** on shared bodies (per-man skin tone, grime, burnt-cork camo clean/streak/full from the
  CAST `face`, stubble; skin mask in the atlas's unused metal channel, pattern in body space); **lighter now**
  (near ~20k, far ~6k) → the owner re-runs `meshy=all&ridetest`. Claude doing all three this chat.
  **20:40 DONE, on main, stamp 1210-2040:** arms at the rig's lengths (hands on knees/belt as clips intend; finger bones
  folded into the hand; 68 fused forearm-to-body triangles dropped) · **near 20k / far 6.1k** (man + chute) → all 19 =
  378k tris on a shadow frame (was 713k; today's men 278k), +0 draws · **painted variants**: per-seat skin tone (5),
  grime, stubble, burnt cork from CAST `face` (clean/streak/full), one material per man; lab: `&paint=streak&skin=3`.
  Size now 1.9 MB (5 files). **The owner:** re-run `?story&t=128&crew&meshy=all&ridetest` on the phone (gate: red/green
  locked 30). If it still misses: near 14k, or Meshy men only on the 6 near seats. Still to decide: sergeant/lieutenant.
  **20:46 the owner: men jerk together every so often (= flak flinch) → wants a stronger flak: screen shudder + better sound.**
  Claude's read of the code: `director.js` fires `motion.bump(0.4–1.6)` every 1.5–5.5 s, but `motion.js` turns that into
  only ~0.6° of roll and ~2 cm of heave, smoothly, and the camera rides with the cabin, so the viewer barely feels it;
  then `crew-layer.js` flinches every awake man 0.18–0.45 s later (nearly together), so the flinch looks unprompted.
  Sound = code-made thump (90→32 Hz sine + low-passed noise). Conflicts with the 6 Dec sound plan ("nothing before C4")
  → asked the owner. **He picked: all of it now (overrides the sound rule for flak only), Neon builds, shudder "noticeable, not
  dizzying".** Brief **NEON-056** (`briefs/NEON-056-flak-shudder-sound.md`, `todo`): camera shake module + plane kick,
  flinch split into `crew-flinch.js` and keyed to the felt jolt (far bursts ~1 in 4 men), layered code-made flak
  sound (crack, boom, fuselage rattle, shrapnel, near/far, pan). Two pushes. Next: "Neon pushed 056" → review (new chat).
  **20:54 NEXT (new chat, Claude, while Neon does 056): sergeant + lieutenant through the Meshy pipeline, and tone down
  the glowing cream helmet band.** The owner re-attaches 3 files (uploads don't carry over): `..._Airborne_Sentinel_..._texture_2.glb`
  (sergeant), `..._Airborne_Soldier_Portrait_..._texture.glb` (lieutenant), `..._Vintage_Parachute_Pack_..._texture.glb`.
  Recipe = `tools/meshy/README.md` + scripts (scratch paths `/home/claude/work`: recreate `rig_plain.glb` with
  `gltf-transform copy assets/men/rig/trooper_clean.glb`, rerun `fit_rig.py` → `old_bind.npz`; re-measure each man's
  arm cross-sections, `T` in `fit_rig.py` is Man 1's). Output `assets/men/meshy/man2.*` (sergeant), `man3.*` (lt), same
  20k/6k, same skin-mask channel. Code: `meshy-man.js` loads per body (`meshy1|2|3`), `crew.js` RUN hook alternates bodies
  by seat with `meshy=all`; lieutenant (holster) suits the Jumpmaster seat. Don't touch NEON-056's files (`motion.js`,
  `sound.js`, `crew-layer.js`, `director.js`, `main.js`, new `shake.js`/`crew-flinch.js`). Helmet band: darken bright
  cream texels on the helmet in the atlas (or lower albedo where the band is), check at Port 7 under the lamp.
- **Session 27 review desk (8 Dec ~10:00). ALL FIVE MERGED: NEON-053b, 055, 054, 051, 052. Build `c4packs`, stamp
  1208-1000.** No QA-002 on any (Scout didn't run): Claude did the full review. check PASS each, allowed files only,
  only conflict `clips.json` (rebuilt with `clips_index.py`: 27 clips), 0 page errors on story/crew, animlab,
  `&rimdebug`, `ridetest&crowd=19`, plain ride. **Probe on a fixed 60 fps clock** (headless runs ~1 fps and dt clamps at
  0.1, so patch rAF/`performance.now` or the story barely moves): C3 closest pelvises **0.29 m** (main 0.14) ✓, walk to
  slot capped ✓, 055 doesn't disturb it. Still fast: the **stand-up clip itself** carries the pelvis ~0.4 m forward in
  ~0.4 s (≈2–2.5 m/s; far men read double, they update every 2nd frame) → phone decides, brief only if it lurches.
  **Claude's repairs:** `crew.js` CAST → Port 2 `idle_pray_rosary`, Starboard 5 `idle_sleep_back`, one-offs to `_l/_r`
  twins (Port 3 `lean_word_r`, Stbd 2 `_l`, Port 4 `nod_reply_l`, Stbd 3 `_r`, Port 9 `look_lights_r`, Stbd 9 `_l`;
  they silently didn't play before); wake trigger + energy picks use `startsWith('idle_sleep'/'idle_pray')` (both
  sleepers wake ✓). **Watch:** `crew-layer.js` 15,310 B and `crew-stick.js` 15,280 B, ~50–80 B under the cap: split
  before the next brief touching either. 055 men JS 1.1–1.7 ms headless (main 1.25–1.55) → phone readout decides.
  **NEON-050** (pack 2) still `waiting`, never pushed. Focus card: full ride on the phone (`c4-stick`).
- **Session 26 review desk (6 Dec ~16:20). NEON-053 MERGED + SCOUT-005 timings applied. Build `c3stick`, stamp
  1206-1620.** QA-002 053: READY. check PASS, allowed files only, `crew.js` hook = the 4 lines asked. Measured with a
  per-frame pelvis probe (`?debug`, `__w7.crew.men`): nobody vanishes (only hides are door exits), rise ripples
  door-first, hand height 1.72–1.86 (cable 1.74), 0 page errors, men JS median 0.8–1.0 ms (max 1.1–1.95 SwiftShader →
  phone decides). **Merged despite 3 defects** (far better than main's vanish-and-rebuild, and the timings had to go in
  under the fix): (1) **glide**: after the stand clip the man slides 0.8–1.0 m to his slot in ~0.3 s, feet still
  (men 7/8/17/18); (2) hand 0.33–0.47 m **port of the cable**; (3) on the new timings opposite-bench pairs overlap
  0.15–0.26 m for 0.1–0.4 s entering the aisle. → **NEON-053b** (`crew-stick.js` only: speed-capped walk with steps,
  spacing guard 0.32 m, right-arm correction to the cable) `todo`. Timings now: STAND UP 204, DOOR 248, sound-off
  0.65 s, PITCH 0.43, EXIT_EVERY 0.95. Jumpmaster stays first out (as before), decide after 053b.
  **`feedback/c2b-sched` answered:** flinch lands *with* the burst (should react after), men "almost too active",
  "fidgety and moving too fast", want ~some completely still, some tapping feet/smoking/sleeping → **NEON-055 trimmed**
  (new part 0: per-man energy still/calm/restless, amplitudes −⅓, idle speed 0.72–0.88, one-offs rarer 40–110 s,
  max 2 at once; flinch delay 0.18–0.45 s) and set `todo` (`crew-layer.js` + 1 line `crew.js` + constants in
  `crew-schedule.js`; no file overlap with 053b). **NEON-054** pushed (`8a45e47`), no QA-002 yet → review next.
  Focus card: red light to the door on the phone. **Headless note:** `cam=` doesn't hold in story mode after STAND
  UP (camera is #20); judge C3 by the probe, not stills.
- **15:05 SCOUT-005 MERGED** (`reference/red-light-pacing.md`, check PASS, 13 sources). Solid: real beats, taught vs
  5–6 June, 4 screen versions, re-timed 64 s. Caveats: one exit-rate source is Reddit (backed by AMC Museum); hook
  "no safety pin until 1947" unverified (doesn't change visuals); sound-off runs from #20 (you) toward the door.
  **Claude's call, apply after NEON-053 merges (053 reads these as source of truth; don't move them under it):**
  `director.js` STAND UP 208→204, STAND IN THE DOOR 256→248 (16 s door hold); sound-off step 1.2→0.65 s;
  `stick-moves.js` PITCH 0.40→0.43, EXIT_EVERY 0.85→0.95. Jumpmaster: keep him in the door 248–264, decide exit
  order after seeing 053. The owner can veto any of these. **Sound:** planned 6 Dec (session 25), see *Parked*;
  nothing starts until C4 is done.
- **Session 24 (6 Dec ~14:45). PLANE-JOB BRIEFS ON MAIN. The owner on a plane, Mac shut → NEON-050/051/052 set to `waiting`.**
  Review page jobs: **NEON-053** C3 runtime (`crew-stick.js`, ≤ 4-line hook in `crew.js`, 1-line `man.c3` guard in
  `crew-schedule.js`; men rise from their own seats door-first, hook up, code shuffle, door; replaces hide-and-rebuild)
  `todo` · **NEON-054** face-edge rim lines (rim code moves to new `trooper-rim.js`: `anim-lab.js` is at the 15 KB cap;
  `&rimdebug` view first) `todo` · **SCOUT-005** red-light pacing (`reference/red-light-pacing.md`) `todo` ·
  **NEON-055** stick variety (`crew-layer.js` only) `waiting` for `feedback/c2b-sched` (empty at 14:45; trim the brief
  to the owner's answer, then set `todo`). All: two pushes allowed; QA-002 on every Neon push.
  Next: "Neon pushed 053/054" → read QA-002, review, merge; SCOUT-005 → read, apply its numbers to 053's fix round.
- **Session 23 (6 Dec ~14:30). NEON-048 MERGED (scheduler). Build `c2bsched`, stamp 1206-1430. Shared clip helper
  done. Briefs NEON-050/051/052 on main: The owner starts all 3 now on the Mac (Neon), Scout QA-002 per push.**
  048: fenced, clean merge onto 047/049; QA-002 READY (JS 1.2–2.2 ms headless with 3 stand-in one-offs → phone
  readout decides). Claude repair: old idle now stopped after the wake switch (QA note 2). `man.idle` write harmless.
  **Helper:** `tools/blender/w7_clips.py` (retarget, poses, `export_pack`, `write_clip_entries`, `seated_neutral`,
  `check_pose_ends`); each pack writes `<pack>.clips.json`, `clips_index.py` rebuilds `clips.json` (also the fix for
  a merge conflict on it). pack1 rebuild **byte-identical** before/after. **Claude can now run Blender here:**
  `pip install bpy` (5.3) + uncompressed rig via `W7_RIG` (recipe in `tools/blender/README.md`).
  **Contract:** every seated idle loops through, and every seated one-off starts/ends in, the seated neutral
  (= `idle_nervous` frame 0); anim_check can't see a `from` idle in another pack, so packs print `check_pose_ends`.
  **Merge to-dos (Claude):** CAST → Port 2 `idle_pray_rosary`, Starboard 5 `idle_sleep_back`; one-off names →
  `_l/_r` twins (port men: aft = their right): Port 3 `once_lean_word_r`, Starboard 2 `_l`, Port 4 `once_nod_reply_l`,
  Starboard 3 `_r`, Port 9 `once_look_lights_r`, Starboard 9 `_l`. Packs are big (5+3 / 7 / 16 clips): two pushes allowed.
  **The owner's c1 note:** men "move in unison like the Monty Python flagellants" (one shared idle); focus card asks which
  motion looked shared (idle, plane sway, flinch). Starts already randomised (time + speed ±10%), flinch staggered.
  Next: "Neon pushed 050/051/052" → QA-002 if pushed, `clip_probe`, merge (run `clips_index.py`), CAST edits.
- **13:45: NEON-047 (props, `?crew&props`) + NEON-049 (static lines, in the normal ride, `?nolines` = off) MERGED.
  Build `c3lines`, stamp 1206-1345.** Both +1 draw, no shadows, check PASS, main.js merged cleanly. Props on Port 2
  (rosary), Port 3 + Starboard 6 (chocolate), Starboard 2 (cigarette, ember = small bloom dot). Lines appear in turn
  from 216 s, slide with the stick, trail out of the door; hard to judge in red light headless → the owner on the phone.
  Note: `static-lines.js` hard-codes the cable end (`CABLE_Z1 = 3.95`); fine unless the cabin changes.
  **NEON-048 pushed, Scout QA-002 running** → review next (new chat). Then retarget helper + 3 clip-pack briefs.
- **12:40: NEON-044b MERGED (C1 clips). Build `c1clips`, stamp 1206-1240.** Pushed as WIP by the Hydrogen chat before
  The owner's flight (no Node on the Mac; Claude ran the checks). `clip_probe`: pelvis fixed (was 77 cm float / 75 cm pop),
  all 3 switches PASS, stand-up ends facing aft (+90°), floor PASS on stand_up/hook_up/hooked. **Leftovers (fold into the
  packs, each pack regenerates its clips):** idle_nervous boots 2.3 cm into the floor (limit 2); idle_hooked left foot
  slides 4.7 cm, almost frozen (head 0.6 cm); hook-up hand peaks 1.82 m (target 1.74 ± 0.05). Claude repair:
  `crew.js` fallback skips standing idles (`idle_hooked`). `?crew` now = 19 men on the real nervous idle.
  **Next:** write props / crew schedule / static-line briefs (the owner picked all 3; code-only so remote Neon sessions can do
  them without Blender). Then, in a **new chat**: shared retarget helper out of `anim_pack1.py` + 3 clip-pack briefs
  (need Blender = the owner's Mac, after his flight).
- **Session 22 review desk (6 Dec ~12:15). NEON-046 MERGED (`?crew`, C2a code). Build `c2acrew`, stamp 1206-1215.**
  19 skinned men in their cast seats with cast faces, seeded idle (only `idle_nervous`/test clip exist until 044b),
  near/far switch, breath/sway/flinch/look-up. Measured headless: +30 draws in cruise (budget +38), men JS 0.3–0.7 ms
  (≤ 1.0), ride without `?crew` unchanged, no page errors; probe (`?debug`, `__w7.crew`): all 19 flinch after a bump
  for ~1.5 s, heads up 2–5 s after red then down; men hide when `stick-moves` stands them (C3 replaces the stand-ins).
  Seen, not 046's: thin bright lines on face edges (rim light on the rig, same in `crowd=19`) → C4 list.
  **The owner to test:** `?story&t=130&crew&ridetest&v=1206-1215` on the warm phone (ship gate: 60 cruise, clean 30 locked).
  **12:30: SCOUT-004 merged** (`reference/motion-notes.md`, used by the clip-pack briefs). QA-002 for 046: READY.
  **NEON-044b trouble (seen on the owner's screen):** that chat runs on **Gemini 4 Hydrogen**, not Neon, and the Mac has
  **no Node**, so it stopped at clip_probe/check.mjs and asked; it's installing Node with Homebrew (the owner approved).
  Its own claims: pelvis fixed in armature space, root unkeyed, stand-up turns +90° to face aft, hand_r 1.786 m.
  Claude verifies all of it here with `clip_probe.mjs` regardless. Rule: Neon briefs = pick Gemini 4 Neon. Next: "Neon pushed 044b" → QA-002 if pushed,
  `clip_probe.mjs`, merge or fix brief; after merge: shared retarget helper, then 3 clip-pack briefs.
- **C1 review desk (session 21, 6 Dec ~00:15). NEON-044 NOT merged → fix round NEON-044b (same branch).**
  Clip shapes are good (anticipation, reduced lean, reach), but **pelvis location is wrong in every clip**, measured
  in the real Clip lab with the new **`tools/clip_probe.mjs`** (fixed 30 fps clock, lab's own hand-off rules; on main
  without clips the rig measures 1.6 cm = correct): seated man floats **77 cm** above the floor, stand-up ends
  **37 cm through the floor**, standing clips float 5–9 cm, **75 cm pop** at stand_up → hook_up (endOffset vs clip
  pelvis disagree; `root` bone also keyed), `idle_nervous` almost frozen (head 4 cm, hand 10 cm, feet 7 mm),
  `idle_hooked` feet slide 7–10 cm. Neon's `anim_check.py` missed it (drift ≠ position). Scout QA-002 for 044 never
  pushed (didn't wait). **Claude merged main into `neon/044-first-clips`** so the lab + probe are on it.
  **The owner chose (multi-agent): 3 jobs now, clip packs next.** Now, in parallel (no shared files):
  **NEON-044b** (pelvis fix, no pop, readable idle, anim_check `floor` + `chain`, CLIP_PROBE PASS) ·
  **NEON-046** crew runtime behind `?crew` (19 skinned men in their seats, cast faces, breath/sway/flinch/look-up;
  C2a code, works with whatever clips are on main) · **SCOUT-004** motion notes (timings + key poses for every cast
  behaviour). **After 044b merges:** extract the retarget into a shared helper, then **3 Neon clip packs at once**
  (seated idles · sleep/pray · one-offs) + QA-002 per push. Rule from now: every clip review runs `clip_probe.mjs`.
  Next: "Neon pushed 044b/046" or "Scout pushed 004" → review (QA-002 first if pushed).
- **CREW PLAN DECIDED (strategy chat, session 19, 5 Dec ~19:45). See "Crew plan" below (replaces the tier-4 plan).**
  Men become skinned meshes (dressed body on a skeleton) moved by clips: Quaternius Universal Animation Library
  (CC0, same skeleton) as the mocap base, Neon-scripted cabin moves, code layer for sway/flinch/look-up. Stage **C1
  = one man moves** (seated idle → stand → hook up) in a **Clip lab** (`?animlab`) + a 19-man crowd stress test.
  **Briefs on main:** SCOUT-003 (sources + licences), NEON-043 (skinned rig), NEON-045 (Clip lab + crowd test):
  start all three now, in parallel. **NEON-044** (first 3 clips + `anim_check.py`): start once SCOUT-003 is merged
  (it names the mocap clips to use). NEON-032/027 dropped, 026 moved to C4. Contract: `tools/blender/README.md`
  "Rig and clips". **Next (strategy):** "Scout pushed SCOUT-003" → Claude reviews, then the owner starts 044;
  "Neon pushed 043/045" → review (Scout QA-002 first).
  **Built (Claude, 19:50):** `src/main.js` `OPTIONAL` list loads `scene/anim-lab.js` only with `?animlab` and
  `scene/crowd-test.js` only with `crowd`; a missing file just logs a warning (headless: ride clean). **NEON-042 baked
  light parked** (lighting parked, the owner agreed). **Review page cleaned:** old jobs deleted (history = helper log
  below), focus card = "start 3 jobs" (`crew-c1-start`, nothing to test on the phone). Job docs now have a `say`
  field (the exact line to paste, shown with Copy) and a new state `waiting`; the page shows only the last 3 done.
- **LIGHTING PARKED (the owner 19:15, after r33): "pretty good shape, ambience in a good place".** No more lighting passes
  unless the owner reopens it. **Biggest quality gap now = the men: no animation, they snap from seated to standing.**
  Note for strategy: the tier-4 plan (baked poses + morph fidgets, NEON-032/027) still swaps poses instantly; a real
  stand-up / hook-up / shuffle needs skinned animation or pose-to-pose morphs. Perf view: 18 skinned men ≈ +18 draws
  and bone math, men measured < 1 ms so far, likely affordable; needs a cost ticket + `?ridetest`. Strategy chat decides.
- **r33 (perf chat, stamp 1205-1915): moonlight made consistent (the owner 19:02: "moonlight goes away when other lights
  come through those windows").** Both causes fixed, no new lights, same draw calls:
  1. `beams.js`: 2 instances per opening (first N = moon shafts, second N = searchlight shafts, still 1 draw call), so a
     sweep lays its shaft *on top of* the moon shaft instead of replacing it.
  2. The owner chose **A**: flak flashes **no longer move the moon** (`lighting.js` skips `moonGoalPos.set`); flak is now only a
     colour/brightness bump on moon + hemi + door fill. Flashes lose their side direction. `?oldflak` = r32 behaviour
     (flag in `light-dirs.js`; lighting.js is at 15.3 KB, near the limit).
  Headless: no page errors, draws/tris unchanged. Card **r33-steady-moon**: ride from 140 s, moon patches stay put
  through flak and searchlight; compare `&oldflak`. r32 card got no note (sweep/moon judgement still open, folded in).
- **r32 (stamp 1205-1900): searchlight sweep angle REVERTED to r30.** The owner on r31: the steep sweep "comes in from like the
  11 o'clock position looking forward and gets clipped weirdly by the plane". Sweep spot + shafts back to the r30
  angle (steep version behind `?slangle=1`, not planned). **Moon change from r31 kept** (higher, ≈ −35%; the owner didn't
  object; `?oldlight` = full r30). Card **r32-sweep-back**: confirm the sweep is good again and judge the moon.
- **Light directions r31 (perf chat, stamp 1205-1857).** The owner r30 (wash gone, scan gone): moonlight "a little intense, feels
  like actual light coming in rather than soft moonlight"; light looks like it comes in straight, should come **up from
  the ground at oblique angles, shining up through the windows**. Claude change, new `src/scene/light-dirs.js`
  (lighting.js was at the 15 KB limit): moon ~7.5° → ~20° from above, ×1.75 → ×1.12 (≈ −35%; beams.js moon shafts
  soften with it), moon shadow box ±1.5 → ±1.65; cabin sweep spot now enters low and aims up and along the sweep onto
  the opposite upper wall/ceiling; searchlight shafts tilt up (+0.18 → +0.62, plus sweep lean), length 2.15 → 1.55.
  `?oldlight` = r30 look. No new lights (no cost). Card **r31-light-angles**: new vs `&oldlight`.
- **SEARCHLIGHT SETTLED (r29, 18:20): The owner on `?sldebug`: "the wash lights are the alien scan; the rest are in pretty
  good shape."** Fix (Claude, r30, stamp 1205-1820): close-pass **wash off by default** (`SL.wash` in
  `src/core/sldebug.js`; `?slwash=1` = old look; the panel still toggles it). This also drops the cone's close-pass
  brightening (same `w` value). Spot, shafts, glass, cones unchanged. Possible later polish the owner mentioned: timing /
  direction tweaks, not started (finish-first rule). Card **r30-no-wash**: plain ride, confirm the scan is gone.
- **`?sldebug` switch panel BUILT (r29, perf chat, stamp 1205-1807).** r28: no note → good sweep is back (r20 look).
  Panel (top of screen): **Spot** (borrowed jump spot, `lighting.js`), **Shafts** (searchlight window shafts,
  `beams.js`), **Glass** (panes tint white, `lighting.js`), **Cones** (outside cones + source/cloud glows,
  `flak-beams.js`), **Wash** (close-pass glow at windows + cone brightening, `flak-beams.js`); green = on, red = off,
  **All on** resets. Live dots: **● CABIN** = cabin sweep running, **● OUTSIDE** = an outside cone is swung onto the
  plane. **Fire cabin / Fire outside** start one now (Fire cabin overrides a flak flash). Code: `src/core/sldebug.js`
  (flags `SL`, read each frame by the owners; no cost without `?sldebug`). Free-roam link (`?look=c&sldebug`) turns the
  flak on so outside passes never stop; story link only has look C from 135–200 s. **Headless note:** the cabin sweep
  and the outside close pass run on two independent random timers (sweep ~every 20 s, close pass every 7.5–13.5 s), so
  they overlap or alternate at random: that alone could explain "two lightings that alternate". Claude's lean (not
  proven): alien scan = outside close pass (Cones/Wash). Card **r29-sldebug**: The owner names the switch that kills the
  scan. Then: one-line fix by Claude (or a Neon `b` brief if the effect needs reworking).
- **Searchlight NOT settled (r27, 17:47): shafts off → "alien scan still there, good lighting gone".** With r26 B
  (spot off → scan only), switching off *either* the spot or the shafts kills the sweep, and the scan survives both.
  So the **scan is something else**: candidates = glass panes brightening (`lighting.js` glass lerp), the outside
  searchlight cones / close-pass window wash (`flak-beams.js`), or camera inside an outside cone. Random pass timing
  also makes one-off A/B rides noisy. **Claude restored the r20 look** (shafts on by default; `slbeams=0` / `slspot=0`
  still work). Stop guessing: next = a **`?sldebug` switch panel** (toggle each candidate live while passes run) so
  The owner points at the culprit in one sitting. Do it in a fresh chat.
- (superseded) **Searchlight settled (r26, 17:22):** A = r20 look (sweep + scan); B (`slspot=0`) = **scan only**. So the
  haunting sweep **is the borrowed jump spot** and the alien scan **is the `beams.js` searchlight shafts** (the
  inverted smoothstep flooding every far window). Neon's 041 diagnosis was right; its fix broke the spot. Claude
  change: searchlight shafts in `beams.js` **off by default** (`?slbeams=1` = old look), spot untouched. Card r27.
  The owner on `?newman`: "significant improvement, not final" → **approved for NEON-032** (strategy, after midnight).
- **Fresh-version links (5 Dec 17:20, the owner: no more waiting for the cache).** `node tools/stamp.mjs` rewrites
  `index.html` so every `src/` file loads as `?v=<stamp>` (import map), and every link Claude gives the owner carries
  `&v=<stamp>` → his phone fetches the new version as soon as GitHub Pages has deployed (~1–2 min after push).
  **Rule (all chats): run `stamp.mjs` before every push the owner will test, put the printed stamp in the card links.**
  (Assets like `.glb` are not stamped; a changed model can lag ≤ 10 min.) Current stamp **1205-1915**.
- **PERF SHIP GATE MET (r25c, 5 Dec ~17:10).** `[build r25c hold]` warm: `cruise 57/56 · flak 37/29 · red 30/29 ·
  green 30/29`, pr 1.5, 30 lock on once at 151 s and never off, the owner: "perfectly smooth the whole time". Target met
  as the owner defined it (60 in cruise, clean locked 30 from flak on). **From now on every new pass keeps this:** a cost
  ticket per brief, and a `?ridetest` rerun (bump `BUILD` in `ridetest.js`) after anything that adds lights, shadows,
  glow or full-screen passes. Neon's self-check headless readout ≠ phone.
- **NEON-041 REVERTED (r25c, the owner: "major degradation").** After 041 the nice window sweep was gone, the alien scan
  stayed, and a light "blinked down each window one at a time" from the right. **Reading:** Neon had it backwards.
  The old `smoothstep(d, 0.95, 0)` lights every window *except* the ones near the light: on the phone that reads as
  the haunting sweep (haze shafts with a dark gap gliding through). Its "fix" lit one window at a time (the blinking)
  and made the borrowed jump spot 2× brighter. So the **alien scan is most likely the borrowed jump spot** (a wide cold
  spot sliding across the cabin). Claude reverted 041 (back to the r20 look) and added **`?slspot=0`** (searchlight
  without the borrowed spot). Card **r26-searchlight**: The owner compares the plain ride vs `&slspot=0`. If slspot=0 is
  right → Claude makes it the default (one line, no Neon). Lesson for briefs: name the effect the owner likes by what the
  code does, and have Neon show the owner's two looks side by side before changing either.
- **Google time limit until midnight (the owner, 5 Dec 16:56):** weekly usage fine, Neon/Scout blocked until ~00:00. No plan
  rework: merge what Neon finished, low-usage Claude work meanwhile. **Performance chat merged (~17:10): NEON-041,
  022b, 025b** (all PASS, review/ dropped). **041:** the "alien scan" was a bug: an inverted `smoothstep` in `beams.js`
  lit every window *except* the one near the light, plus all panes brightened; fixed, cabin boosts zeroed, borrowed spot
  narrowed (22°) and aimed down at the far bench. Shaft tilt changed slightly (+0.18 → −0.24, so shaft and patch line up).
  +0 draws/lights. **022b:** net/packet/chin cup per brief, 1,760 tris; Neon's apt Blender had no Draco (helmet.glb
  43 KB uncompressed, fine). **025b:** nothing floats seated, helmet visible with rim light, same height as neighbours;
  tan and a bit brighter than the old men, small white flecks (metal ×2.2 tone) → judge on the phone. Claude re-ran
  `assemble.py` here so `trooper_mock.glb` wears the 022b helmet (Draco, 117 KB). Scout's QA-002 for 025b was not
  pushed (no `scout/` branch), so not read. **Next for the owner:** `?newman` look (approve the one dressed man → wave 2
  NEON-032 after midnight); searchlight on the ride. Still to do after midnight: NEON-042 (not started).
- **Perf r25b (16:38): The owner: "still showing me the old one".** Live files were new (checked). Claude change: the
  ride-test badge now shows `Ride test · build r25c` **on the start screen**, before you tap, and `main.js?v=r25c`.
  Card **r25c**: check the badge says r25c before running; if not, close the tab and reopen. Pass rules unchanged.
- **NEON-HEAVY AGAIN (the owner, 5 Dec 16:17, all chats; replaces the 16:00 rationing).** Google usage reset to 100%.
  **Neon is the workhorse again; Claude usage is now the bottleneck, so spend Claude only on decisions, reviews and
  foundation repairs.** Rules: every fix round goes back to Neon as a `b` brief (Claude repairs only core/perf);
  Neon writes `review/NEON-NNN/SELF-CHECK.md` + trailer shots on every push (AGENTS.md step 7); **Scout
  pre-reviews every push** with reusable brief **QA-002** ("Do brief QA-002 for NEON-NNN") before Claude looks;
  Claude reads `qa/pre-NEON-NNN.md` + images and re-runs Blender only at merge gates. The owner batches "pushed" relays.
  **Wave 1 (parallel, no shared files):** NEON-025b men fixes (**running**) · NEON-022b helmet (**back to Neon**) ·
  NEON-041 searchlight "alien scan" (new, r20 note; 015e is already merged, so this is a fresh pass) · NEON-042
  baked-light mock-up behind `?baked` (new; P3 unparked as a mock-up: AO look + can 4 live lamps be baked).
  **Wave 2 (after the owner approves the one dressed man):** NEON-032 all 18 → NEON-026 men surfaces → NEON-027 moments.
  **Still parked:** NEON-031 formation C-47 (the owner didn't pick it). 022b and 025b both touch the man: if 022b merges
  first, re-run `assemble.py` at the 025b merge (unchanged rule). 042 needs `baked.js` registered in `main.js` by
  Claude at review.
- **Performance chat (5 Dec, session 18, ~16:20): r25 ship check = no result (old build ran).** r25: `cruise 58/56 ·
  flak 37/29 · red 30/29 · green 30/29`, pr 1.5, no pr changes, the owner felt no judder, but the lock went **on 149, off 180,
  on 183, off 244, on 247**. With the story hold an "off" is impossible, so the phone ran the **cached old
  autores.js** (Pages went live 15:58, files cache 10 min, note saved 16:09). **The owner chose: stamp + rerun.** Claude
  change: the ridetest line now starts `[build r25b hold]` (`BUILD` const in `ridetest.js`, bump on every perf change;
  `hold` = story lock-hold active). A line without it = old cached build, doesn't count. Headless: line correct, no page
  errors. **Next: card r25b** = same ship check in a **new Private tab** after 16:35, warm phone. Pass = line starts
  `[build r25b hold]`, cruise ≥ 57 avg, flak/red/green 30lock with lows ≥ 29, one "on" and no "off", no judder felt.
  Pass → ship gate met (60 cruise, clean locked 30 from flak). Fail → read his note here.
- **(earlier) Performance chat (5 Dec, session 17, ~16:05): r24 read, clean 30 accepted.** r24 `?ridetest`: `cruise 59/56 ·
  flak 38/29 · red 31/29 · green 30/29`, all pr 1.5; 30 lock on at 151 s, retries at 182/246 s judder ~3 s each.
  **The owner chose: accept 60 in cruise and a clean locked 30 from flak on** (within the target's "clean locked 30" rule);
  no more light cuts, P3 baked light parked (too heavy for the budget). **Claude change:** in the story ride the 30
  lock, once on, stays on to the end (no retries); free roam still retries. **Next: card r25 ship check** = warm phone
  (10 min of play), then `?story&t=130&ridetest`. Pass: cruise ≥ 57 avg, flak/red/green locked 30 with lows ≥ 29,
  the lock line shows one "on" and no "off", and the owner feels no judder. Fail → read his note here.
- **Performance chat (5 Dec, session 16, ~14:45): r23 bench v5 read.** All-on readings: 22.2→21.6→**11.1**→21.6→**11.0
  →10.9**→22.3→22.5→21.5→22.4→**10.6**; fps first/last **41/60**. The scene with *everything on* flips between two
  states, ~11 ms (60 fps) and ~22 ms (~40 fps), and phases flip it either way (fills, moon, moonsh → 11; red, jumpsh
  undo → 22). Shaders now really rebuild, so "restore failed" no longer explains it. **Reading:** the draw-ms number
  (one-pixel readback) includes Safari waiting for its frame slot, so it reads ~11 when the frame fits in 16.7 ms and
  ~22 when it doesn't. The true warm cost is **somewhere just around 16.7 ms**: we're at the edge, not over it
  (r21 started at 24.5 / 39 fps; r23 ended at 60 with everything on). The bench can't split costs finer than that
  cliff any more. Per-part savings in r23/r21 are **not usable** except as "flips the state". **Next: card r24
  `?ridetest`** (live ride, warm) decides: holds ~60 in all parts → ship-gate run after 10 min play; 40s in flak → one
  more cut (fold door/rear fill into hemi, ~2–3 ms, or the jump shadow at 512 only at the door end).
- **(earlier, ~14:40): NEON-040 merged** (+1 Claude repair: `bulkheadPlacards` back to
  receiving shadows; unshadowed, the NO SMOKING placards and first-aid box glowed red at the red light). Neon's part 2
  was cautious: it kept nearly all receivers (its reason holds: an interior mesh that doesn't receive lets the moon
  shine through the hull), dropped casting on the hull (the hidden shell casts instead), bundles and placards.
  Headless: trailer shots match `08-surfaces`, no acne, no leaks, edges a touch crisper; draws −2 to −4, tris −6 to −11k.
  **r21 mystery solved (likely):** the raw line shows "all on" went 22.5 → **10.2 → 10.7** → 21.7: shadows came back
  only when the maps test forced *brand-new* shaders. The noshadow undo only flagged shaders for update, and the
  phone apparently reused a cached no-shadow one. So r21's moon 3.8 / fills 2.8 are fine; noshadow, pcf, maps, outside,
  msaa savings were not. **Bench v5** built: restores dispose the shaders (true rebuild), shadow test split into
  **moonsh** (moon shadow only) and **jumpsh** (jump-light shadow only), noshadow runs **last**, pcf test dropped (its
  undo would have switched NEON-040's filter back to soft), and the line flags any "all on" reading >25% below the
  middle one. **Card r23-bench5** set: The owner runs `?story&t=215&bench` warm. Then: if all-on ≤ 16 ms → `?ridetest`
  ship check; if 16–20 → next cut picked from moonsh/jumpsh; if > 20 → P3 baked light (G) mock-up.
  Side note (not fixed): turning the jump shadow on at red rebuilds every shader once (a one-off hitch at red);
  same as before 040. Fix later if the owner notices a stutter at the red light.
- **For the review desk (r20, the owner on the searchlight):** it feels like two lightings alternate: one sweeps through
  the windows hauntingly and realistically (keep), the other is a dull white scan of the whole cabin "like being scanned
  by aliens" (fix or remove). Sharpness 1.5 looked fine to him.
- **5 Dec, session 13 (strategy chat), ~11:40.** Reviewed and **merged NEON-021, 023, 024** (men parts). Claude
  re-ran all three Blender scripts here (bpy 5.0, Cycles CPU): they rebuild, renders match Neon's, budgets met
  (body 9.6k/10k, chutes+harness 3.3k/3.5k, gear 2.4k/2.5k). **Found:** (1) the free Quaternius pack has **only the
  Superhero male**, so everything is built on him (fine, see decisions); (2) parts collide when put together
  (`reference/men/parts-023-024-together.jpg`): musette exactly over the reserve, Griswold across its face, main pack a
  20 cm pillow, side straps float → fixed in NEON-025; (3) 021 "full" face reads as brown skin, not greasepaint,
  "streak" barely shows → NEON-026 (men surfaces). Poses all good; fidgets subtle as intended.
- **The owner's decisions (5 Dec):** slim the Superhero (assembler, pose-bone scale); clouds = far dark deck + one fog bank
  at 1:45 (NEON-028); formation = CC0 C-47 if one exists (SCOUT-002), else Neon builds one in Blender; AA = three types
  (NEON-029); fps: see **Performance plan** (performance chat owns it).
- **Strategy chat, session 15 (~13:15):** **NEON-028 and NEON-029 merged** (review/ dropped). GitHub check: only
  028 and 029 were pushed; **025, 022b, 031 not pushed yet** (no branches). Both PASS, no page errors on merged main.
  **028 clouds:** puffs gone; dark broken deck below (cold, below bloom), gone before the coast; fog bank 105–124 s =
  flat milky grey at the windows/door, deck and formation hidden inside it, formation back slightly spread. Draws
  equal or −1. **029 AA:** 20 mm streams climb past us and burn out high (orange/yellow-white/15% muted green), 37 mm
  softer orange balls in waves with small top puffs, faint small arms in the last ~60 s; same single draw, max 410
  rounds (≤1.5×). **Pile-up check:** 029 fixed max count, small marks, no big soft shapes → pass. 028 bank shell is one
  near-opaque layer that *replaces* deck + formation (≤3 layers at any spot) and is outside the flak; it covers >25%
  only when standing at the door, 20 s, cheap 2-tap shader → accepted, the owner watches it on the phone. Before/after:
  `reference/outside/`. Small leftover: unused `buildCloudTexture` in `outside-shared.js` (harmless).
- **Strategy chat, session 15 (~13:55): NEON-025 reviewed, not merged → NEON-025b.** Pipeline right (one command,
  palette, Draco, 16.6k tris, +1 draw, `?newman`), arms slimmer. Wrong: seated, the **main pack floats** 15–20 cm off
  the back and the **Griswold floats**; at rest the Griswold sticks out diagonally from the left side; in the game he's
  a **dark brown lump, no helmet or face visible**, ~10 cm lower than his neighbours, redder, no helmet rim. Before
  shots `reference/men/assembled-025-*`. Claude made branch **`neon/025b-men-fixes`** = 025 work + latest main (so
  `check.mjs` finds the brief; review/NEON-025 dropped). 025b adds a **gap check** (≤ 2 cm per rigid part, rest +
  seated). **"All 18 men" is renumbered NEON-032** (was 025b).
- **The owner chose to see the 025 man now:** Claude merged 025 to main **behind `?newman` only** (nothing changes without
  it; 025b branch already contains it, so it merges cleanly later). Card **r22-newman**. Read his note before 025b review.
- **Ready for the owner (strategy):** NEON-025b, NEON-022b (parallel), NEON-031 (download the model first).
- **Next (strategy):** "Neon pushed 025b / 022b / 031" → review here. If 022b merges first, re-run `assemble.py`
  at the 025b merge so the man wears the new helmet. After the owner approves the mock-up: NEON-032 (all 18, variants,
  fidgets, far versions), then NEON-026 (men surfaces).
- **Review desk owns:** NEON-015d, 015e, NEON-019, QA follow-ups. **Strategy chat owns:** everything else.
- **Models:** Neon = Gemini 4 Neon (workhorse; Carbon not again), Scout = Gemini 4 Hydrogen.
- **Claude's Blender here:** `uv venv -p 3.11` + `pip install bpy==5.0.1` (Cycles CPU; scripts force Eevee, so swap
  the engine line in a scratch copy). ~1–2 min per script.
- **Review desk, session 13 (~11:45):** no review-desk branch waiting (015e not pushed yet). The owner r17: surfaces
  great; tail black until you walk up to it; "can you automate this test?" **Claude repairs:** (1) tail lit:
  `rearFill` was the only light behind the door (0.36–0.42) → ×4.5 in `looks.js` (a 1.90, b 1.70, c 1.60), a dim cold
  pool that falls off, not flat brightening; headless tail close-up black 96% → 34%, trailer shots unchanged.
  (2) **`?ridetest`** (`src/core/ridetest.js`): `?story&t=130&ridetest` rides flak → green (~2.7 min), logs real
  fps (avg/low 5%) and lowest sharpness per part plus each autores step, then one line with Copy for the note box.
  The phone still runs it; nothing here can measure it. Review card **r18-ridetest**.
- **Next (review desk):** read r18. When "Neon pushed NEON-015e": check on latest main, trailer shots vs
  `08-surfaces/`, merge or fix brief `015f`, new set `09-…`, card.

## Visual upgrade (decided 5 Dec, session 9)
**Goal:** the same ride and scope, raised to AAA-trailer quality. No new content, only how it looks.
**Why it's possible:** the iPhone 17 runs at ~60 fps using a fraction of its power. Before this upgrade the
renderer had no shadows, no textures (flat colours), no post-processing, a 1.5× pixel ratio and no antialiasing.
That was the ceiling, not Neon's skill. More passes of shape and lamp tuning would hit diminishing returns
(the Defiance lesson).

**Four tiers, in order. Each one brings in a new technique that shows on every frame:**
1. **Film look:** post-processing (bloom, grade, grain, vignette, slight chromatic aberration), 4× MSAA,
   pixel ratio 2+. Three grades shown to the owner; he picks. *NEON-014.*
2. **Shadows and light beams:** shadow maps for moonlight, flak and searchlights through the windows (window
   patches sweeping over men and floor as the plane banks), the jump lights and a few lamps. Cabin haze so
   the beams show.
3. **Real surfaces:** CC0 photo-scanned textures (ambientCG / Poly Haven): worn olive-drab paint, rivets,
   floor plate, canvas, webbing, with normal and roughness maps. Sources from GROK-006.
4. **Real-model men:** after 1–3, replace the code-built men with proper 3D models (CC0 base or Blender-built,
   glTF), one shared model with variations, instanced. NEON-012 is the last code-built round.

**Rules for this stage:**
- **Trailer shots:** six fixed shots (spots and moments in `tools/shoot.mjs`, run with
  `node tools/shoot.mjs . /tmp/x trailer`). They're taken after every pass and saved to
  `reference/trailer-shots/NN-name/`; the review page shows before and after. **If a pass doesn't visibly change
  the trailer shots, that line of work stops.**
- One technique per pass, never a retune-only pass. Packs of 2–3 items, up to two Neon jobs in parallel.
- fps gets checked on the iPhone after every tier (the readout shows the pixel ratio and grade).
- Scout researches the next tier while Neon builds the current one.
- Sound is out of scope here (the owner: visuals only), but parked as the other half of a trailer's punch.

## Crew plan: the stick comes alive (decided 5 Dec, session 19; replaces the tier-4 plan)
**Goal:** 18 men + the jumpmaster that move like a AAA trailer crowd at cabin distance. While waiting, each man has
his own behaviour on his own rhythm (nervous, fidgeting, praying, eating, sleeping, gear checks, window, a word or a
look with a neighbour); they flinch at flak and look up at the red light; then stand, hook up, check, shuffle and go
out **without a single snap**. Same ride, same scope, ship gate kept.

**Why the old tier-4 plan can't get there:** it baked each pose into a fixed mesh and faked fidgets with morphs
(in-between shapes). Morphs can only wiggle around one pose, so standing up would still be an instant swap.
Moving between poses needs a skeleton.

### 1. How the movement is made (recommended: A)
- **A. Skeleton animation, mocap base + scripted layers + code on top.** *(recommended)* Each man is a
  **skinned mesh**: the dressed body is glued to a skeleton (the Quaternius bones we already use), and an
  **animation clip** (a recording of how each bone turns over a few seconds) moves it. three.js's **AnimationMixer**
  plays clips, **crossfades** (blends one clip into the next over ~0.3 s, which is what kills the snap) and stacks
  **additive layers** (a small movement added on top of whatever is playing, e.g. a glance on top of an idle).
  Clips come from three places:
  1. **Mocap base (motion capture = real people recorded):** Quaternius **Universal Animation Library 1 + 2**,
     CC0, built for the *same* Universal Base Characters skeleton (same bone names). **SCOUT-003: the free packs
     have 43 clips each** (not 120/130), proportions and rest angles differ (copy changes from rest, pelvis ×1.035).
     Usable: sit idle, sit→stand, stand idle, reach, flinch. No nervous/sleep/pray clips: those are scripted layers.
  2. **Scripted in Blender by Neon:** cabin-specific moves no library has (hands on reserve straps, prayer, chocolate
     bite, hook-up reach to a 1.74 m cable), built as keyframes from our pose library (`w7_poses.py`) or as layers on
     a mocap base.
  3. **Code (cheap and alive):** breathing and plane sway from `ctx.motion` on spine/neck, flinch on each flak
     `bump()`, heads turning to the red light (look-at), per-man speed and time offsets so no two men match.
- B. Morphs only (the old plan): cheapest, but transitions still snap. Fails the brief.
- C. Mixamo: big library, but its terms forbid passing on the raw animation files, and our public repo would contain them.
  Not worth the risk with a CC0 library on the same skeleton (Scout double-checks).
- **Blunt risk:** keyframes typed by an AI from Python look stiff. Rule: **mocap base wherever a clip exists**;
  scripted clips are short layers and holds, and the code layer (breath, sway, noise) keeps holds from freezing.

### 2. Quality bar at cabin distance (what AAA means here)
| Matters most (spend here) | Cheap fakes that pass | Not doing (scope) |
| --- | --- | --- |
| Silhouette in motion: weight, anticipation before standing, follow-through | Plane sway + breathing in code on every man | Facial animation, eyes, lip sync |
| Heads: where each man looks is the strongest "alive" cue | Look-at in code (red light, neighbour, window) | Cloth simulation |
| Hands landing on things (straps, knees, reserve, cable) | 3 hand shapes (relaxed, grip, fist) inside clips | Finger acting |
| Feet planted, no sliding; nothing passes through kit | Gum = small jaw/head rhythm, no mouth model | Per-man unique clips |
| Never two men in sync | Random speed ±10%, offsets, mirrored clips | Physics ragdoll at the door |
| Secondary motion on loose kit (chin strap, static line) | Static line = one dynamic line mesh; jiggle later (C4) | Sound (still parked) |
Faces stay as approved in `?newman` (mix of blackened/streaked/clean); camo detail is NEON-026 in C4.

### 3. Phone cost (budget; ship gate r25c must hold: 60 in cruise, clean locked 30 from flak on)
| Item | Budget | Estimate / note |
| --- | --- | --- |
| Draw calls | +19 main, +19 moon shadow, +19 jump shadow (red→green only) | ~60 today → ≤ 120 worst (guide 250). Each man = 1 mesh, 1 material (vertex colours, as `?newman`) |
| Detail levels | near ≤ 12k tris (6 nearest the camera, re-picked every 0.5 s), far ≈ 4k | both share one skeleton; shadows always drawn from the far mesh |
| GPU, men total | ≤ 2.0 ms cruise · ≤ 3.0 ms red/green | skinning ~0.1M vertices/frame: small on iPhone 17; fragment cost ≈ today's men |
| CPU (JS), men total | ≤ 1.0 ms | 19 mixers × 2–3 clips × ~65 bones; far men animate at half rate |
| Download | ≤ 3 MB for all men files | 3 face variants × near/far + clip files |
**Per-stage test:** C1 ends with a **crowd stress test** (`?ridetest&crowd=19`: 19 copies of the moving mock-up man
replace the old men) *before* we build the real stick. Every later stage: cost ticket in the brief, headless numbers in
Claude's review, the owner's warm `?ridetest` decides (bump `BUILD`). Over budget → fix brief, never merge.

### 4. Workflow (Neon builds, Scout researches and pre-reviews, Claude plans, reviews, owns the core)
- **Contract first** (`tools/blender/README.md`, section "Rig and clips"): one rig file, clips in separate files,
  bone names, origin, root-motion sidecar, checks. Because clips live apart from the man, **several Neon agents author
  clip packs in parallel** with no shared files.
- **Fenced jobs:** one owner per file; each clip pack = 2–3 clips + its own script + its own output. 3–5 Neon agents
  and 1–2 Scout jobs at once, as the owner prefers.
- **Self-checks in Blender, automated** (`anim_check.py`, built in NEON-044, run on every clip): loop seam (first =
  last frame), feet and seat contact drift ≤ 1 cm, kit overlap on the **dressed, slimmed** man at sampled frames
  (reuses the assembler's checks), no scale keys, sidecar written. Plus an 8-frame contact strip JPG per clip.
- **Mock-ups reach the owner only in the game light:** the **Clip lab** (`?animlab`, NEON-045): one man in a real seat in
  the real cabin light, clip picker, loop, slow-motion, A/B compare. Review card = one link + what to look for.
- **Gates:** Neon self-check → Scout QA-002 pre-review (must push, or Claude doesn't wait) → Claude reviews strip +
  check output + lab headless → merge → the owner on the phone. Claude re-runs Blender only when the rig changes.
- **Lessons built in:** 025 (parts fine alone, broken together → checks on the assembled man; Blender studio renders
  lied about the cabin look → judge in game light); 025b (fix rounds on the same branch, Claude prepares it with
  latest main); QA-002 for 025b never pushed (don't wait on Scout); 041 (describe what the code does, show before and
  after side by side); 021 (one allowed file per bullet); Carbon too costly (Neon default); stop rule (a pass with no
  visible change ends that line).

### 5. Keep or redo from tier 4
| Work | Verdict |
| --- | --- |
| NEON-021/022b/023/024 parts, palette, budgets, `?newman` look (tones, rim weights, one-draw merge) | **Keep** |
| `assemble.py` (slim, overlap/gap checks) | **Keep, extend**: export skinned near + far instead of one baked pose (NEON-043). SLIM gets applied *into* the rest pose, widths only, so clips can't undo it |
| `w7_poses.py` poses + fidgets | **Keep** as keyframe material for scripted clips |
| `stick.js` / `stick-moves.js` (instanced swap, timings) | **Redo in C2/C3**: per-man state machine driving clips; timings and exit order kept |
| NEON-032 (all 18 baked + morph fidgets) | **Dropped**, replaced by C2a |
| NEON-027 moments | **Folded** into the C2b clip packs |
| NEON-026 surfaces/face camo | **Keep, moved to C4** (textures must go in one atlas to stay one draw per man) |

### 6. Stages (each a visible jump; ~2–3 short Claude sessions each, Neon does the labour)
- **C1 — One man moves (mock-up gate).** SCOUT-003 sources + licences · NEON-043 skinned rig · NEON-045 Clip lab +
  crowd test · then NEON-044 first clips (seated nervous idle loop, stand up, hook up) + `anim_check.py`.
  *Done when* the owner approves the motion in the lab on his phone and `?ridetest&crowd=19` keeps cruise ≥ 57.
- **C2a — The whole stick breathes.** All 19 skinned men in the ride (old men behind `?oldmen3`), near/far switch,
  3 idle loops spread over the stick, code layer: sway, breath, flinch at bumps, look up at the red light.
- **C2b — Personalities.** Clip packs in parallel: idles (nervous, fidgeter, stoic · praying, sleeping, window) and
  one-offs (glance, buckle check, helmet adjust, wipe face, shift, lean-and-word + nod reply, chocolate bite with
  prop), plus a per-man schedule in code (each man: one idle + his own one-offs on his own timer).
- **C3 — Red light to the door.** Stand up, hook up (static lines appear and ride the cable), check equipment,
  shuffle, door turn and exit, jumpmaster in the door; root motion handed to `stick-moves.js`. *Done when* there is
  no snap anywhere and red/green stay a clean locked 30.
- **C4 — Finish.** NEON-026 surfaces/face camo, jiggle on loose kit, the owner's polish list. Then ship.
### Cast: who does what (draft 5 Dec 19:55, the owner to edit; feeds the C2 schedule)
Seats run front (nearest you, you're the 20th man) to back (door). **Port = the door side.** Men near the front are
the ones you see up close, so the strongest characters sit there. Behaviour sources: `reference/kit-dossier.md`
("What nervous men did": men perched on the seat edge, forearms on the reserve, dozed slumped on the reserve from the
pills, re-checked straps, prayed with rosaries, some were airsick). Faces spread evenly: clean / full / streak.
**Everyone:** flinches at heavy flak bumps (sleepers wake at the first big one and stay awake), looks up at the red
light, breathes and sways with the plane, nobody in step.
| Seat | Main loop (idle) | His own one-offs | Face | Notes |
| --- | --- | --- | --- | --- |
| Port 1 | Nervous: knees bouncing, chewing gum | glances at the door, checks a buckle | streak | nearest you on the door side |
| Port 2 | Praying: head down, rosary in his hands | crosses himself at the red light | clean | |
| Port 3 | Eating: D-ration chocolate, bites, chews | leans over to say a word to Port 4 | full | chocolate bar prop |
| Port 4 | Stoic: still, slow breathing | nods back to Port 3, adjusts his helmet | full | |
| Port 5 | Asleep: slumped forward on his reserve | jolts awake at the first big flak burst | streak | the pills (dossier) |
| Port 6 | Fidgeter: shifts, tugs his chin strap and harness | wipes his face | clean | |
| Port 7 | Staring across at the windows (the flak) | glances back down at his boots | full | |
| Port 8 | Nervous, queasy: hands on reserve, head low, swallowing | wipes his mouth | streak | airsick, shown subtly (no vomit) |
| Port 9 | Stoic: the calm one | checks a buckle, looks at the jump lights | full | first trooper out |
| Jumpmaster | Watches the door and the jump lights, looks down the stick | checks his watch, a word to Port 9 | streak | port seat by the door |
| Starboard 1 | Fidgeter: pats pockets, checks his rifle case | glances at you | full | nearest you on the far side |
| Starboard 2 | Stoic, smoking: slow drags, the ember glows | a word with Starboard 3; stubs it out on the floor when the flak starts (135 s) | clean | talking pair; cigarette prop + ember (glow only, no real light) |
| Starboard 3 | Nervous: hand going to his reserve strap | nods back to Starboard 2 | streak | talking pair |
| Starboard 4 | Praying: hands clasped on his reserve, head bowed | | full | |
| Starboard 5 | Asleep: head back against the wall, mouth open | jolts awake at the first big flak burst | clean | the owner: one of each sleep pose; keep whichever reads better |
| Starboard 6 | Eating: chocolate, slower than Port 3 | breaks off a piece and hands it to Starboard 7 | streak | chocolate prop; **hand-off kept (the owner)** |
| Starboard 7 | Fidgeter: helmet adjusts, shifts weight | wipes his face, takes the offered piece | full | |
| Starboard 8 | Staring across at the windows | | clean | |
| Starboard 9 | Nervous: knees bouncing | looks at the jump lights | full | |
Counts: nervous 4 · fidgeter 3 · stoic 3 (one smoking) · praying 2 · eating 2 · asleep 2 · window 2 · jumpmaster 1.
That's 8 loops + a smoking variant and ~14 one-offs; the C2b clip packs are sized from this table.
**The owner's picks (19:58):** one sleeper of each pose; the chocolate **hand-off stays** and **one man smokes** (both flagged
as extra work). Claude's rule for them: they go in **their own last C2b pack** (hand-off pair clip + cigarette prop and
ember), so the rest of the stick never waits on the two hardest moves. Ember = a tiny glowing point (bloom does the
rest), no real light, so ~0 cost. If the hand-off still doesn't line up after 2 rounds, it falls back to "eats alone".
Scope guard: anything new goes to *Parked*; no new behaviours mid-stage.

## Status — updated 5 Dec 2026 (session 12)
- **Session 12 (review desk): NEON-015d merged** (+ Claude repair: green-light blackout). Earlier: no new pushes. r13 beam notes → NEON-015e (015d was already running). iPhone ~31 fps in
  flak → `?off=` switch added for a phone test. **Stand-up vanishing fixed** (Claude repair, `stick-moves.js`).
- **NEON-015c merged (review desk).** Check PASS. Draws 51–70, tris 373k cabin shots / 463k red-green (was 674k:
  only the active pose casts shadows, ribs and kit bags receive only). Trailer vs 05: beams show in t1, t5, t6 and as a
  big shaft in t4 flashes; t2/t3 men still get no window shapes. Neon kept the starboard moon (lowered to ~7.5°).
  Window-shape line closed per the stop rule; beams stay.
- **QA-001 merged.** 11 faults; Claude: #1 not reproduced, #3 not a fault, #2/4/5/6/7/10 → NEON-015d.
- **SCOUT-001 merged (review desk).** 26 photos, all US Government public domain or Commons CC BY-SA, each in
  SOURCES.md; dossier head to toe with prevalence, positions and noted disagreements (scrim 101st vs bare net 82nd,
  leg bags rare in 505th, crickets disputed), silhouette top 8, seated posture, flight behaviour with sources.
- **NEON-015b merged (review desk, session 11).** On latest main (clean merge over 016–018), check PASS, no page
  errors. Draws 54–74 (cap 110); readout tris 470k cabin shots, **674k at t5/t6** (shadow passes; guide 600k, iPhone
  is the judge). Trailer vs 04: t1 faint cold patch down the aisle; t5 cold floor patches; t6 green spot spills down
  the starboard seats and floor (silhouette weak); t2/t3 unchanged; t4 darker outside flashes; no beams visible
  anywhere. Leak line gone. Claude's test: the shell isn't blocking; a stronger port moon gives a soft wash on the
  men, not window shapes, so the hull isn't occluding between windows. Merged as the shadow foundation (tier 3/4 build
  on it) → **NEON-015c** for patches + beams + tris.
- **NEON-016 merged:** striped wing fills the windows, nacelle, prop disc, exhaust glow. +3 draws, +3k tris. Modest
  but correct. **NEON-018 merged:** bursts bloom, tracer streams, searchlight a soft beam from a hot source (was a
  flat grey wash). +4 draws, +1k tris; flak.js split into flak-bursts/tracers/beams.
- **NEON-017 merged (review desk).** Formation C-47s: nose, fin, invasion stripes, glowing lights; clouds are
  moonlit soft volumes. PASS; draws +1–2, tris +31k (cap +45k). Only t3/t6 trailer shots touch the outside.
- **GROK-007 filed:** one CC0 pick + backup per surface; leather ID unverified, webbing/canvas picks weak.
- **NEON-015 round 1 (review desk):** check PASS, draws 48–64, readout tris up to 623k (includes shadow passes). Only
  t4 changes visibly → fix brief NEON-015b (low moon across the aisle, leak, beams 3× stronger, spot reach for t6).
- **NEON-014 merged (session 10).** `src/core/post.js`: 4× MSAA, half-res bloom, AgX tone mapping, grade pass
  (lift/gamma/gain, tints, vignette, chromatic fringe, luminance-aware grain); pixel ratio 1.5→2; readout counts the
  whole frame. Check PASS; draws +15 (exactly the cap), tris unchanged. Claude's look: grain, grade and vignette show;
  **bloom is subtle** (lamps glow a little, the jump light barely); grades 2 and 3 are close to each other, 1 is clearly
  different. Red look doesn't clip. Honest verdict: the plumbing tier 2 needs, a modest visible change on its own.
  Neon branched before the 012/013 merge; its commit touched only allowed files, so the merge was clean.
- **The owner, round 9 (iPhone):** never under 60 fps at 217k tris. Aisle: "no. They look like the yet-unfinished
  components of a SEPTA bus." Men: big gain, but a long way from AAA. → Tier 2 shadows (rib stripes, window patches)
  is aimed straight at the aisle; tier 3 textures next.
- **NEON-012 + NEON-013 merged (session 9).** Men: smoother, three variants, rim light tinted by the look; they now
  read as men with helmets in every trailer shot. Cabin: trough seat rows, flanged ribs, rivets, bulkhead and placards,
  floor rails, kit bags. Both PASS; draws 26→28; tris 120k→217k (012 +80k within its 200k cap, 013 +19k within +30k).
  Still weak: faces blank, helmets read a bit mushroom-like, the floor goes pale grey in red light. Faces and helmets
  are left for tier 4 (real-model men); floor for tier 3 (textures).
- **GROK-006 filed:** Quaternius CC0 base characters (~13k tris, rigged, glTF) = lead option for tier 4; texture
  section mostly search pages, exact picks deferred to the tier 3 brief.
- **Session 9: Visual upgrade decided** (section above). The owner's round 8 fps report: rarely below 60, no hiccup in flak.
  The owner's picks: film look first, then shadows, surfaces, real-model men; CC0 photo textures; see 3 grades first.

- **Stages 1–6 all rough-built; the whole ride plays with `?story`.**
- **NEON-005 coast + land merged (live).** `outside-land.js`; coast passes under at ~2:08. +1 draw call,
  ~1k triangles. Claude fixed two small things (missing tone-mapping step, fields crawling).
  **Round 3b (Claude):** The owner's iPhone showed hexagon fields, a white flood splotch and the land hiding the searchlights.
  Fixed: land now draws before the flak (render order), boxier irregular fields, darker colours, flood sheen ~5× dimmer.
- **NEON-006 sea merged (live):** no more visible tiling; same draw calls; 512 texture builds in ~0.2 s at load.
- **Neon now works in the repo (Antigravity, branch-and-push).** `AGENTS.md` rewritten for it, `briefs/TEMPLATE.md`
  added, `tools/serve.mjs` (local preview, no packages). Briefs no longer paste code; Neon reads the repo.
- **Lighting is wrong (the owner, 4 Dec):** the back of the cabin reads lighter than the front. Wanted: dramatic, dim,
  low-key light that barely lights the cabin. A few small dim lamps, pools of light and deep shadow, edges of
  helmets and gear catching a rim of light, faces mostly dark, small glowing indicators (his reference: a moody
  film still of troopers lined up in a dark corridor; no light strip down the centre, and much darker).
  Even out front vs back. Measured: the back view is 7–15× brighter than the front (door light + red lamp
  at the back, strong flat fill). **NEON-007 round 1 reviewed (session 5):** front/back now even (a 17.8/17.4, c 12.4/10.6,
  b 10.3/16.3), +2 draws, check PASS, no errors. Not merged: the lamp pools land on the ceiling, the men are flat
  black cut-outs, no visible rim light. **NEON-007b written** (same branch): light the men, 3–4 pools, rim on helmets.
- **NEON-007b merged (session 6):** men now emerge by lit shoulders and harness; even front/back
  (a 17.2/17.0, b 9.3/10.9, c 10.3/9.1); 22 draws, 64.1k tris. Still missing: lit helmet tops; the ceiling is the
  brightest warm area in look a. **NEON-007c written** (new branch from main): spotlights aimed down, helmet rim.
- **Searchlight disc fixed (Claude, session 6):** beams now fade by distance from the whole fuselage, not its
  centre point (`flak.js`, one line). Couldn't force a close pass headless: The owner, watch the back of the cabin in flak.
- **GROK-003 filed** as `reference/ground-at-night.md`, with a review note: no per-fact sources, and its flood
  left/right was wrong (Merderet crosses under the path; Douve is to the right). **NEON-008 written** from the corrected strip.
- **NEON-008 merged (session 6):** new land: hedge lattice around irregular pale fields, two blackout villages,
  Merderet floods crossing under (silver, brightest door side), the Sainte-Mère-Église fire to starboard near the end.
  +0 draw calls, 22.4 KB over two files. Claude made the drowned hedges in the floods faint (they read as tiles).
- **NEON-007c reviewed, not merged:** ceiling now pitch black, so the cabin vanishes into a void; men a bit
  clearer, Look B very saturated red. **The owner: keep 007b, drop 007c.** Lighting done; helmet rim on the polish list.
- **White windows fixed (Claude, session 7):** it was the searchlight window-wash glow in `flak.js` (proved by switching
  pieces off: wash off removes the white-out; bursts off doesn't). Dimmed it to ~¼ (one number): windows now glow pale
  blue on a close pass instead of clipping to white. Both sides and the back were affected, not just starboard.
- **The owner's round 5 (iPhone):** lighting progression works (keep it). Sky looks like twilight before the coast, then
  goes dark at once: cause is the instant look A→C snap at 2:15 (A's sky is lighter/bluer). **NEON-009 written:**
  one steady night outside, cabin changes fade over ~12 s. Terrain: hedges better, but it feels like rural Iowa,
  a road cuts across at random; wants real-feeling ground (real main roads, other features). GROK-003 is vague on
  roads ("exact sequence uncertain"), so this needs real-map research first (**GROK-004 written**, thorough: coordinates, roads as town-to-town chains, relief, rail, woods, pictures; then a Neon land pass).
- **NEON-009 merged (session 7):** one night sky for all looks (look C's), cabin changes fade over 12 s; check PASS,
  same draws. Small miss accepted: a `?story&t=` jump may fade in instead of snapping (testing only).
- **GROK-004b filed:** middle filled (Bricquebec keep, Magneville, Orglandes, Gourbesville…), railway confirmed by the DZ,
  Bricquebec branch line. Claude converted it to game coordinates (×0.239 along, ×0.5 sideways). Finding: the real
  Merderet is in the last ~10 s before the green light, not at 3:00–3:30; Sainte-Mère-Église is ~2 km past the DZ.
  **NEON-010 written:** real layout via a painted map texture (+0 draws). Field zones/orchards = possible NEON-011.
- **The owner, 4 Dec late: the interior is the product.** Most of the ride is spent looking inside the cabin; the cabin
  and the troopers aren't there yet. Not scope creep: it's the finish line itself. Budget headroom is large
  (65k of 300k tris, 26 of 150 draws). Next stage = **interior pass**: references first (GROK-005: C-47 cabin
  detail + 1944 jump kit silhouettes, photos), then a one-trooper mock-up for the owner before rebuilding all 18,
  then the cabin. Work in packs of 2–3 items, two Neon jobs in parallel when files don't overlap.
- **GROK-005 written (session 8):** cabin wall-by-wall (frames, windows, benches, bulkheads, door),
  Whiskey 7 specifics, trooper kit head to toe with how far each item sticks out, seated/standing
  posture, top silhouette features, 10–15 image links. Next: one-trooper mock-up (instanced, so
  ~5k tris per pose is affordable: 18 × 2 poses × 5k = 180k worst case; check). **The owner chose:** Neon builds it in 3D in the real cabin light (seated + standing, `?trooper` close-up camera); **GROK-005 filed** as `reference/interior-and-kit.md` (links mostly dead; the owner's 3 wartime photos in `reference/photos/`; photos show metal bucket seats, not canvas). **NEON-011 written:** new figure in `trooper2.js`, old one behind `?oldmen`, ≤5k tris/pose, +0 draws.
- **NEON-010 merged (session 8):** painted map texture: real road chains between 12 villages, railway, Merderet floods at the end, SME fire to starboard. Check PASS, +0 draws (texture). Watch on iPhone: floods read as one wide lake; villages faint.
- **NEON-011 merged (session 8):** new figure (`trooper2.js`, old via `?oldmen`). Check PASS, draws unchanged, tris 63k→119k. Claude's lit check: outline is bulkier (netted helmet, reserve, pack) but blocky, heads bowed so you see helmet tops, and **in the real cabin light it's nearly indistinguishable from the old figure.** Shape gains are invisible without light on the men → next pass pairs shape round 2 with rim light on the men.
- **Next pass written (session 8), two jobs in parallel:** NEON-012 men round 2 (smoother shapes, faces up, 3 variants via shader masks at +0 draws, subtle rim light tinted by the look); NEON-013 cabin from the owner's photos (trough seat rows with rings, dense ribs + bulkhead panels/door/placards, floor rails + kit bags; +4 draws, +30k tris max). iPhone 17 fps not yet measured with the new men: check it.
- **The owner, round 8 (iPhone):** terrain is "about as good as we can reasonably expect": **land is done.** New men: "a dramatic increase in quality", room to improve (NEON-012). fps not reported yet.
- **Polish list:** helmet rim (now in NEON-012) light (fold into interior pass); ground relief (coastal ridge ~130 m) parked; field zones/orchards if still Iowa.
  Brief camera views: story mode keeps the camera at the seat, so window shots show little land. Claude's land
  check renders with the cabin hidden (`?debug` + `ctx.coast.cross`).
- **Next:** review NEON-012/013 → Visual upgrade tiers 1–4 → ship.

## Decisions
| Date | Decision |
| --- | --- |
| 4 Dec | Look: moody realism (dark, lit by moon, red jump light and flak). Exact preset picked from NEON-001. |
| 4 Dec | Tech: Three.js from a CDN, plain files, no build step, GitHub Pages. |
| 4 Dec | Movement: left-thumb joystick to walk, right-thumb drag to look. |
| 4 Dec | Ends at the door (canopy crack, fade to black). The descent over Sainte-Mère-Église is parked. |
| 4 Dec | ~5 minutes long, not 10. |
| 4 Dec | Helpers early and often: Claude leads and reviews, Neon builds, Grok researches (see Workflow). |
| 4 Dec | ~~Neon has no repo access: paste-in prompts.~~ Replaced the same day by the branch-and-push route below. |
| 4 Dec | Stand-in stick pulled forward into stage 1 while helpers work (lighting files untouched). |
| 4 Dec | Water: option A, Neon fixes our own sea (NEON-006), not three.js `Water`. |
| 4 Dec | Neon works in the repo via Antigravity (branch-and-push); Claude reviews and merges. |
| 4 Dec | Terrain: Grok researches the ground (GROK-003), then Neon rebuilds the land (NEON-008). Priority: hedgerows, moonlit floods, one fire. |
| 4 Dec | Interior pass before shipping: cabin + troopers are where the viewer looks. Packs of 2–3 items, parallel Neon jobs. |
| 5 Dec | **Visual upgrade:** AAA-trailer look, same scope. Tiers: film look → shadows/beams → CC0 textures → real-model men. Fixed trailer shots judge every pass. |
| 5 Dec | Film grade: **1, "War film"** (the owner, round 10). |
| 5 Dec | Outside view upgraded alongside tier 2 (NEON-016/017/018): own wing + engines, formation + clouds, flak. Only what the windows really showed; no new story content. |
| 5 Dec | Tier 4 men: Neon builds them with Blender driven by scripts (headless), from a CC0 base model; proof first (NEON-020). |
| 5 Dec | Tier 4 plan (section above): faces a mix; stick subtle but nervous (morph-target fidgets); parts in parallel, then assembler. Grok retired; Scout (Gemini) for research and QA. |
| 5 Dec | Budget raised (iPhone 17 holds 60 fps with large headroom); CC0/CC-BY files allowed with credits in `assets/CREDITS.md`. |
| 5 Dec | Men base body = Quaternius **Superhero** male (free pack has no regular male), slimmed in the assembler. |
| 5 Dec | Clouds: remove near puffs; far dark deck + one fly-through fog bank at 1:45 (NEON-028). |
| 5 Dec | Formation C-47s: CC0/CC-BY model if Scout finds one (SCOUT-002), else Neon builds one in Blender. |
| 5 Dec | AA fire: three types (20 mm streams that pass us, 37 mm strings, small arms near DZ) (NEON-029). |
| 5 Dec | **Performance:** steady 60 on a warm phone, clean locked 30 fallback; measure first (`?bench` v2), then cut. See Performance plan. |
| 5 Dec | ~~fps cost ticket:~~ (replaced by the ms cost ticket in Performance plan) no pass may lower the owner's `?bench` flak number; men ≤ 12k near (~6 nearest) / ≈ 4k far. Auto-resolution stays as safety net. |
| 5 Dec | **Crew plan:** skinned men + clips (UAL CC0 mocap base, Neon-scripted layers, code reactions); one-man mock-up in a Clip lab first; stages C1–C4. Morph-only fidgets dropped. |
| 4 Dec | Story skeleton (`director.js`, `?story`) built overnight as the backbone for stages 5–6; content still to come. |

## Stages
Each stage ends with something on the phone. Don't start the next one until the current one is done.
1. **Setup + look.** Repo, live link, plan, review page, blockout, controls. *Done when* the look is picked from NEON-001 and the references from GROK-001 are in.
2. **The cabin + stand-ins.** Real C-47 interior (benches, ribs, door, jump lights, anchor line, bulkhead) **plus 18 plain stand-in figures** (stand-ins already in, 4 Dec). *Done when* the owner's iPhone holds the budget with all of it.
3. **The night outside.** Moonlit sea and coast, cloud banks, formation C-47s with lights, engine drone and vibration.
4. **The stick.** The stand-ins become paratroopers with idle motion; jumpmaster; a few lines.
5. **The run-in.** Flak, tracers, searchlights, the plane bucks; red light; stand up, hook up, sound off.
6. **The jump.** Green light, the stick shuffles out, you step out, canopy crack, fade.
7. **Visual upgrade** (from 5 Dec): the four tiers above. Then ship it.

## Performance plan (performance chat owns this; replaces the old fps notes, 5 Dec session 13)
**Where we are:** iPhone 17 slid 60 → 40 (r12) → 35 (r13) → 31 (r14) in flak. Two phone tests:
- `?bench` (r16, story **frozen** at t=215, phone already warm): `all 60/59 · beams off 60/59 · flak off 31/29 ·
  shadows off 32/30 · film look off 43/59 · pr 1.5 60/56 · all again 31/29`.
- `?ridetest` (r18, **live** ride from t=130): `cruise 57/56 pr2 · flak 46/36 · red 43/38 · green 41/38`, all at
  **pr 1.25**; autores stepped 2 → 1.75 → 1.5 → 1.25 at 150/152/154 s, i.e. within 4 s of the flak starting.

**What the two tests prove together:**
1. **Heat is real.** In r16 the same frozen scene ran 60 for ~20 s, then 31. Nothing changed but time.
2. **Pixels are only part of it.** On the frozen scene, sharpness 1.5 brought 60 back. In the live ride, even 1.25
   (60% fewer pixels than 2) can't hold 60 in flak. So the live ride carries a cost that **doesn't shrink with
   resolution**: per-frame JavaScript (flak, tracers, beams, clouds rebuilding and re-uploading their data every
   frame), the two shadow maps (fixed size: moon 2048², jump spot 1024², every caster drawn again each frame), or
   draw calls that grow in flak. Which one is unknown: **measure, don't guess** (P0).
3. **We're close to the edge, not far over.** Averages of 41–46 with slow-5% of 36–38 mean frames mixing 60 and
   30: frame times hovering around 17 ms. A few milliseconds back is enough for 60.
4. **Safari shows only 60 or 30.** A 17 ms frame waits for the next refresh, so fps tests can't show *how far* over
   we are, and switching off one part that saves 2 ms looks like "no effect". That's why pass-by-pass patching failed.
5. **Autores has a bug that makes it worse:** each sharpness change rebuilds the film-look buffers (a hitch), the
   next 2-second check sees that hitch as low fps and steps down again. It slid to the floor in 4 s and never came
   back up. 1.25 also looks soft and didn't help.
6. **Where the cost probably sits (from the code, to confirm in P0):** pixel ratio 2 on a 3× screen (~1.4 M pixels)
   × 4× MSAA into a half-float target; **11 live lights** on every lit pixel (moon, hemi, red, red spot, door, rear
   and front fill, 4 lamps) with photo textures and normal maps; two shadow maps redrawn every frame; stacked
   see-through glow (beams, haze, searchlight wash, flak, tracers, clouds); bloom + output + grade = three more
   full-screen passes; and per-frame JavaScript in flak.

**Target (the owner, 5 Dec):** **steady 60 on a warm phone** (after 10 min of play), never bouncing between 60
and 30. If a moment can't hold 60, it drops to a **clean locked 30**, not a judder. Measured as GPU+render time per
frame: **≤ 12 ms on a warm phone** (16.7 ms is the limit; the gap is heat margin).

**Per-frame budget, warm phone. Measured = r19 `?bench` v2 (iPhone 17, 3-min soak, pr 2, flak live, t=215;
70 draws, 463k tris). Each reading is "all on" minus "that part off"; noise ≈ ±2–3 ms (men-off read *slower*).**
| System | Budget ms | Measured ms | Notes |
| --- | --- | --- | --- |
| Shadow maps (redraw) | 1.5 | **3.4** | moon 2048² + jump spot 1024², PCFSoft. Bench only stopped the redraw; the soft-shadow *sampling* on every lit pixel is still inside "main pass" |
| Main pass: cabin + outside + lights | 3.5 | **≈ 26** | everything left once the parts below are removed. **The problem.** 11 live lights × photo textures + normal maps × ~1.4 M px × 4× MSAA. Not split yet (bench v3) |
| Men, tier 4 | 2.0 | **< 1** | within noise; cheap so far |
| Glow effects | 1.5 | **0.7** | beams 0.3 + flak 0.4 |
| Film look | 2.0 | **2.6** | bloom + output + grade |
| Spare | 1.5 | – | heat drift alone: all → all2 +1.7 ms in ~1.5 min |
| **Total** | **12.0** | **32.6** | **≈ 2.7× over.** Locked ~29 fps. |
| JS per frame (CPU) | ≤ 4 | **0.1–0.3** | CPU is not the problem: per-frame JS theory disproved |
Sharpness: pr 1.75 −2.5 ms, pr 1.5 −6.8 ms (→ 25.8, still 36 fps). **Lesson (r19):** r18's 41–46 fps was at pr 1.25
and not soaked; warm at pr 2 we're nearly 3× over, not "close to the edge". Pixel cuts alone can't get there; the
per-pixel lighting (light count + soft-shadow sampling) is the lever. Save → `perf/` didn't land (the owner pasted into the
note box as `feedback/r19-calm-beams`); Copy route is fine, fix later.
Guides stay: draw calls ≤ 250, triangles ≤ 600k, download ≤ 40 MB, JS files ≤ 15 KB, assets ≤ 2 MB.

**Pile-up rules (all glow and see-through effects, incl. NEON-028/029 and later briefs):** at any spot on screen no more
than 3 see-through layers overlap; big soft shapes (haze, fog bank, searchlight wash) cover ≤ 25% of the screen at
once or draw at lower resolution; each effect has a fixed maximum count. Every brief with glow quotes these rules.

**Structural options (cost saved is an estimate until P0; visual risk; effort):**
| Option | Saves | Visual risk | Effort / who |
| --- | --- | --- | --- |
| A. Sharpness plan: start at pr 1.5 (proven 60 warm), slight sharpening in the grade, autores only for emergencies | large (~40% of pixel work) | low (grain hides it) | small, Claude core |
| B. Leaner film look: bloom on 3 smaller steps instead of 5, output + grade merged into one pass | 1–2 ms | low | small, Claude core |
| C. Shadow refresh: cabin parts redraw only when the plane banks; men's shadows ~20 times a second | ~1 ms | low (tiny stutter on banking) | small, Claude core |
| D. Fix autores (ignore the hitch after a change, floor 1.5) + clean locked-30 fallback instead of 40-ish judder | removes judder and the slide | none | small, Claude core |
| E. Light diet: 11 live lights → ~5; fills folded into one ambient term, moon shadow 1024² tighter | 1–3 ms | medium (look must match) | medium, Neon after 015e |
| F. Pile-up caps on glow effects (rules above) | 0.5–2 ms in flak | low–medium | small per brief |
| G. Lighting worked out in advance (baked in Blender): cabin lightmaps per light group (warm lamps, red, green, moon) mixed live, with soft contact shadow (AO) | 2–4 ms | medium, and a likely visual **gain** (AO reads as AAA) | large, Neon Blender, 2–3 jobs |

**Automatic speed test (`?bench` v2, P0):** one link, phone down for ~6 minutes. (1) **Heat soak**: 3 min of the
full flak scene so it measures the warm phone. (2) Runs the **live** flak stretch (looped, not frozen) and, for each system
switched off in turn, times two things separately: the JavaScript per frame (CPU) and the drawing with the GPU forced to
finish (`readPixels` of 1 pixel). Real milliseconds instead of the 60/30 cliff, and CPU vs GPU answered. (3) Repeats at
pr 2, 1.75 and 1.5. (4) Saves one result record: to the review page (`perf/` collection) if the link route works,
otherwise one-tap Copy as today. Claude reads `perf/` at the start of every performance session.
**Before each phone test:** Low Power Mode off, not charging, case off if it's thick, note "cold" or "warm".

**Stages (each ends with a warm-phone number):**
- **P0 Measure** (Claude, core only): `?bench` v2 + save route **built 5 Dec**, plus option D (autores fix + 30 lock). The owner runs it. Fills the budget table with
  real numbers. *Done when* we know each system's ms on a warm phone.
- **P1 Core quick wins** (Claude, core only, safe alongside 015e): options A–D. **Built 5 Dec s14:** A (start 1.5, no sharpening yet), B part (2nd buffer no MSAA), C (shadows every 2nd frame), D done in P0; plus `?bench` v3. *Done when* `?ridetest` on a warm
  phone shows 60 avg / ≥ 50 low in every part, or a clean 30 where it can't.
- **P2 After NEON-015e merges:** (E part 1 = NEON-040, merged 5 Dec s16) E + F as one Neon pack (lighting.js, shadows.js, beams.js), look must match the
  trailer shots; pile-up rules added to 028/029 reviews. *Done when* warm bench total ≤ 12 ms in flak.
- **P3 Baked cabin light** (G): **parked 5 Dec (usage); NEON-042 mock-up parked too (lighting parked, 19:50)**. Was: only if P2 leaves < 1.5 ms spare, or as a tier 3½ visual upgrade. Mock-up first.
- **P4 Men** (tier 4): each men job gets a cost ticket in ms from `?bench` v2 (≤ 2 ms total), not just tris.
- **Ship gate:** after 10 minutes of play, `?ridetest` holds the target in cruise, flak, red and green. **Met 5 Dec (r25c).**

**Cost ticket (every pass, replaces "no pass may lower `?bench` flak"):** the brief states its ms budget; Claude's
review runs the headless check; the owner's warm `?bench` v2 decides. Over budget → fix brief, not merge.

**fps history (iPhone 17)**
| Date | Build | iPhone fps | Draws / tris |
| --- | --- | --- | --- |
| 4 Dec | Blockout cabin | steady 59–60 | 21 / 3.5k |
| 5 Dec | Round 8–10: real map, men round 2, film look | 60, steady in flak | 26–43 / 120–217k |
| 5 Dec | r12 shadows | 60, later ~40 | 51–74 / 373–674k |
| 5 Dec | r13–r14 beams | 35 → 31 in flak | – |
| 5 Dec | r16 `?bench` (warm, frozen) | 60 for ~20 s, then 31; pr 1.5 → 60 | – |
| 5 Dec | r18 `?ridetest` (live) | cruise 57; flak 46/36, red 43, green 41, all at pr 1.25 | – |
| 5 Dec | r19 `?bench` v2 (3-min soak, pr 2) | 29 all phases; 32.6 ms draw; pr 1.5 → 36 fps / 25.8 ms | 70 / 463k |
| 5 Dec | r21 `?bench` v4 (warm, pr 1.5) | 39 fps; all-on 24.5 → 22.5 ms; shadows off −11 (restore failed after) | 70 / 463k |
| 5 Dec | NEON-040 merged, r23 bench v5 (warm, pr 1.5) | flips 41 ↔ 60 with everything on; ends at 60 | 65 / 452k |
| 5 Dec | r24 `?ridetest` (warm, pr 1.5) | cruise 59/56; flak 38/29, red 31/29, green 30/29 (30 lock from 151 s) → clean 30 accepted | 65 / 452k |
| 5 Dec | r25c `?ridetest` ship check (warm, pr 1.5, lock hold) | cruise 57/56; flak/red/green locked 30 (lows 29), one lock-on, smooth → **ship gate met** | ~50–63 / 260–500k (headless) |

## Workflow
- **Save as you go (usage cap; only when the owner says he's near the cap).** Every reply that changes anything: commit and push it before the reply
  ends, and overwrite *Right now* above with where things stand and the exact next step. Before any long
  step (a review, a brief, a build), push what's done first and note the step in *Right now*. Work only
  lives in the repo (and the review page), never only in the chat, so a chat cut off mid-reply loses at
  most the step in progress. The same restart prompt always works: *"Whiskey 7: resume. Read PLAN.md in the whiskey-7 repo, starting with 'Right now', and the review page feedback. Carry on from the next step. Save as you go."*
- **Sessions stay short.** When a chat gets long enough to waste usage (roughly: a stage or two of work, lots of screenshots, or hours of back-and-forth), Claude says so and gives the owner a ready-to-paste prompt for a new chat that starts from this plan.
- **Claude (chief of staff):** plans, writes one brief per task in `briefs/`, checks, commits,
  keeps this plan current, and is **accountable for everything that lands on `main`**. Repairs:
  by default fixes go back to the helper as a numbered list in a follow-up prompt (it spends its
  usage, not Claude's). Claude repairs directly when that's quicker than another round, when the
  problem is in the foundation (core code, module contract, performance), or after two rounds.
  Every Claude repair is logged below.
- **Neon (Antigravity on the owner's computer, in the repo):** builds on its own `neon/NNN-…` branch,
  checks its result in its browser, runs `tools/check.mjs`, pushes the branch. Never touches `main`.
  Briefs follow `briefs/TEMPLATE.md`; the full route and rules are in `AGENTS.md`.
- **Scout** (Gemini 4 Hydrogen in Antigravity; replaced Grok 5 Dec): research (`SCOUT-NNN`) and testing (`QA-NNN`) on
  `scout/…` branches, no code. Writes `reference/`, `qa/`, `review/`.
- **The owner:** the starter and the tester.
  1. New Antigravity conversation in the whiskey-7 folder: "Do brief NEON-NNN."
  2. When Neon says it pushed, tell Claude: "Neon pushed NEON-NNN."
  3. Claude reviews the branch (`check.mjs`, `shoot.mjs`), merges or writes a fix brief `NEON-NNNb`.
     The owner tests the live link on the iPhone; notes go in the review page.
- **Neon briefs are packs of 2–3 related items by default** (judged in the same screenshots). A single-item brief needs a reason written in it (e.g. a mock-up the owner must see first). NEON-011 was single-item; next interior pack: photo-accurate metal bucket-seat rows + floor kit bags + (with the 011 result) the rest of the stick.
- Neon and Grok can run at the same time; two Neon tasks can too if their allowed files don't overlap.
- Anything new ("let's also add…") goes in *Parked* below and gets decided the next day, not mid-stage.

## Helper log (does delegating pay off?)
| Task | Who | Rounds | Claude repairs | Result |
| --- | --- | --- | --- | --- |
| NEON-060 formation + clouds | Neon | 1 | none | merged 10 Dec 23:35; clean |
| NEON-059 green light to the door | Neon | 1 | none (Claude resolved the main.js module-list conflict with 057) | merged 10 Dec 22:50 |
| NEON-057 opening + end card | Neon | 1 | none (Claude removed a duplicate credit row) | merged 10 Dec 22:30; clean |
| NEON-058 cabin sound bed | Neon | 1 | none | merged 10 Dec 22:20; clean, measured spectrum/levels/nodes, honest ? on iOS |
| NEON-056 flak shudder + flinch + sound | Neon | 1 | 1 line: jolt delayed to the sound's arrival | merged 10 Dec 21:50; clean, in its files, honest self-check (sound marked ?) |
| NEON-044b clip fixes | Neon (ran on Hydrogen by mistake) | 1 | Claude ran clip_probe/check (no Node on Mac); crew.js fallback fix | merged 6 Dec 12:40; core bug fixed, 3 small leftovers to packs |
| NEON-047 props + NEON-049 static lines | Neon (remote) | 1 each | none | merged 6 Dec 13:45; clean, first time |
| SCOUT-004 motion notes | Scout | 1 | none (report only; all 19 behaviours, 14 base clips all real UAL names, real sources) | merged 6 Dec 12:30; `reference/motion-notes.md` feeds the C2b clip-pack briefs |
| QA-002 for NEON-046 | Scout | 1 | none | pushed after the merge; READY, agrees with Claude; adds: placeholder head-turn clip shows a raised arm until clips land |
| NEON-048 crew schedule | Neon (remote) | 1 | 1 tiny Claude repair (stop faded idle) | merged 6 Dec 14:30; clean, in its files |
| QA-002 for NEON-048 | Scout | 1 (cut short by cap) | none | pushed before review; READY; caught the unstopped idle, readout oddity |
| NEON-046 crew runtime (`?crew`) | Neon | 1 | none (Scout QA-002 not pushed, didn't wait; Neon had no node, check.mjs re-run by Claude = PASS; jump light read from lamp colours since `ctx.lighting` doesn't expose it; face-edge rim lines are the rig's, same in `crowd=19` → C4) | merged 6 Dec (C2a code); +30 draws cruise, 0.3–0.7 ms JS headless; probe: all 19 flinch on a bump, look up ~2–5 s after red, back down |
| NEON-044 first clips + anim_check | Neon | 1 | none (Claude built `tools/clip_probe.mjs` to measure in game) | 6 Dec: not merged; pelvis wrong in every clip (float 77 cm, pop 75 cm) → 044b |
| NEON-025 assembler + mock-up man | Neon | 1 so far | none | 5 Dec: not merged; floating kit, unreadable in cabin → 025b |
| NEON-040 light diet (perf) | Neon | 1 | **Yes, small:** placards back to receiving shadows (glowed at red). Neon's receiver cut was cautious but correctly reasoned. | merged 5 Dec (performance) |
| NEON-028 clouds deck + fog bank | Neon | 1 | none | merged 5 Dec (strategy); puffs gone, bank reads |
| NEON-029 three AA types | Neon | 1 | none | merged 5 Dec (strategy); same draw, ≤1.5× count |
| NEON-022 helmet | Neon | 1 | none (rebuilt here to verify); fixes → 022b | merged 5 Dec |
| NEON-001 looks | Neon | 1 | **Yes:** reply cut off mid-`lighting.js`, no `looks.js`. Claude finished both (~150 lines), then retuned the looks for the new cabin. Lesson: briefs now ask Neon to stop at a clean point and say CONTINUE NEXT. | merged 4 Dec |
| GROK-001 references | Grok | 1 | none (review note added: modern-manual commands, vague photo links) | merged 4 Dec |
| NEON-002 outside | Neon | 1 (2nd chat; 1st got NEON-001 by mistake) | Minor: split the 29 KB file into four files under 15 KB, registered the module. Code itself unchanged. Excellent work: +4 draw calls, ~6k triangles. | merged 4 Dec |
| NEON-003 trooper figure (seated + standing) | Neon | 1 | Minor: wired both poses into `stick.js` (old box men kept behind `?boxmen`). Code unchanged. ~1,500 triangles per pose vs 1,200 asked; accepted (scene total ~61k of 300k). | merged 4 Dec |
| NEON-004 flak outside | Neon | 1 | none: registered the module only. 14.8 KB, +3 draw calls. Bursts, smoke, tracers and sweeping searchlights all work with the story's hooks. | merged 4 Dec |
| GROK-002 views & stick | Grok | 1 | none. Led to two fixes by Claude: formation moved behind us (W7 led its serial), moon lowered to ~22°. | merged 4 Dec |
| Round 2 fixes (windows, light, searchlights) | Claude | – | – | done 4 Dec (foundation + one-line tweak; quicker than a Neon round) |
| NEON-005 coast + land | Neon | 1 | Minor: added the tone-mapping/colour includes the other outside shaders use (land would have been far too dark next to the sea); swapped scrolling noise for static on the fields; registered the module. Good work otherwise: +1 draw call, 12.7 KB. | merged 4 Dec; **round 3b Claude repair** after iPhone test: render order (my brief never gave the flak's draw order), hex-looking fields, flood far too bright (partly my tone-mapping fix brightening Neon's colours). Lesson: review looks at full size, and send Neon screenshots in follow-ups. |
| NEON-006 sea tiling | Neon | 1 (reply came in two parts) | none. 5 rotated layers + macro patches, 18.6 KB over two files, +0 draw calls. | merged 4 Dec |
| NEON-007 cabin lighting | Neon | 2 (007, 007b) | Minor: branch was cut before the 007b brief reached main, so `check.mjs` couldn't find the brief; Claude copied Neon's 3 files onto main instead of merging. Lesson: fix-round briefs now start a fresh branch from main. | 007b merged 4 Dec; 007c (helmets, ceiling) written |
| NEON-008 land rebuild | Neon | 1 | Minor: faded the drowned hedges in the floods (one line). Strong work; my brief's camera views were poor, not Neon's fault. | merged 4 Dec |
| NEON-007c helmets/ceiling | Neon | 1 | none | dropped 4 Dec: overshot (black ceiling); the owner kept 007b |
| GROK-003 ground | Grok | 1 | none; review note (no sources, flood sides wrong) | filed 4 Dec |
| NEON-009 night sky | Neon | 1 | none | merged 4 Dec |
| GROK-004 real ground | Grok | 2 (004, 004b; plus an Expert re-run, not worth it) | none; review note: start/end good, km 8–32 empty, railway doubtful, sources are names not links | filed as `reference/real-ground.md` |
| NEON-010 real layout | Neon | 1 | none | merged 5 Dec |
| NEON-011 trooper mock-up | Neon | 1 | none | merged 5 Dec; better outline but blocky and invisible in cabin light |
| GROK-005 interior + kit | Grok | 1 | none; review note: links dead, seats wrong (canvas vs metal), numbers thin; silhouette ranking good | filed 4 Dec |
| NEON-012 men round 2 | Neon | 1 | none | merged 5 Dec; clear gain in every trailer shot |
| NEON-013 cabin from photos | Neon | 1 | none | merged 5 Dec; +2 draws, +19k tris |
| GROK-006 CC0 sources | Grok | 1 | none; review note: Part B good, Part A mostly search pages | filed 5 Dec |
| NEON-014 film look | Neon | 1 | none (Claude added a grade argument to `tools/shoot.mjs` trailer mode) | merged 5 Dec; bloom subtle, grades 2/3 similar |
| NEON-015 shadows + beams | Neon | 1 so far | none | 5 Dec: not merged; 1 of 6 trailer shots improved → NEON-015b |
| NEON-017 formation + clouds | Neon | 1 | none | merged 5 Dec; clear gain at the door |
| GROK-007 tier 3 textures | Grok | 1 | none; review note (leather unverified, webbing/canvas picks weak) | filed 5 Dec |
| NEON-016 own wing + engines | Neon | 1 | none | merged 5 Dec |
| NEON-018 flak at trailer quality | Neon | 1 | none | merged 5 Dec; clear gain at the door |
| NEON-015 shadows + beams | Neon | 2 (015, 015b) | none; Claude diagnosed for 015c | 015b merged 5 Dec as foundation; patches on men + beams still missing → 015c (last round) |
| NEON-015c window light + beams | Neon | 1 | none | merged 5 Dec; beams yes, window shapes no (line closed) |
| NEON-045 Clip lab + crowd test | Neon | 1 | none (Scout QA-002 not pushed, didn't wait; lab hides the old man in its seat via `ctx.stick.mesh` = harmless contract stretch; `endOffset` untested until 044; anim-lab.js 15.2 KB, split before growing) | merged 5 Dec (crew C1); 19 men = 38 draws, 0.36 ms JS headless |
| NEON-043 skinned rig | Neon | 1 | none (Scout QA-002 READY, rebuilt live; helmet gap 2.02/2.0 cm from Draco accepted; clavicle slim dropped to keep bone lengths, judge shoulders in lab) | merged 5 Dec (crew C1); clean, contract met first time |
| SCOUT-003 animation sources | Claude (the owner ran it as Scout's brief) | 1 | none; branch predated the cast commit, only the report taken | merged 5 Dec (crew C1); clear, evidence-backed; key finding: 43 clips/pack, rest angles differ → NEON-044 brief updated |
| QA-001 full ride | Scout | 1 | Claude kept 6 shots, triaged faults | merged 5 Dec; useful; 2 of 11 were false |
| SCOUT-001 kit dossier | Scout | 1 | Claude: removed 1 modern photo labelled 1944, fixed jump-suit fabric (poplin, not HBT), marked helmet stencil unverified | merged 5 Dec; solid, on time |
| NEON-020 Blender proof | Neon | 1 | none | merged 5 Dec (strategy chat); pipeline works end to end; used the *superhero* male base, hands float |
| NEON-015d dark not black + QA fixes | Neon | 1 | Minor: green light switched every cabin lamp off (cabin went black); Claude made them dim and cold instead (one line) | merged 5 Dec; t1–t4 clearly better |
| NEON-019 cabin surfaces (tier 3) | Neon | 1 | none | merged 5 Dec; visible in all six trailer shots, +0 draws |
| NEON-021 body, suit, faces, poses | Neon (Carbon trial) | 1 | none (brief's allowed-files line listed 3 files in one bullet, so `check.mjs` flagged 2: brief's fault) | merged 5 Dec (strategy); faces → 026 |
| NEON-023 chutes + harness | Neon | 1 | none | merged 5 Dec (strategy); collisions with gear → 025 |
| NEON-024 carried gear | Neon | 1 | none | merged 5 Dec (strategy); musette/Griswold placement → 025 |
| Auto resolution (fps) + `?bench` | Claude | – | – | done 5 Dec: core; bench showed GPU edge at pr 2, no single part to blame |
| Stand-up vanishing men (QA-001 #1, the owner r14) | Claude | – | – | done 5 Dec: seated men hidden before standing ones appeared; quicker than a brief |
| Black tail + automated ride test (the owner r17) | Claude | – | – | done 5 Dec: rearFill ×4.5; `?ridetest` one-line fps report |
| Performance P0: `?bench` v2, autores fix, 30 lock | Claude | – | – | done 5 Dec (performance chat); waiting on the owner's warm run |
| White windows (searchlight wash) | Claude | – | – | done 4 Dec (one number in `flak.js`; quicker than a brief) |
| Stand-in stick | Claude | – | – | done 4 Dec (pulled forward, not delegated) |

## Parked
- **Sound plan (agreed 6 Dec, session 25; starts only after C4, nothing before, not even Scout).**
  Bar: AAA trailer, phone-first, headphones-first mix with a "best with headphones" note at boarding,
  checked on the iPhone speaker every stage (add 100–400 Hz engine content; today's 51 Hz drone is
  inaudible on the speaker). Ends as you go out the door (the canopy stays with the stage 7 item below).
  - **Picks:** hybrid sources (CC0 / CC-BY recordings for beds and one-shots, code layers for what
    reacts: door distance, swerves, flak variety). Voices from an **AI voice service with invented
    voices only** (no cloned or sound-alike real people); the owner generates them from a line sheet Claude
    writes. The service's terms must allow public hosting of the files. Credit every file in
    `assets/CREDITS.md`.
  - **Sources:** Freesound (CC0 filter, free login needed), OpenGameArt CC0. Not Sonniss, Pixabay, BBC
    or YouTube (their terms bar raw files in a public repo).
  - **Phone budget / ship gate:** ≤ 4 MB audio download, ≤ 40 MB decoded, ≤ 12 overlapping sounds, no
    3D (HRTF) panning, ≤ 2 fps lost in flak vs `&nosound`, plays on the silent switch, resumes after
    lock or a call, all timing on the audio clock (not `setTimeout`).
  - **Beats:** cold-open engine swell → cruise bed (engines beating, rattles, door roar by distance,
    small human sounds) → cloud gusts and engine surges → flak (far: late low thuds; near: crack plus
    shrapnel pings, shouts) → jumpmaster commands with ducking → stand up and hook-up foley → sound-off
    #20 (you) toward the door → GO: boots, static lines slapping the hull, roar → silence on the end card.
  - **Stages (each Neon job touches sound files only):**
    - S0 Scout: SCOUT-A what it sounded like (accounts, exact commands, any bell); SCOUT-B CC0 shortlist
      per sound (link, licence, length, loops cleanly?); SCOUT-C AI voice services' terms compared.
    - S1 Neon: split `sound.js` into core / bed / fx, file loader with budgets, resume fix, `?soundlab`
      (a button per sound plus a memory readout), the new cruise bed. *Done when* the owner approves cruise
      on headphones and speaker.
    - S2 Neon: near/far flak and hull hits, synced to the visible bursts.
    - S3 the owner + Neon: AI voices (jumpmaster, sound-off), men's foley hooked to crew events.
    - S4 Neon: door, exit, cold-open swell, final mix, ship gate.
  - **Phone check each stage (~5 min):** headphones, speaker, silent switch on, lock/unlock, one flak
    ride with the fps readout.
- A cinematic camera mode (`?trailer`, cuts and dolly shots) for a real trailer video. Scope growth: decide after the Visual upgrade.
- Parachute descent over Sainte-Mère-Église (possible stage 7 after shipping).
- Tilt-the-phone-to-look option.
- You can walk through the seated men's boots (they reach into the aisle, as in the real plane).
  Narrow the walk area or add simple collision in stage 2 or 4.

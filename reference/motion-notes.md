# Motion Notes for the 19 Men (SCOUT-004)

Practical timing, key poses, and silhouette cues for Neon's ~15 clip-pack animations.
Assumed seated baseline: C-47 pressed-metal bucket seat **~0.47 m** high; **~40 kg** of kit (T-5 main pack pushing torso ~15 cm forward off the wall, T-5 chest reserve projecting 12–15 cm over the lap, B-4 Mae West thickening the collar/chest, stuffed thigh pockets and M7 gas-mask bag keeping knees splayed ~25–35°). Because of the main pack, seated men perch on the front edge of the seat with weight slightly forward.

---

## 1. Nervous knee bounce
- **Timing:** **3.0–4.5 beats/s** (3.0–4.5 Hz, ~0.22–0.33 s per up-down cycle). Irregular bursts: 6–14 bounces (2–4 s), then a sudden freeze for **1.5–4.0 s** (listening to an engine miss or flak), then resumes at a slightly different tempo. Usually **one leg** (right or left heel lifted 2–3 cm off the floor), rarely both in lockstep.
- **Key poses (4):**
  1. *Rest / freeze:* Spine pitched +10° forward, forearms resting on top of the reserve, both boots flat, knees splayed ~30°.
  2. *Ball-of-foot drive (peak):* Heel lifts **2–3 cm**; knee rises **3–4 cm**; thigh flexes +4–5° at the hip; slight sympathetic 1°–2° tremor in the reserve/forearms.
  3. *Drop (trough):* Heel drops back to 0.5 cm above floor (rarely slams flat during a burst); knee snaps down slightly faster than it rose (60% up / 40% down).
  4. *Break / shift:* Heel plants flat, toes tap once or ankle rolls outward 5°, then stillness for 2 s before the next burst.
- **What makes it read at 2–3 m:** The **vertical bob of the knee/thigh pocket** and the **tiny sympathetic quiver of the forearm/helmet** against the steady neighbour beside him.
- **Base clip:** `Sitting_Idle_Loop` (UAL1, 1.67 s) + scripted ankle/knee bounce layer (or scripted).
- **Sources:**
  - [Leg fidgeting during prolonged sitting (PMC8231734)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8231734/) — intermittent 2.5 min on/off bouts, soleus/calf driven.
  - [The metabolic effects of habitual leg shaking (PMC11045920)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11045920/) — soleus/gastrocnemius endurance without fatigue.
  - [Leg stereotypy syndrome kinematic analysis (ResearchGate 381549132)](https://www.researchgate.net/publication/381549132_Leg_stereotypy_syndrome_phenomenological_and_quantitative_analysis) — seated repetitive leg oscillation 2.7–6.5 Hz.

## 2. Chewing gum
- **Timing:** **1.1–1.6 chews/s** (~0.63–0.90 s per cycle), steady individual pace in bouts of **8–20 s** separated by **2–5 s** pauses (holding gum in cheek or swallowing). Every 6–10 chews, a slightly wider **jaw-roll** (+0.15 s).
- **Key poses (3):**
  1. *Jaw closed / neutral:* Head pitched down ~5–10° (or turned 10° toward aisle), chin level, shoulders slightly hunched (+5°).
  2. *Open stroke (35% of cycle):* Chin/jaw drops **1–1.5 cm** (~6–8°); head pitches **+1.5°** up in subtle counter-balance; neck muscles tense slightly.
  3. *Occlusion / grind (65% of cycle):* Jaw closes firmly with a 2–3 mm lateral shift; head settles back down 1.5°; tiny 1° chin-strap tug if strapped.
- **What makes it read at 2–3 m:** Without a mouth rig, it reads through the **micro-nod of the chin/helmet rim** (1.5–2° at ~1.4 Hz) and the **rhythm contrast** against a still neighbour.
- **Base clip:** `Sitting_Idle_Loop` (UAL1) + scripted head/jaw micro-nod layer (or code layer on `Head` / `neck_01`).
- **Sources:**
  - [Time-frequency analysis of chewing activity in the natural environment (PubMed 21810620)](https://pubmed.ncbi.nlm.nih.gov/21810620/) — mean 1.57 Hz (0.94–2.17 Hz), mean bout 13.0 s.
  - [Coherence analysis of jaw and neck muscle coordination during gum chewing (JOMP 2023)](https://www.journalomp.org/journal/view.html?doi=10.14476/jomp.2023.48.4.159) — 1.0–1.25 Hz natural gum chewing, neck muscle co-activation.

## 3. Praying with a rosary
- **Timing:** **1.8–2.5 s per bead** (thumb-and-forefinger advance), with a **4–6 s** pause on the crucifix or decade bead. Total loop **8–12 s** (3–4 beads + pause). Subtle **breathing sway** at 10–12 breaths/min (5–6 s cycle).
- **Key poses (4):**
  1. *Bowed hold:* Spine flexed **+15–20°** forward; head bowed **30–35°** down (helmet rim hides face); elbows tucked tight into ribs/sides; both hands held **just above the top of the reserve** (chest height), right thumb and forefinger pinched together.
  2. *Bead advance (0.4 s):* Right thumb slides **1.5–2 cm** along fingers, wrist rotates 10° inward; left hand steadies the loop; head dips **+2°** on the silent word.
  3. *Lip/chin touch (occasional, 1.5 s):* Both hands lift **6–8 cm** toward chin/mouth (crucifix or knuckle press), elbows lift slightly off ribs, head bows another 5°.
  4. *Return & hold:* Hands lower back onto the upper reserve, shoulders drop 1 cm on a slow exhale.
- **What makes it read at 2–3 m:** The **deep 30–35° helmet bow** (distinctive round shell top facing the aisle) and the **tiny, deliberate thumb/wrist twitch** at chest height.
- **Base clip:** Scripted (no prayer clip in UAL1/UAL2; start from `Sitting_Idle_Loop` spine/legs).
- **Sources:**
  - `reference/kit-dossier.md` ("What Nervous Men Did": prayed silently, clutched rosaries).
  - [US Army Signal Corps D-Day loading & in-flight reel `111-ADC-10463_1` (The Archive Project / NARA)](https://thearchiveproject.com/video/111-adc-10463_1).

## 4. Praying hands clasped
- **Timing:** Mostly still **4–7 s** holds, broken by a **1.5–2.0 s** slow squeeze/shift (knuckles tightening, head dipping 3° on a silent breath). Breathing slower than nervous men: **8–10 breaths/min** (~6–7 s cycle).
- **Key poses (3):**
  1. *Bowed clasp:* Spine **+15°** forward, head down **25–30°**; forearms resting across the top of the reserve; fingers interlaced, thumbs pressed together pointing toward chin.
  2. *Squeeze / press (1.0 s):* Forearms press down **1–2 cm** into the reserve, shoulders hunch **+3°** inward, head drops to **32°**, chin near thumbs.
  3. *Slow exhale / settle:* Shoulders drop back down, head lifts 3–4° to 26°, hands relax slightly without unclasping.
- **What makes it read at 2–3 m:** The **V-shape of the forearms** locked over the reserve and the **low, immobile helmet dome** contrasting with fidgeting neighbours.
- **Base clip:** Scripted (from `Sitting_Idle_Loop` lower body).
- **Sources:**
  - `reference/kit-dossier.md` (men resting forearms on reserve, quiet prayer).
  - [Brief structured respiration practices (PMC9873947)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947/) — slow ~6–10 breaths/min calming pattern.

## 5. Dozing slumped forward on the reserve
- **Timing:** Slow **5.0–7.0 s** breathing cycle (deep, heavy: 2.5 s inhale, 3.5 s exhale). Every **12–20 s**, a **micro-nod**: head slips **+8–12°** lower over **1.2–1.8 s**, then catches itself with a **0.4–0.6 s** half-wake twitch back up (not fully awake), then drifts down again.
- **Key poses (4):**
  1. *Slumped base:* Spine flexed **+25–30°** forward; chest/reserve resting against forearms; elbows braced on thighs/knees; head hanging **35–40°** down (helmet rim almost touching reserve).
  2. *Heavy exhale:* Shoulders sag **2 cm**, spine +2° forward, head sags to **42°**.
  3. *Micro-nod slip (1.5 s):* Neck muscles give way; head drops to **48–50°**; helmet tilts slightly left/right (5–8° roll).
  4. *Half-catch (0.5 s):* Neck jerks head back up to **36°**, shoulders twitch 1 cm, then settles back into Pose 1.
- **What makes it read at 2–3 m:** The **collapsed forward silhouette** (helmet lower than neighbours' shoulders) and the **slow, heavy head-drop-and-catch** rhythm.
- **Base clip:** Scripted (from `Sitting_Idle_Loop` legs, heavy spine flexion).
- **Sources:**
  - `reference/kit-dossier.md` (scopolamine/amytal "motion sickness preventive" pills causing heavy sedation; men dozed slumped on their reserves).
  - [Sleepiness and head movements (PubMed 17085917)](https://pubmed.ncbi.nlm.nih.gov/17085917/) — head-drop velocity and angle shifts during sleepiness.
  - [Driver fatigue head-drop detection (MDPI Sensors 26/13/4120)](https://www.mdpi.com/1424-8220/26/13/4120) — drowsy head drops >15° lasting ≥ 0.5–5 s.

## 6. Dozing head back against the wall
- **Timing:** Slow **5.5–7.5 s** breathing cycle. Head rolls lazily **10–15°** to one side over **3–4 s** with plane vibration, holds **6–10 s**, then slides slightly as the hull bumps.
- **Key poses (3):**
  1. *Wall-propped base:* T-5 main pack wedged against the aluminum rib/wall; spine upright/reclined **−5°** (as far back as the 15 cm pack allows); head tilted **−15°** back (helmet rim resting against the wall/rib) and rolled **12°** to the side; jaw slack (mouth slightly open).
  2. *Inhale / chest rise:* Reserve rises **1.5–2 cm**; shoulders lift 1 cm; hands rest limp on thighs or tucked under the reserve edge.
  3. *Vibe-slide:* Head rolls another **5–8°** sideways over 1 s, helmet taps the wall lightly, settles.
- **What makes it read at 2–3 m:** The **exposed underside of the chin/throat** and **tilted-back helmet** catching the overhead/window light, completely different from the slumped sleeper.
- **Base clip:** Scripted (from `Sitting_Idle_Loop` lower body).
- **Sources:**
  - `reference/kit-dossier.md` (T-5 main pack 15 cm thick behind torso; motion-sickness pill sedation).
  - [Aircrew sleepiness and head movements (ResearchGate 6711052)](https://www.researchgate.net/publication/6711052_Sleepiness_and_Head_Movements) — involuntary sleep episodes < 20 s, lateral and pitch head drift.

## 7. Waking with a jolt
- **Timing:** **1.6–2.2 s** total one-off (triggered by the first big flak burst at ~135 s). **0.0–0.15 s** anticipation/freeze at the bang, **0.15–0.45 s** sharp snap upright, **0.45–1.2 s** disoriented look left/right, **1.2–2.2 s** settling into tense seated idle.
- **Key poses (4):**
  1. *Start (sleeping):* Slumped forward (40° head down) or head back (−15°).
  2. *Snap-up (0.35 s):* Spine snaps to **0° upright** (or +5°); head whips up to **0°**; both hands fly **10–15 cm** out/up to grab the reserve straps or seat edge; knees jerk inward 3 cm.
  3. *Look-around (0.9 s):* Head darts **25° left** (0.35 s), then **30° right** toward the windows (0.45 s), shoulders raised +2 cm (startle/adrenaline).
  4. *Settle (1.8–2.2 s):* Shoulders drop, hands grip the reserve sides firmly, breathing shifts to fast **16–18 breaths/min**.
- **What makes it read at 2–3 m:** The **violent 0.3 s vertical snap of the helmet** from slumped to upright, followed by the **quick two-way head check**.
- **Base clip:** `Hit_Chest` (UAL1, 0.33 s) or `Hit_Head` (UAL1, 0.43 s) blended into `Sitting_Idle_Loop` + scripted look-around.
- **Sources:**
  - `reference/animation-sources.md` (`Hit_Chest` 0.33 s, `Hit_Head` 0.43 s).
  - [Breathing/startle anxiety rates (HGI)](https://www.hgi.org.uk/articles/use-the-breath-its-easier/) — acute anxiety respiratory rate ~18 breaths/min.

## 8. Smoking (drag, exhale, ember)
- **Timing:** **10–14 s** per full cycle (Starboard 2 only; stubs out on floor at 135 s flak). **1.2 s** raise hand to mouth → **1.8–2.5 s** slow drag (ember brightens) → **0.8 s** hold/lower hand → **2.0–3.0 s** slow exhale upward/sideways → **4–6 s** idle hold with cigarette hand resting on knee/reserve.
- **Key poses (4):**
  1. *Rest / hold:* Spine +5° forward; right elbow on thigh/knee, forearm angled **45°** holding cigarette between index and middle fingers ~25 cm from chest; left hand on reserve.
  2. *Drag (1.2–3.5 s):* Right hand rises smoothly to lips (elbow lifts 12 cm); head tilts **+5°** forward to meet it; chest expands over **2.0 s** (ember glow ramps up).
  3. *Lower & exhale (3.5–6.5 s):* Hand drops back to knee/reserve over **0.8 s**; head tilts **−10°** back and **15°** toward the aisle/ceiling to blow smoke away from neighbours over **2.5 s**.
  4. *Stub out (one-off at 135 s, 1.8 s):* Lean forward **+25°**, right arm reaches down between boots, twists wrist twice on the floor plate (0.5 s), sits back up wiping fingers on thigh.
- **What makes it read at 2–3 m:** The **arc of the tiny glowing ember** rising to the face, brightening for 2 s, then dropping back to the knee, plus the **head tilt up** on the exhale.
- **Base clip:** `Consume` (UAL2, 1.33 s — needs hand brought closer to mouth) or `Idle_TalkingPhone_Loop` (UAL2) right-arm layer; stub-out scripted.
- **Sources:**
  - [Smoking topography: puff duration & interpuff interval (PMC5381821 / PMC5982063)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5381821/) — cigarette puff duration ~1.5–2.6 s, clustered/spaced intervals.
  - `reference/kit-dossier.md` (smoking in flight despite "NO SMOKING" placards before lights-out/flak).

## 9. Eating a chocolate bar, breaking off and handing a piece across the aisle
- **Timing:**
  - *Bite & chew (Port 3 / Starboard 6):* **7–10 s** cycle. **0.8 s** raise bar → **0.9 s** bite (head dips 8°, tug back) → **0.7 s** lower hand to reserve → **4–6 s** chewing at **1.2–1.5 Hz** while staring ahead.
  - *Break & hand-off (Starboard 6 → Starboard 7, one-off ~4.5 s):* **0.8 s** bring both hands together over reserve → **0.6 s** snap piece off (short sharp wrist twist) → **1.0 s** lean **15°** toward Starboard 7 and extend right hand **35 cm** sideways → **0.8 s** hold until Starboard 7's left hand meets and takes it → **1.2 s** both sit back.
- **Key poses (4):**
  1. *Hold on reserve:* Both hands over reserve, elbows tucked; bar in right hand.
  2. *Bite:* Right hand rises to chin/mouth; head pitches **+8°** down to meet it; quick **3 cm** pull-away as teeth break the hard D-ration chocolate.
  3. *Break (two-handed):* Both hands meet at chest height, thumbs press down, wrists snap outward **10°**.
  4. *Hand-off:* Giver leans **15°** laterally toward neighbour, arm extended at shoulder/chest height; receiver turns head **25°**, extends near hand palm-up, then brings piece to mouth.
- **What makes it read at 2–3 m:** The **two-handed snap** of the tough D-ration bar and the **distinct sideways reach** across the shoulder gap into the neighbour's hand.
- **Base clip:** `Consume` (UAL2, 1.33 s, hand adjusted to mouth) for bite; hand-off **scripted** as a paired clip.
- **Sources:**
  - `PLAN.md` ("Cast": Port 3 & Starboard 6 D-ration chocolate, Starboard 6→7 hand-off).
  - [Time-frequency analysis of chewing (PubMed 21810620)](https://pubmed.ncbi.nlm.nih.gov/21810620/) — 1.57 Hz chewing rate.

## 10. Staring out of the far windows
- **Timing:** Long, still holds (**4–9 s**) tracking outside flak/moonlight, broken by **0.6–0.9 s** smooth head turns between two windows or back down to the floor/boots. Breathing slightly held or shallow (**14–16 breaths/min**).
- **Key poses (3):**
  1. *Cross-aisle lean:* Spine pitched **+10°** forward and twisted **10–15°** toward the opposite wall; head turned **45–60°** across the aisle and tilted **−5°** (eye-line through the far Plexiglas window).
  2. *Window-to-window track:* Neck pans **15–20°** over **0.8 s** (following a searchlight or flak burst), torso stays anchored.
  3. *Drop-away:* Head turns back toward center, pitches **+20°** down at own boots/floor for 3 s, then lifts back to the window.
- **What makes it read at 2–3 m:** The **45–60° rotated helmet profile** (chin/ear-cup silhouette) held completely steady across the aisle while flashes hit his face.
- **Base clip:** `Sitting_Idle_Loop` (UAL1) + scripted/code `neck_01` / `Head` / `spine_02` look-at.
- **Sources:**
  - `PLAN.md` ("Cast": Port 7, Starboard 8 staring across at windows).
  - [US Army Signal Corps `111-ADC-9687_1` (The Archive Project / NARA)](https://thearchiveproject.com/video/111-adc-9687_1) — paratroopers in C-47 during flight.

## 11. Checking a buckle
- **Timing:** **2.5–3.5 s** one-off. **0.6 s** reach to chest/thigh D-ring → **1.0–1.4 s** tug twice (two distinct 0.4 s pulls) → **0.5 s** pat flat → **0.7 s** return hand to reserve.
- **Key poses (4):**
  1. *Look down (anticipation):* Head pitches **+25–30°** down at chest/belly; spine +5° forward.
  2. *Grip:* Right (or both) hand moves to chest D-ring / leg-strap buckle; elbow flares **20°** outward.
  3. *Double tug:* Hand pulls **2–3 cm** outward/upward twice (shoulders tense slightly on each tug to show webbing stiffness).
  4. *Pat & return:* Open palm pats the reserve/buckle once, hand settles back onto top of reserve, head lifts to **+10°**.
- **What makes it read at 2–3 m:** The **head-down glance** followed by the **two crisp tugs** (visible elbow/shoulder jerk against the heavy harness).
- **Base clip:** `Idle_Shield_Loop` (UAL2, 2.50 s, weak) or **scripted** upper-body layer over `Sitting_Idle_Loop`.
- **Sources:**
  - `reference/kit-dossier.md` (men constantly re-checked straps and buckles; Burt Collier holding broken musette strap).
  - [US Army Signal Corps `111-ADC-9687_1`](https://thearchiveproject.com/video/111-adc-9687_1) — equipment checks.

## 12. Adjusting the helmet / chin strap
- **Timing:** **2.2–3.2 s** one-off. **0.6 s** hand lifts to helmet rim/chin cup → **0.9–1.3 s** settle/rock helmet or tug chin strap → **0.7 s** hand drops back to lap/reserve.
- **Key poses (3):**
  1. *Reach:* One hand (or both hands on front/back brim) rises past chest reserve to helmet level; head tilts **5°** toward the reaching hand.
  2. *Seat / tug:* Helmet/head rocks **+6° forward then −4° back** (settling the heavy steel M1C + net), or fingers pinch under the chin for **0.8 s** to snug the leather chin cup.
  3. *Drop:* Hand lowers straight down to the reserve, head settles level.
- **What makes it read at 2–3 m:** The **high elbow-up silhouette** (hand above shoulder height in a sea of low helmets) and the **6° helmet rock**.
- **Base clip:** `Idle_TalkingPhone_Loop` (UAL2, 2.93 s — right arm only as layer) or **scripted** layer over `Sitting_Idle_Loop`.
- **Sources:**
  - `reference/kit-dossier.md` (M1C helmet + leather chin cup worn loose in flight, pulled down when hooking up).

## 13. Wiping the face
- **Timing:** **2.4–3.2 s** one-off. **0.6 s** hand lifts to forehead/brow (or mouth for queasy man) → **0.8–1.0 s** slow drag across brow/cheek → **0.4 s** flick/wipe hand on trouser thigh → **0.7 s** return to reserve.
- **Key poses (4):**
  1. *Lift:* Head pitches **+10°** down to meet the rising forearm; right hand rises in front of chest reserve.
  2. *Brow/mouth press:* Back of gloved wrist or forearm presses across forehead under helmet rim (or across mouth/chin); elbow points **35°** forward into the aisle.
  3. *Drag:* Hand sweeps **8–10 cm** left-to-right across face as head turns **10°** opposite.
  4. *Thigh wipe:* Hand drops to thigh pocket, rubs once (10 cm stroke), returns to reserve.
- **What makes it read at 2–3 m:** The **forearm crossing in front of the helmet face** (breaking up the pale/streaked face patch in dim light) and the **follow-through wipe on the thigh**.
- **Base clip:** `Idle_TalkingPhone_Loop` (UAL2, 2.93 s, right arm layer) or **scripted** layer.
- **Sources:**
  - `reference/kit-dossier.md` (sweat, greasepaint, airsickness/nerves in hot/stuffy C-47 cabin).

## 14. Leaning over to say a word and the nod back
- **Timing:** **3.0–4.0 s** paired exchange.
  - *Speaker:* **0.6 s** lean **15–20°** sideways toward neighbour's ear → **1.2–1.6 s** hold with 2–3 small jaw/hand beats → **0.8 s** lean back.
  - *Listener (nod back):* Turns head **25–30°** toward speaker at t = 0.4 s, holds **1.0 s**, then **1–2 firm nods** (+12° down, 0.35 s per nod) at t = 1.8–2.5 s, turns back ahead.
- **Key poses (4):**
  1. *Speaker lean:* Torso tilts **15–20°** laterally toward neighbour; head turns **35°** so mouth is near neighbour's helmet rim (above engine roar); one hand may tap neighbour's forearm or knee.
  2. *Listener turn:* Torso stays upright, neck rotates **25–30°** and tilts **5°** ear-first toward speaker.
  3. *Nod back:* Listener's head dips **+12°** down and back up twice (0.35 s each), crisp and deliberate so it's understood without hearing.
  4. *Separate:* Both return to neutral seated posture over 0.8 s.
- **What makes it read at 2–3 m:** The **two helmets moving close together** (closing the shoulder gap) and the **sharp, exaggerated double-nod** of the listener's helmet.
- **Base clip:** `Sitting_Talking_Loop` (UAL1, 2.93 s, hands toned down clear of reserve) + **scripted** lateral lean and `neck_01` nod.
- **Sources:**
  - `PLAN.md` ("Cast": Port 3↔4, Starboard 2↔3 talking pairs).
  - `reference/animation-sources.md` (`Sitting_Talking_Loop`, scripted nod on `neck_01`/`Head`).

## 15. Queasy swallowing
- **Timing:** **4.0–6.0 s** irregular cycle. **2.5–3.5 s** tense stillness with rapid shallow breathing (**18–20 breaths/min**) → **0.8 s** swallow (chin lifts +4°, throat/head dips −6° and settles) → **1.5 s** slow exhale through mouth. Occasional **hand-to-stomach/reserve** press.
- **Key poses (3):**
  1. *Hunched brace:* Spine **+15°** forward; head pitched **+20°** down (staring at floor between boots); both hands gripping the sides/top of the reserve tightly; knees pressed slightly inward.
  2. *Swallow (0.8 s):* Chin lifts **+4°** slightly as he gulps, shoulders rise **1 cm**, then head drops **+6°** down to **26°** as he exhales slowly.
  3. *Mouth wipe (occasional):* One hand leaves reserve for 1.5 s to wipe mouth with back of wrist, then immediately re-grips reserve.
- **What makes it read at 2–3 m:** The **rigid, hunched-inward stillness** (shoulders pulled in, staring straight at the floor) punctuated by the **4° chin-lift gulp**.
- **Base clip:** Scripted (from `Sitting_Idle_Loop` lower body).
- **Sources:**
  - `reference/kit-dossier.md` (82nd veterans Ed Boccafogli and Leslie Kick on airsickness/nausea from nerves and motion-sickness pills).
  - [Acute anxiety respiratory rate (HGI)](https://www.hgi.org.uk/articles/use-the-breath-its-easier/) — ~18 breaths/min.

## 16. Standing up under the load
- **Timing:** **1.8–2.2 s** total (slowed from unloaded ~1.0–1.5 s due to ~40 kg kit and tight aisle).
  - **0.0–0.45 s** *Anticipation / foot plant:* Pulls boots back 8–10 cm under seat edge, leans torso **+22–28°** forward (capped so chest reserve clears thighs!).
  - **0.45–1.15 s** *Drive:* Pelvis lifts **0.34–0.38 m** and translates **0.20–0.24 m** forward into the aisle; knees extend; hands push off thighs/reserve.
  - **1.15–1.80 s** *Settle:* Torso straightens to **+5°** forward (never 0° upright — 15 cm main pack keeps centre of mass forward); knees stay soft (**5–8°** bend) to absorb cabin sway; hands drop to sides/reserve.
- **Key poses (4):**
  1. *Seated ready:* Forward on seat edge, feet flat and pulled back (shin angle ~10° back), torso +12° forward.
  2. *Anticipation (0.45 s):* Torso pitches to **+25°** forward (max before reserve hits thighs), head up **0°** looking across aisle, hands braced on knees/reserve sides.
  3. *Mid-rise (0.85 s):* Pelvis half-up (0.65 m), knees at ~45°, weight over balls of feet, slight **3°** lateral wobble as 40 kg load shifts.
  4. *Standing settled (1.8–2.0 s):* Feet planted shoulder-width (~0.25 m apart in narrow aisle), knees soft (5°), spine +5° forward, head level.
- **What makes it read at 2–3 m:** The **clear 0.45 s forward-lean anticipation** before the hips leave the bench, and the **heavy, deliberate leg drive** (no floaty pop).
- **Base clip:** `Sitting_Exit` (UAL1, 1.03 s) — **reduced forward lean** (clear reserve) and **time-scaled to ~1.8–2.0 s**.
- **Sources:**
  - `reference/animation-sources.md` (`Sitting_Exit` UAL1: pelvis rises 0.34 m, 0.24 m forward; slow to ~1.8 s for 40 kg).
  - [Biomechanical analysis of sit-to-stand movement time (PMC2771026)](https://pmc.ncbi.nlm.nih.gov/articles/PMC2771026/) — unloaded STS most frequently ~2.0 s across studies (faster ~1.0–1.5 s in fit young adults, slower under heavy load).
  - [D-Day Minus One (archive.org `gov.fdr.24`)](https://archive.org/details/gov.fdr.24) — paratroopers standing in C-47.

## 17. Hooking up to the cable
- **Timing:** **2.2–2.8 s** total. **0.4 s** gather static line with left/right hand → **0.7 s** reach up to overhead anchor cable (**~1.74 m** height) → **0.6 s** clip 43A9502 snap hook onto cable and test-tug down → **0.6 s** lower elbow to chest-level static-line hold.
- **Key poses (4):**
  1. *Gather (0.4 s):* Head pitches **−15°** up toward overhead cable; hand grabs coiled static line at shoulder/collar.
  2. *Reach & clip (1.1 s):* Arm extends up and forward to **1.74 m** (elbow ~150° extended, shoulder flexed ~135°); spine extends **−3°**; opposite hand steadies the chest reserve.
  3. *Test-tug (1.7 s):* Hand pulls down **3–4 cm** sharply on the hook/cable to verify latch (head still looking up −12°).
  4. *Hooked idle (2.5 s):* Elbow drops to side; forearm bent **90°** holding static line slack in front of left/right shoulder, head returns to **0°** facing forward toward the door.
- **What makes it read at 2–3 m:** The **head tilting up −15°** and the **single arm punching high into the overhead light** to the 1.74 m cable, followed by the **sharp downward test-tug**.
- **Base clip:** `Yes` (UAL2, 2.50 s — arm up and forward hold) or `Interact` (UAL1, 2.00 s) raised to 1.74 m.
- **Sources:**
  - [TC 3-21.220 / AFMAN 11-420 Static Line Parachuting (af.mil)](https://static.e-publishing.af.mil/production/1/af_a3/publication/afman11-420/afman11-420.pdf) — Stand Up, Hook Up, Check Static Line sequence.
  - [US Army Jumpmaster School Study Guide (skysoldiers.army.mil)](https://www.skysoldiers.army.mil/Portals/22/documents/JM%20STUDY%20GUIDE%20APR%2025%20(FINAL)%20PDF.pdf) — odd/even hook-up sequence.
  - `reference/kit-dossier.md` (`standing-hooked-up-c47-door-dday-1944.jpg` — static line held in hand, chin cup down).

## 18. Equipment check (hand on the shoulder of the man in front, sound-off)
- **Timing:** **3.0–4.0 s** total. **0.8 s** inspect pack/static line of man in front (lean head +10° right/left) → **0.5 s** check own reserve/ripcord/chin cup → **0.6 s** slap/place free hand firmly on the shoulder of the man in front → **0.8 s** shout "OK!" (head snaps **15°** toward jumpmaster/rear) → hold.
- **Key poses (4):**
  1. *Inspect front man (0.8 s):* Free hand (not holding static line) reaches forward to touch/check the top flap and static-line routing on the T-5 main pack of the man ahead; head leans **10°** sideways to see past his helmet.
  2. *Self-check (1.4 s):* Hand drops to own reserve ripcord handle and chin-cup strap (head dips **+15°** down for 0.4 s).
  3. *Shoulder slap & sound-off (2.2 s):* Free hand plants firmly on the front man's shoulder/pack strap (arm extended **70%**); head snaps up/back **15°** shouting *"Eight, OK!"* (chest puffs +2 cm).
  4. *Ready hold:* Hand stays on front man's shoulder (or drops to reserve if spaced), static-line hand holds line at chest/shoulder height, knees bent **8°** ready to shuffle.
- **What makes it read at 2–3 m:** The **domino wave of hands slapping the shoulders ahead** and **helmets snapping upward** one by one down the stick as they sound off.
- **Base clip:** Scripted upper-body layer over `Idle_Loop` (UAL1, 2.50 s) / `Walk_Carry_Loop` (UAL2) static-line hold.
- **Sources:**
  - [Initiations in the 82nd Airborne (Daniels Anthropology)](https://www.danielsanthropology.com/papers/82nd/82ndairborneinitiations.html) — eight jump commands: Check Static Line, Check Equipment, Sound Off for Equipment Check.
  - [US Army Jumpmaster School Study Guide](https://www.skysoldiers.army.mil/Portals/22/documents/JM%20STUDY%20GUIDE%20APR%2025%20(FINAL)%20PDF.pdf) — Check Equipment sequence.

## 19. The shuffle to the door
- **Timing:** **0.85–1.10 s per half-step** (~1.7–2.1 s full L-R cycle), **0.25–0.35 m** short stride (no full walking stride — packed tight, ~40 kg load, static line overhead). Exit cadence at the green light: **~1.0–1.2 s per man** out the door.
- **Key poses (4):**
  1. *Load & shift:* Weight shifts **4–5 cm** onto planted rear foot; knees stay bent **10–12°** (low center of gravity against plane roll); torso pitched **+8°** forward.
  2. *Slide-step (0.45 s):* Lead boot lifts only **3–5 cm** off the floor (almost a shuffle/scuff), slides forward **25–30 cm**; static-line hand slides forward along the overhead cable to match.
  3. *Plant & brace (0.85 s):* Lead heel/flat boot plants firmly; hips settle **1–2 cm** down into the weight; free hand rests lightly on the man in front's pack or own reserve.
  4. *Door turn (final 1.0 s):* At the door frame, 90° pivot toward port exit, both hands clamp onto the sides of the reserve (or left/right door frame briefly), knees crouch **20°**, then **0.4 s** spring out.
- **What makes it read at 2–3 m:** The **low, heavy, knees-bent duck-shuffle** (very little vertical bounce compared to normal walking) and **one arm tracking forward along the overhead cable**.
- **Base clip:** `Walk_Carry_Loop` (UAL2, 2.00 s) or `Walk_Formal_Loop` (UAL1, 1.33 s) — **stride halved to ~0.3 m, slowed ~1.5×, knees bent +10°**. Door turn/exit: **scripted** (`Jump_Start` UAL1 first 0.5 s only, arms tucked on reserve).
- **Sources:**
  - `reference/animation-sources.md` (`Walk_Carry_Loop`, `Walk_Formal_Loop`, `Jump_Start`).
  - [US Army Signal Corps `111-ADC-9687_1` (The Archive Project / NARA)](https://thearchiveproject.com/video/111-adc-9687_1) — interior shot of paratroopers jumping from C-47.
  - [D-Day Minus One (archive.org `gov.fdr.24`)](https://archive.org/details/gov.fdr.24) — stick moving to door and exiting.

---

## Rules of thumb (10 lines for Neon)
1. **Anticipation before every big move:** 0.3–0.5 s of leaning forward, pulling boots back, or looking at the target before the hips or arms fire.
2. **Nothing is ever perfectly still:** even a stoic man breathes (5–7 s cycle) and rides the hull sway; freeze only for a 0.2 s startle before a flak flinch.
3. **40 kg changes every centre of mass:** seated men lean forward off the 15 cm main pack; standing men stay +5° forward with 5–10° soft knees.
4. **Never two men in sync:** offset start times, vary clip speed ±10–15%, and mirror left/right handedness across the aisle.
5. **Head leads the eye:** a man looks at his buckle, his neighbour, or the cable 0.15–0.3 s *before* his hand or torso moves there.
6. **Asymmetric timing beats sine waves:** knee bounces, chewing, and breathing all have faster drive/inhale (~40%) and slower drop/exhale (~60%) with irregular pauses.
7. **Keep hands clear of the chest reserve:** the T-5 reserve projects 12–15 cm; rest forearms *on top* of it or grip its sides—never clip through it.
8. **Feet stay planted when seated:** in a 0.47 m bucket seat under load, heels only lift 2–3 cm for a bounce; toes never float or slide across the floor.
9. **Readability lives in the silhouette:** at 2–3 m in dim red/moon light, big helmet angles (bowed 35°, tilted −15°, turned 50°) and high elbows read 10× better than finger wiggles.
10. **Follow-through settles the weight:** after standing, turning, or hooking up, let the knees and shoulders dip 1–2 cm and rebound over 0.3 s so the 40 kg feels real.

# Animation sources for the men (SCOUT-003)

Done by Claude (the owner asked it to run this Scout brief), 5 Dec 2026.
How clips were judged: both free GLB files opened, bone positions computed frame by frame and drawn as stick figures
(`review/SCOUT-003/*.jpg`: side view left, front view right, blue = left side, dotted line = 0.46 m).
Not seen on a skinned body, and not with kit.

## Verdict
1. **Use:** Quaternius Universal Animation Library (UAL) 1 and 2, free Standard versions, CC0. **No Mixamo.**
2. **Best stand-up:** `Sitting_Exit` (UAL1, 1.03 s). Feet stay planted, pelvis rises 0.34 m and comes 0.24 m forward.
3. **Best seated idle:** `Sitting_Idle_Loop` (UAL1, 1.67 s), but it is nearly frozen (head moves 1.5 cm): code must add life.
4. **Gap:** free Standard has **43 clips per pack**, not the 120 / 130 PLAN.md assumes. No nervous, sleep, pray, yawn, watch or turn clips.
5. Bone names match exactly; bone lengths and some rest angles do not (see below), so Neon must test on our body.

## Licences
- [UAL1 page](https://quaternius.com/packs/universalanimationlibrary.html): "Free to use in personal, educational and commercial projects. (CC0 License)"
- [UAL2 page](https://quaternius.com/packs/universalanimationlibrary2.html): same wording.
- `License.txt` inside both Standard zips: "CC0 1.0 Universal (CC0 1.0) Public Domain Dedication".
- **Paid only:** [UAL1](https://quaternius.itch.io/universal-animation-library) Pro ($9.99+) and Source ($14.99+);
  [UAL2](https://quaternius.itch.io/universal-animation-library-2) Source ($14.99+). Source has all 120+ / 130+ clips and the rigged .blend.
  The pages do not list clip names, so **I could not confirm the paid packs contain anything we are missing.** Check the
  [preview viewer](https://quaternius.com/animviewer.html) in a browser before paying (it did not load for me).
- Motion capture: a [trade article](https://digitalproduction.com/2025/03/21/headerready-set-animate-120-game-animations-up-for-grabs) says UAL1 was made with Xsens capture. I found no such statement for UAL2.

## Bone-name check
Compared `Superhero_Male_FullBody.gltf` with `UAL1_Standard.glb` and `UAL2_Standard.glb`:
- **65 joints in each; same names, same parents. No differences in names.**
- **Proportions differ** (UAL mannequin vs our base): pelvis height 0.917 vs 0.949 m; calf bone offset 0.400 vs 0.429; hand 0.273 vs 0.244; thigh sideways offset 0.089 vs 0.114.
- **Rest rotations differ:** `neck_01` 17°, `spine_03` 14°, thumbs up to 16°, clavicles 12°, upper arms 5°.
- **For NEON-044:**
  - Clips key translation, rotation and **scale on all 65 bones**. Keep rotation, plus pelvis location only (our README contract). Drop the rest.
  - Scale pelvis location by about 1.035 (0.949 / 0.917) so feet meet the floor, then check by eye.
  - Look at neck and shoulders on our body after a straight rotation copy. If wrong, transfer the change from rest, not the absolute angle.

## Clip shortlist
"As is" = usable with only the bone fixes above. "Base" = needs changes. Best first within each moment.

| Moment | Clip (pack) | s | What it shows | Verdict |
|---|---|---|---|---|
| Sit → stand | `Sitting_Exit` (1) | 1.03 | Leans well forward, drives up to a standing idle | **Base:** reduce the lean (reserve would hit thighs), slow to ~1.8 s for 40 kg |
| Stand → sit | `Sitting_Enter` (1) | 1.30 | The reverse, ends in the seated idle | Base: same lean fix |
| Seated still | `Sitting_Idle_Loop` (1) | 1.67 | Upright, hands low near the lap, almost no motion | As is, with breathing and sway in code |
| Seated talk | `Sitting_Talking_Loop` (1) | 2.93 | Hands gesture at chest height | Base: keep gestures clear of the reserve |
| Seated, hands forward | `Driving_Loop` (1) | 1.67 | Leaning back slightly, hands held forward | Base: gripping a strap or weapon |
| Seated nervous / look around | none | | Layer head turns and leg jiggle on the seated idle | No clip |
| Sleeping seated | none | | Script head drop on the seated idle | No clip |
| Standing waiting | `Idle_Loop` (1) | 2.50 | Quiet stand; same pose `Sitting_Exit` ends in | As is |
| Standing nervous / head shake | `Idle_No_Loop` (2) | 2.50 | Small movement over a stand | Base |
| Standing talk | `Idle_Talking_Loop` (1) | 2.93 | Hands gesture at chest height | Base |
| Small step / shuffle | `Walk_Formal_Loop` (1) | 1.33 | Upright walk, full stride | Base: shorten stride, slow down |
| Shuffle, hands forward | `Walk_Carry_Loop` (2) | 2.00 | Walk holding something in front | Base: could suit holding the static line |
| Turn on the spot | none | | | No: script it |
| Hook-up reach | `Interact` (1) | 2.00 | Left arm reaches forward, up to 1.32 m, and returns | Base: raise to the 1.74 m cable |
| Hook-up reach | `Yes` (2) | 2.50 | Left arm goes up and forward (max 1.53 m) and holds; a gesture, not a nod | Base: good hold shape |
| Arm held up front | `Idle_Lantern_Loop` (2) | 2.50 | Right arm held out | Base |
| Check / pat chest | `Idle_Shield_Loop` (2) | 2.50 | One arm held across in front | Base, weak |
| Eating / drinking | `Consume` (2) | 1.33 | Left arm goes out and up; hand stays about 0.5 m from the head joint | Base, weak: the hand must be brought to the mouth |
| Wipe face / hand to head | `Idle_TalkingPhone_Loop` (2) | 2.93 | Right hand held at the ear, left gestures | Base: right arm only, as a layer |
| Flinch | `Hit_Chest` (1) | 0.33 | Quick jolt, head moves 21 cm | Base: low-strength upper-body layer |
| Flinch / duck | `Hit_Head` (1) | 0.43 | Smaller head jolt | Base: layer |
| Out of the door | `Jump_Start` (1) | 1.33 | Crouch, spring, arms spread | Base: first part only, arms in on the reserve |
| Out of the door | `NinjaJump_Start` (2) | 0.97 | Big leap, legs tucked | No |
| Fiddle with leg kit | `Fixing_Kneeling` (1) | 5.20 | Kneels and works with hands | No: no room in the aisle |
| Prayer, yawn, stretch, watch, nod | none | | | No: script (nod on `neck_01` / `Head` is easy) |

## Mixamo answer
**No, do not put downloaded Mixamo files in our public repo.** The [Mixamo licensing FAQ post on Adobe's community](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775)
lists under what you cannot do: "Any type of free distribution of character or animation raw files". A repo anyone can download from does that.
The [official help FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) allows royalty-free use in projects but says nothing about raw files.
Caveat: the deciding line is from a community-forum post (2022), and I did not read the full Adobe Terms of Use.

## Other sources
| Source | Licence | Seated stand-up? |
|---|---|---|
| [CMU mocap database](https://mocap.cs.cmu.edu/faqs.php) | Not formally CC0. "The motion capture data may be copied, modified, or redistributed without permission." | **Yes** |
| [CMU in FBX, community conversion](https://huggingface.co/datasets/gbionics/cmu-fbx/blob/main/metadata.csv) (list used for ids) | Check that page's own terms before use | Same clips |
| [CMU retargeted onto a Quaternius model](https://rancidmilk.itch.io/free-character-animations) | Author says free to use and redistribute, not to resell as animations. Not CC0 | Not checked; skeleton match not checked |
| [KIT motion database](https://motion-database.humanoids.kit.edu/faq/) | Free account needed; licence not checked | Has stool sit/stand records |

CMU ids worth trying for what UAL lacks: stand up `143_18` "Sit Down And Get Up", `113_15` chair, `13_05` stool with hands at chin and fidget;
drink `13_09`; eat `79_15`; yawn and stretch `143_30`, `113_23`; waiting `40_10`, `141_20`; seated comfort `22_03`.
These are titles only (not watched), on a different skeleton (needs retargeting: copying motion between skeletons), and CMU does not guarantee quality.
**Hard rule 6 in AGENTS.md allows only CC0 or CC-BY.** Using CMU needs Claude to approve an exception.

## Searches done
Quaternius pack pages, both itch.io pages and the animation viewer; both Standard zips; "Mixamo FAQ license raw animation files public GitHub";
Adobe help FAQ; "CMU motion capture database usage terms sit stand up"; CMU FAQ and subject 143; "Quaternius Universal Animation Library hand-keyed or motion capture".
Not found: any prayer clip.

## Download list for Neon
itch.io gives **only short-lived download links, so there is no permanent direct URL.** Open the page, "Download Now", "No thanks, just take me to the downloads", take the Standard file.

| Page | Zip (bytes) | File inside to commit (bytes) | Licence file |
|---|---|---|---|
| https://quaternius.itch.io/universal-animation-library | `Universal Animation Library[Standard].zip` (15,904,933) | `Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb` (7,618,436) | `License.txt` |
| https://quaternius.itch.io/universal-animation-library-2 | `Universal Animation Library 2[Standard].zip` (18,735,003) | `Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb` (8,091,444) | `License.txt` |

- Use the files **without** `_RM` (root motion off).
- Suggested home: `tools/blender/sources/quaternius/`, renaming the licence files `License_UAL1.txt` and `License_UAL2.txt` so they don't overwrite each other.
- SHA-256 (to confirm the same files):
  - `UAL1_Standard.glb` `69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997`
  - `UAL2_Standard.glb` `8cee20ab1bc55130092447e810e26df22dd2803eccc54f52137a7d54d7ab88a8`

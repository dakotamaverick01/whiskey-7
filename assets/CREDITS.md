# Asset Credits

Every external texture or 3D model stored in `assets/` is listed here with its source URL, author, and licence.

| File | Source URL | Author | Licence | Notes |
| --- | --- | --- | --- | --- |
| `assets/men/proof-man.glb` | https://quaternius.com/packs/universalbasecharacters.html (https://quaternius.itch.io/universal-base-characters) | Quaternius | Creative Commons Zero v1.0 Universal (CC0 1.0 Public Domain Dedication) | Derived from `Superhero_Male_FullBody.gltf` (Standard free pack), posed seated, flat-coloured, and Draco-compressed via `tools/blender/proof_man.py`. |

## Men (tier 4)

| File | Source URL | Author | Licence | Notes |
| --- | --- | --- | --- | --- |
| `tools/blender/sources/quaternius/Superhero_Male_FullBody.gltf` (+ `.bin`) | https://quaternius.com/packs/universalbasecharacters.html (https://quaternius.itch.io/universal-base-characters) | Quaternius | Creative Commons Zero v1.0 Universal (CC0 1.0 Public Domain Dedication) | Standard free pack base male mesh + rig (`License_Standard.txt` committed alongside). Only male body included in free Standard pack. |
| `assets/men/parts/body_clean.glb`, `body_streak.glb`, `body_full.glb` | https://quaternius.com/packs/universalbasecharacters.html | Quaternius (base head/hands) + Whiskey 7 (original M1942 jump suit & Corcoran jump boots) | CC0 1.0 Public Domain Dedication | Built from `Superhero_Male_FullBody.gltf` via `tools/blender/body.py`: hidden body faces removed, procedural M1942 jump suit + Corcoran boots + 3 vertex-colour face treatments, Draco-compressed, `w7_bone = SKIN`. |
| `tools/blender/sources/quaternius-anim/UAL1_Standard.glb` | https://quaternius.itch.io/universal-animation-library | Quaternius | Creative Commons Zero v1.0 Universal (CC0 1.0 Public Domain Dedication) | Standard free pack (`License_UAL1.txt`). Base mocap clips (`Sitting_Idle_Loop`, `Sitting_Exit`, `Idle_Loop`) retargeted into `assets/men/anims/pack1.glb`. |
| `tools/blender/sources/quaternius-anim/UAL2_Standard.glb` | https://quaternius.itch.io/universal-animation-library-2 | Quaternius | Creative Commons Zero v1.0 Universal (CC0 1.0 Public Domain Dedication) | Standard free pack (`License_UAL2.txt`). Reference clip (`Yes`) for `move_hook_up` in `assets/men/anims/pack1.glb`. |

## Textures (tier 3)

| File | Source URL | Author | Licence | Notes |
| --- | --- | --- | --- | --- |
| `assets/textures/PaintedMetal014/{Color,NormalGL,Roughness}.jpg` | https://ambientcg.com/view?id=PaintedMetal014 | Lennart Demes (ambientCG) | CC0 1.0 Universal | 1K-JPG; `Color.jpg` desaturated for neutral tinting. Cabin walls (`skin`). |
| `assets/textures/Metal016/{Color,NormalGL,Roughness}.jpg` | https://ambientcg.com/view?id=Metal016 | Lennart Demes (ambientCG) | CC0 1.0 Universal | 1K-JPG; `Color.jpg` desaturated (used over `PaintedMetal017`, which is a warning sign). Ribs, seats, rails (`metal`). |
| `assets/textures/DiamondPlate003/{Color,NormalGL,Roughness}.jpg` | https://ambientcg.com/view?id=DiamondPlate003 | Lennart Demes (ambientCG) | CC0 1.0 Universal | 1K-JPG; `Color.jpg` desaturated. Cabin floor (`wood`). |
| `assets/textures/Fabric030/{Color,NormalGL,Roughness}.jpg` | https://ambientcg.com/view?id=Fabric030 | Lennart Demes (ambientCG) | CC0 1.0 Universal | 1K-JPG; `Color.jpg` desaturated (used over `Fabric078`, which is a striped plaid). Kit bags (`kitBags`). |
| `assets/textures/SurfaceImperfections017/Grime.jpg` | https://ambientcg.com/view?id=SurfaceImperfections017 | Lennart Demes (ambientCG) | CC0 1.0 Universal | 1K-JPG Opacity channel, contrast-normalized (used over `Ground065`, which is medieval stone). Cabin grime overlay. |
| `assets/men/meshy/man1.{gltf,bin}`, `man1_{color,normal,rough}.webp` | made for this project by the owner (Gemini image → Meshy AI shape + texture, Dec 2026); T-5 main prop the same way | the owner (dakotamaverick01) | the owner's own generation (Meshy output owned by the subscriber); not CC0 | Figures bake-off Man 1: shrunk to 40k/11.5k tris, 2K atlas, fitted to `w7_rig` by `tools/meshy/`. Opt-in only (`?meshy`, `face=meshy1`). |

## Meshy men (figures bake-off, sessions 28–29)

| File | Source URL | Author | Licence | Notes |
| --- | --- | --- | --- | --- |
| `assets/men/meshy/man1.*`, `man2.*`, `man3.*` (incl. the T-5 main on their backs) | the owner's own Meshy AI generations (not published elsewhere) | the owner (generated with Meshy AI, paid plan) | Owned by the owner (Meshy paid plan: private ownership, no attribution required); not MIT, all rights reserved | Decimated, re-rigged to `w7_rig` and repacked by Claude (`tools/meshy/`) |

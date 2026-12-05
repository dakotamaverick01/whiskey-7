# SCOUT-001 — The 505th's kit on the night of 5–6 June 1944: dossier and photos

**For:** Scout (research, no code) · **Branch:** `scout/001-kit-dossier` · Follow `AGENTS.md` ("Scout" section).

## Why
Four Neon jobs (NEON-021 to 024) are building a 1944 paratrooper in Blender **right now**: body and jump suit,
M1C helmet, T-5 parachute and harness, carried gear. They model what they can see. Your job is to give them
**accurate, specific references to look at**, fast: they'll read your files from `main` as soon as they're
merged, so **push within about 45 minutes**, even if you'd like more time; a second pass can follow.

Whiskey 7 carried a stick of **H Company, 3rd Battalion, 505th PIR, 82nd Airborne**, dropped near
Sainte-Mère-Église. Our existing notes: `reference/interior-and-kit.md` (kit head to toe, written by an earlier
helper; its photo links were mostly dead) and the owner's three wartime photos in `reference/photos/`.

## Your task
1. **Photos (most important).** Save **20–35 photos** to `reference/kit-photos/` (JPG, ≤ 300 KB each, ~1200 px
   on the long side), named by subject, e.g. `emplaning-505-c47-door.jpg`, `m1c-helmet-side.jpg`. Priority:
   - paratroopers of the 82nd/101st **fully kitted on 5 June 1944**: emplaning, seated inside C-47s, standing
     hooked up (several angles; front, side and back views of the full rig matter most);
   - close views of single items as worn: M1C helmet with net and first-aid packet, T-5 main pack and reserve,
     the harness, Griswold case, gas mask bag on the leg, M3 knife on the boot, Corcoran boots, M1942 jump suit
     (pockets);
   - faces blackened with cork or greasepaint (streaked and full).
   **Only freely usable images:** US Government works (US Army Signal Corps, NARA, public domain) and Wikimedia
   Commons files under public domain, CC0, CC-BY or CC-BY-SA. **No** museum, auction or reenactor-shop photos unless
   the page grants one of those licences. For each photo add a line to `reference/kit-photos/SOURCES.md`: file,
   source page URL, author, licence as stated, one line on what it shows.
2. **Dossier**, `reference/kit-dossier.md` (under ~200 lines): for each item, head to toe: what it was, **how and
   where it was worn on this night** (exact position on the body), size, colour, how common (all men / most /
   some), and which photo shows it best. Include: helmet (M1C, net, scrim, first-aid packet, chin cup worn up or
   down), jump suit, US flag armband (right shoulder), patches, harness, T-5 main, reserve, static line and snap
   hook (where they held it in flight), Griswold case or carbine, musette bag, gas mask bag, pistol belt items,
   M3 knife, boots, gloves, life vest (Mae West), and anything else most men carried that's missing from this list.
   Note where sources disagree.
3. **Silhouette ranking and posture.** A short section: the 8 items that change a seated man's outline most, in
   order; how men actually sat with all this on (forward on the seat edge? kit on the floor between boots?); and a
   few lines on **what nervous men did during the 2+ hour flight** (from veterans' accounts: sleeping, airsickness,
   praying, smoking, checking gear), each with its source.

## Allowed files
- `reference/kit-photos/*` (new)
- `reference/kit-dossier.md` (new)

## Rules
- Every source must open; write "unverified" next to anything you couldn't check. Licence exactly as stated.
- No AI-generated images, no film or game stills, no reenactor photos presented as 1944.
- `node tools/check.mjs SCOUT-001` prints PASS, commit (`SCOUT-001: …`), push, ≤ 5 lines of notes.

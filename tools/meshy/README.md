# Meshy men → w7_rig (figures bake-off, session 28). Not part of the site.
Claude's pipeline for the Meshy men (`assets/men/meshy/man1|2|3.*`). Sources are the owner's Meshy exports (100+ MB each, kept
out of the repo). Scripts take `W7_WORK` (work dir, default `/home/claude/work`) and `fit_rig.py` takes `W7_T` (left-arm
shoulder/elbow/wrist in glTF metres after the man transform; Man 1's are the default).
1. `decimate.py` (bpy): weld the full-detail mesh, then decimate to 40k + 11.5k (man) and 6k + 1.5k (T-5 main). Welding
   first matters: decimating the split mesh opened cracks along every texture seam.
2. `bake_normal.py` (bpy, Cycles CPU): 2K tangent normal map from the full-detail man onto the 40k mesh (1K for the chute).
3. `fit_rig.py`: the `w7_rig` skeleton from `assets/men/rig/trooper_clean.glb`; arms re-aimed into Meshy's A-pose and
   upper arm lengthened to 0.348 m (rig 0.251) so joints sit inside his sleeves; new inverse bind matrices. Node rest
   rotations are unchanged (clips key rotations; only the 3 arm translations per side change).
4. `transfer2.py`: skin weights copied from today's `man_near` (posed into the same A-pose), arm vertices only from his arm,
   body only from his body (stops sleeves sticking to the chest), smoothed, max 4 per vertex.
5. `build_glb.py` + `pack.sh`: one mesh per detail level (man + chute merged, chute 100% on `spine_03`), one material,
   2048×2560 atlas (man 2K on top, chute 512 below) → WebP + Draco `.gltf` with separate files, each < 1 MB.
Checks: `clipsheet.mjs` renders all 27 clips on the man; `cost.mjs` samples draws/tris in the ride.

**Round 2 (the owner's phone test, 10 Dec 20:30):** near 17.5k man + 2.5k chute, far 5.2k + 1k (all 19 now ~378k tris on a
shadow frame vs 713k). Arms: weights are made on the fitted long-arm skeleton, then the mesh is deformed to the rig's own
arm lengths (upper ×0.72 along the bone) and bound to the unmodified rig, so clip hand targets land as designed.
Fingers follow the hand bone (Meshy hands are mittens; finger curls tore spikes). Triangles joining forearm/hand to the
trunk are dropped (fused skin tore into strips). Rough map blue channel = skin mask (255 face, 128 hands) for the
painted variants in `src/scene/meshy-man.js`.

**Round 3 (session 29): sergeant `man2`, lieutenant `man3`.** Per man: `W7_WORK=<dir>` holding `rig_plain.glb`
(`gltf-transform copy assets/men/rig/trooper_clean.glb`), `m2_near/far.glb` (his decimated meshes), `c2_near/far.glb`
(T-5 main), `tex2k_0/1.png`, `chute_tex1k_0/1.png`, `m2_nrm.png`, `c2_nrm.png` (names are the scripts', not the man's);
then `fit_rig.py` → `transfer2.py old_bind.npz m2_near.glb 0.974790 w_near.npz` → `bash pack.sh <dir> manN` →
`helmet_band.py` (pack overwrites the colour atlas, so run it after). Arm targets used: sergeant S .205,.955,-.07
E .325,.64,-.045 W .318,.425,.03; lieutenant same S, E .32,.64,-.045, W .31,.425,.03.
Fixes (they apply to any rebuild; Man 1 was NOT rebuilt, only his helmet band): `transfer2.py` regions now use the A-pose
joints (`Abind`; it used the rig-length pose, so hip pouches/holsters fell inside the forearm and flew with it); below
the wrist + 10 cm anything > 4.2 cm inboard or > 6.5 cm behind the forearm axis is body; body vertices get no forearm
weight and forearm/hand vertices only their own arm chain (smoothing across a hand on the thigh made flaps).
`build_glb.py` also has a raised-arm stretch test (`drop_stretch`, dropped 0 after the weight fixes).
`helmet_band.py`: bright helmet texels (near-mesh triangles above y 1.17, skin masked out) pulled toward the helmet's
median brightness and a little toward olive, so the cream net/band stops blowing out under the lamp.

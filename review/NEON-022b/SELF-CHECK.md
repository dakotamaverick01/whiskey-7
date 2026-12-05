# NEON-022b Self-Check

## Done when
- ✓ From the top it reads as a netted helmet (dark lumpy cords over a dome), no wheel, no white block, no scrim — shown in `helmet-top.jpg`, `helmet-side.jpg`, `helmet-back.jpg`.
- ✓ The packet is small and tan on the side; the chin cup cups the chin; nothing cuts into the face — shown in `rest-front34.jpg`, `rest-side.jpg`, `helmet-front.jpg`, `seated-check.jpg`.
- ✓ Separate `helmet_packet` object (`w7_bone = Head`), dark OD #7 twine (`w7_net = #262a1d`), no scrim, rim tucked under shell rim.
- ✓ Script rebuilds `assets/men/parts/helmet.glb` in one command (`xvfb-run -a blender --background --python tools/blender/helmet.py`).
- ✓ `node tools/check.mjs NEON-022b` prints PASS.

## Budget
- Triangles: **1,760** total (`helmet_shell=696`, `helmet_straps=332`, `helmet_net=592`, `helmet_packet=140`) vs budget **≤ 1,800**.
- File size: `assets/men/parts/helmet.glb` = **43.5 KB** vs budget **≤ 300 KB** (note: Ubuntu's apt Blender 4.0.2 lacks `libextern_draco.so`, so export fell back to uncompressed GLB; `export_draco_mesh_compression_enable=True` remains enabled for official Blender).
- Trailer shots: N/A (part-only Blender job; brief specifies the 7 helmet review renders in `review/NEON-022b/`).

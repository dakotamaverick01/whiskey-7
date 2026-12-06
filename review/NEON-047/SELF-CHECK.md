# NEON-047 Self-Check

## Done when
- [✓] **The four props are visible in the right hands, the ember reads as a glowing point, nothing floats far from a hand.**
  - `ember-close.jpg`: Starboard 2's cigarette sits between his right fingers with the orange ember glowing cleanly through bloom (no light source).
  - `port-hands-close.jpg`: Port 2's merged-bead rosary + brass crucifix draped from `hand_r` toward `hand_l`, and Port 3's D-ration chocolate bar (with torn wrapper and broken dark-chocolate end) in `hand_r`.
  - `port.jpg` & `stbd.jpg`: exact brief review URLs saved (`cam=0.25,0.4,1.57,-0.15` and `cam=0.1,-1.6,1.9,-0.12`). Note: in the brief's `port.jpg` (`z=0.4`) and `stbd.jpg` (`yaw=1.9`) cameras, Port 2/3 and Starboard 2 are outside or off-axis from the frame, so `port-hands-close.jpg` and `ember-close.jpg` are included to show the hands up close.
- [✓] **Without `props` nothing changes; no page errors either way; readout within budget.**
  - `off.jpg` (`?story&t=60&crew`): 0 props attached, 0 page/console errors.
  - With `?story&t=60&crew&props`: 4 props attached, 0 page/console errors.
- [✓] **`node tools/check.mjs NEON-047` prints PASS, `SELF-CHECK.md` saved, trailer shots saved (`trailer/t1.jpg`–`t6.jpg`), branch pushed.**

## Budget readout (`?story&t=60&crew` vs `?story&t=60&crew&props`, 844×390)
- **Draw calls:** `62 -> 66` (non-shadow frame) / `82 -> 86` (shadow frame) = **+4 draw calls** (budget: `≤ +4`)
- **Triangles:** `290,245 -> 291,437` / `359,233 -> 360,425` = **+1,192 triangles** (budget: `< 2k`)
- **Lights / textures:** 0 added lights, 0 textures (vertex-colored `MeshStandardMaterial` + emissive ember shader hook on cigarette).
- **File size:** `src/scene/crew-props.js` 9.6 KB (budget: `< 15 KB`).

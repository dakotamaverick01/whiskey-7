# NEON-054 — Face-edge rim lines: kill the thin bright outlines, keep the moonlit rim

**Model:** Gemini 4 Neon · **Branch:** `neon/054-rim-lines` (new, from `main`) · Follow `AGENTS.md`.
Code only, **no Blender** (remote is fine). Runs **in parallel** with NEON-053 (no shared files). If `node` isn't
available, say so in your notes and push anyway. **Two pushes allowed**: push 1 = the debug view + your diagnosis
(parts 1–2), push 2 = the fix (parts 3–4).

## Goal
Up close the men's faces read as faces in moonlight: soft light along the cheek, helmet rim and shoulders, **no thin,
hard, bright lines** tracing the face edges, nose, ears or chin strap. The approved `?newman` look stays (tones, rim
weights, the warm/red/blue rim per look); only the artefact goes. AAA bar: the rim should look like light wrapping a
rounded surface, never like an outline drawn on top.

## Why
Seen in NEON-046's review and again in `?ridetest&crowd=19`: thin bright lines on face edges. They come from the
rim term in `makeTrooperSkinMaterial()` in `src/scene/anim-lab.js` (shared by the Clip lab, the crowd test and
`?crew`). Suspects, in order (check, don't assume):
- `w7Fres = pow(1 - NdV, 3.5)` goes to full strength on pixels whose normal is nearly side-on: thin or split-normal
  geometry (face/helmet seams, ears, nose, strap edges) gets a one-pixel bright rim.
- `aRimWeight` comes from a per-vertex material slot (`MAT_RIM`, face slot 3 = 0.96, slot 7 = 1.2); interpolated
  across a triangle that spans two slots it makes a bright ramp at the boundary.
- Normals after skinning on hard-edged parts; and/or the rim adding light where the surface is already in shadow.

## Your task
1. **Debug view `&rimdebug`** (in the new `trooper-rim.js`, see part 3; off by default): show rim only (black elsewhere), and
   `&rimdebug=w` shows `vRimWeight` as grey. Shots below use it.
2. **Diagnose** with it: which parts and which term make the lines. One short paragraph in your notes plus the
   debug shots.
3. **Fix in the shader / attribute setup.** `anim-lab.js` is 14.8 KB of a 15 KB cap, so **first move**
   `makeTrooperSkinMaterial()`, `updateRimColor()`, `RIM_LOOKS` and `MAT_RIM` into a new
   `src/scene/trooper-rim.js` and re-export them from `anim-lab.js` (so `crew.js`/`crowd-test.js` imports don't
   change). Fixes and the debug view live there. Tools you may use, pick what the debug view says:
   fade the fresnel back down at grazing angles (a band, not a cliff: e.g. multiply by `smoothstep(0.0, 0.08, NdV)`),
   lower the exponent's peak, stop slot interpolation (`flat` varying for the weight, WebGL2 is fine), cap the face
   slot's weight, scale the rim by the surface's own diffuse light so it doesn't glow in shadow. Keep the uniforms and
   `updateRimColor()` exactly as they are, so `?crew`'s per-look colour changes still work.
4. **Match the approved look**: rim strength on helmets and shoulders within ±15% of today (compare the same pixels
   before/after); the faces keep their blackened/streaked/clean variety.

## Allowed files
- `src/scene/trooper-rim.js`
- `src/scene/anim-lab.js`
- `review/NEON-054/*`

## Read first (don't change)
- `src/scene/crew.js` (how the material is used, `updateRimColor`), `src/scene/crowd-test.js`, `src/scene/trooper2.js`
  (the old men's rim, for comparison), `src/scene/lighting.js` (looks a/b/c), `PLAN.md` "Crew plan" §2.

## Budget (phone)
No new draw calls, textures or render passes. Shader stays one program (`customProgramCacheKey` may change name).
Fragment cost: at most a handful of extra instructions; no loops. Both files under 15 KB.

## Look at it
`node tools/serve.mjs`, browser 844×390. Save to `review/NEON-054/`, each as `*-before.jpg` (main) and `*-after.jpg`:
1. `lab-face`: `/?animlab` close on one man's face and helmet (the lines are clearest here)
2. `lab-debug`: `/?animlab&rimdebug` and `/?animlab&rimdebug=w` (after only)
3. `crowd`: `/?ridetest&crowd=19` (rows of faces, look a)
4. `crew-a`: `/?story&t=60&crew&cam=0.1,-1.6,1.9,-0.12` (warm look)
5. `crew-b`: `/?story&t=205&crew&cam=0.1,-1.6,1.9,-0.12` (red light: red rim)
6. `crew-c`: `/?story&t=150&crew&cam=0.1,-1.6,1.9,-0.12` (flak: blue rim)

## Done when
- No thin bright lines on face edges in any of the after shots, near or far men, in all three looks.
- Helmets and shoulders still carry a visible rim; side by side, the look is the approved one minus the lines.
- No page errors; `?crew`, `?animlab`, `crowd=19` all still load.
- `node tools/check.mjs NEON-054` prints PASS (or say node is missing), `SELF-CHECK.md` saved, ≤ 5 lines of notes.

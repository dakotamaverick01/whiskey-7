# NEON-045 Self-Check

## Done when
- [✓] **Lab runs with no console errors with/without rig & clip files** — Verified with real `assets/men/rig/trooper_streak.glb` (merged on `main` via NEON-043) and missing `assets/men/anims/clips.json` (built-in `idle_test_head` fallback): 0 JS console/page errors across all lab & crowd views (`lab-side.jpg`, `lab-front.jpg`, `lab-overlay.jpg`). Note: `Superhero_Male_FullBody.gltf` test-rig fallback + `TEST RIG` badge are implemented in `loadRigAsset()`, though live screenshots used the real rig now on `main`.
- [✓] **Man sits in the seat (no floating/sinking) and reads in cabin light like `?newman`** — `lab-side.jpg`, `lab-front.jpg`: seat height aligns with neighbouring troopers; `w7_mat` (`uv1`) reads palette index into `MAT_TONE` / `MAT_RIM` with the `?newman` rim-light shader.
- [?] **`&seq=` crossfades with no snap and applies `endOffset`** — Verified `&seq=idle_test_head,idle_test_head` transitions smoothly (`SEQ 1/2` → `SEQ 2/2`) with 0 errors. Non-zero `endOffset` / `endYaw` is wired in `applyRootMotion()`, but couldn't be tested against a root-motion clip because `assets/men/anims/clips.json` (NEON-044) isn't on `main` yet.
- [✓] **Crowd: 19 men animate out of step; men draws ≤ 38 and JS ms on readout** — `crowd-t60.jpg`, `crowd-t215.jpg`, `trailer/t1.jpg`–`t6.jpg`: 19 skinned men stay seated through red/green light, heads turn out of step, `man_far` casts shadows on layer 1 (shadow cameras enabled for layer 1) so `man_near` skips shadow pass, far men update every 2nd frame.
- [✓] **Six trailer shots (`&crowd=19`) + SELF-CHECK saved** — `review/NEON-045/trailer/t1.jpg` through `t6.jpg` (all ≤ 300 KB).

## Budget vs Readout (844×390)
| View | Scene draws / tris | Men readout | Budget |
|---|---|---|---|
| `lab-side.jpg` (`?animlab&cam=side`) | 52 draws · 391.4k tris | `men 1 · near 1 · draws 2 (1+1sh) · js 0.14 ms` | +1–2 draws ✓ |
| `lab-front.jpg` (`?animlab&cam=front`) | 48 draws · 391.3k tris | `men 1 · near 1 · draws 2 (1+1sh) · js 0.10 ms` | +1–2 draws ✓ |
| `crowd-t60.jpg` (`?story&t=60&crowd=19`) | 81 draws · 277.4k tris | `men 19 (near 6) · draws 38 (19+19sh) · js 0.36 ms` | ≤ 38 draws, ≤ 1.0 ms JS ✓ |
| `crowd-t215.jpg` (`?story&t=215&crowd=19`) | 104 draws · 344.8k tris | `men 19 (near 6) · draws 38 (19+19sh) · js 0.36 ms` | ≤ 38 draws, ≤ 1.0 ms JS ✓ |
| `trailer/t1–t6` (`&crowd=19`) | 77–104 draws | `men 19 (near 6) · draws 38 (19+19sh) · js 0.37–0.47 ms` | ≤ 38 draws, ≤ 1.0 ms JS ✓ |

## File sizes (limit 15 KB / 15,360 B)
- `src/scene/anim-lab.js`: 15,181 B ✓
- `src/scene/anim-lab-ui.js`: 8,867 B ✓
- `src/scene/crowd-test.js`: 6,379 B ✓

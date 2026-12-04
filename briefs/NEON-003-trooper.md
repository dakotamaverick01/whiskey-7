<!-- The owner: open the raw link on your phone, select all, copy, and paste it into a NEW chat in
Google AI Studio. Then copy Neon's whole reply (all parts, if it says CONTINUE) and paste it back to Claude. -->
# NEON-003 — A proper paratrooper figure: seated and standing

You have no access to the project files; everything you need is below. Write the code, then
reply in the exact format at the end.

## The project
Whiskey 7 is a short, phone-first 3D web scene: riding inside the C-47 "Whiskey 7" with a stick
of 18 paratroopers and a jumpmaster on the night of 5–6 June 1944. Plain JavaScript ES modules +
**Three.js r169** (from a CDN, no build step), on GitHub Pages. It must run smoothly on an iPhone.
The cabin is dark: mostly moonlight, a red jump lamp and the odd flash, so the men are seen
largely as **silhouettes and rim-lit shapes**. Shape matters far more than surface detail.

## Your task
The paratroopers are currently crude box stand-ins (code below). Write a **much better seated
paratrooper figure** as a single geometry with a colour per vertex. All 19 men share it (one
`InstancedMesh`, each copy placed, turned and sized slightly differently), so it is one draw call.

What a 1944 82nd Airborne paratrooper looked like, seated, ready to jump (reference notes):
- **M1 helmet** with chin strap, often with **camouflage netting**; face darkened (no detail needed).
- **M1942 jump suit**, baggy, with big cargo pockets on the thighs; **jump boots**.
- **T-5 main parachute pack on the back** (big, squarish), harness straps over the shoulders and
  between the legs; **reserve parachute on the chest/stomach** (box-shaped, horizontal).
- **Mae West life vest** (yellow, deflated bulges) around the upper chest, under the harness.
- Heavily loaded: musette bag, ammunition, grenades, often a **leg bag strapped to one leg** or a
  **padded rifle case (Griswold bag)** standing between the knees, held upright with both hands.
- Seated on a narrow bucket seat with his back (the main parachute) against the fuselage wall,
  **knees up, feet flat, leaning forward slightly, head often bowed**. Cramped: knees nearly reach
  the man opposite.

## Second pose: standing, hooked up
After "Stand up! Hook up!" the men stand in one line in the aisle, facing the door, each holding
his static line's snap hook up at the overhead anchor cable with his **right hand** (the cable is
about 1.74 m above the floor, just above helmet height). Knees slightly bent against the plane's
movement, leaning a little forward under the weight. The same gear as above.

## Allowed files
- `src/scene/trooper-figure.js` (new)

## What the file must export
```js
// Returns a THREE.BufferGeometry with attributes position, normal and color (linear RGB),
// non-indexed or indexed, ready for new THREE.InstancedMesh(geometry, material, 19).
export function buildTrooperGeometry() { ... }

// The standing, hooked-up pose. Same attributes and palette.
export function buildStandingTrooperGeometry() { ... }
```
**Standing convention:** origin = **on the floor between his boots**; he faces +X; +Y up; boot
soles at y = 0; top of helmet about y = 1.66; his right hand is on the **+Z** side (facing +X
with +Y up), raised to about y = 1.72.
**Coordinate convention (must match):** metres; origin = the middle of the seat top under him;
**he faces +X**; +Y is up; his back/main parachute is towards -X (the wall is at about x = -0.25);
the **floor is at y = -0.46**, so his boot soles sit on y = -0.46; his head top is about y = +0.90
when sitting up. His knees reach to about x = +0.45, his feet about x = +0.50. Width (Z) about 0.5.

The material used is `new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })`
and each instance gets an overall tint near white (0.9–1.35) via `setColorAt`. Colours in your
vertex colours should be **linear** (use `color.convertSRGBToLinear()` on sRGB values).
Suggested sRGB palette: olive drab `#4a4a36`, jump-suit khaki `#6b6448`, parachute pack canvas
`#5f5a42`, Mae West yellow `#8a7a3a` (dull), helmet `#3f4232`, boots `#3a2a1e`, face `#4a3a30`.

## The current stand-in (for reference; replace it completely)
```js
function figureParts() {   // [geometry, colour, x, y, z]; facing +X; origin = middle of the seat
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const parts = [
    [box(0.22, 0.58, 0.36), OD, 0, 0.31, 0],             // torso
    [box(0.15, 0.42, 0.32), PACK, -0.18, 0.36, 0],       // main parachute on his back
    [box(0.10, 0.18, 0.28), PACK, 0.16, 0.30, 0],        // reserve parachute on his chest
    [new THREE.SphereGeometry(0.095, 8, 6), FACE, 0.02, 0.74, 0],      // head
    [new THREE.SphereGeometry(0.125, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), HELMET, 0.01, 0.76, 0], // helmet
  ];
  for (const s of [-1, 1]) {
    parts.push(
      [box(0.42, 0.14, 0.14), OD, 0.21, 0.07, s * 0.10],   // thigh
      [box(0.13, 0.46, 0.13), OD, 0.40, -0.21, s * 0.10],  // shin
      [box(0.24, 0.08, 0.12), BOOT, 0.45, -0.44, s * 0.10], // boot (sole on the floor)
      [box(0.10, 0.30, 0.10), OD, 0.02, 0.43, s * 0.22],   // upper arm
      [box(0.30, 0.08, 0.09), OD, 0.16, 0.15, s * 0.17],   // forearm resting on the thigh
    );
  }
  return parts;
}
// The parts are translated, converted with toNonIndexed(), and their positions, normals and a
// per-vertex colour are concatenated into one BufferGeometry.
```

## Budget (phone)
- **At most 1,200 triangles per pose** (×19 men × 2 poses ≈ 46k, well within budget). Use low-segment capsules,
  cylinders, lathe shapes, bent/tapered boxes. Smooth shading where it helps the silhouette.
- No textures, no skinning/bones, no new libraries. Imports: `three` and `three/addons/...` only.
- File **under 15 KB**.

## Rules
- Touch only `src/scene/trooper-figure.js`. Note anything else that should change in your notes
  (e.g. if a second pose would help, describe it; don't build it).
- Original work, no copied models. No gore, no weapons detail beyond a bagged rifle shape.

## Reply format
The complete `src/scene/trooper-figure.js` in one code block, with the path on the line above it,
then at most 5 lines of notes. No partial snippets. If you run out of room, stop at the end of a
function, write **CONTINUE NEXT**, and wait; the owner will say "continue".

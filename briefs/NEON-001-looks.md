# NEON-001 — Three "look" presets for the cabin

**Branch:** `neon/001-looks` · **Read first:** `AGENTS.md` · **Size:** small, one session

## Goal
The owner is choosing the visual look of the whole project. Give him **three switchable lighting
and colour presets** on the existing blockout cabin, so he can compare them on his iPhone.
The chosen direction is *moody realism*: dark, cinematic, like a war film at night. The cabin
shapes are crude stand-ins: judge and tune the **light, colour, darkness and atmosphere**, not
the geometry.

| Preset | Name | Idea |
| --- | --- | --- |
| A | Moonlight | Cold blue-silver moonlight through the door and windows is the main light. The red jump light is a small accent. You can make out shapes along the cabin. |
| B | Red light | The red jump light dominates and the cabin is bathed in deep red; moonlight shows only in the windows and door. The "minutes before the jump" mood. |
| C | Blackout | Nearly black. You see almost nothing until a distant flash (flak or a searchlight) lights the cabin through the windows and door for a moment, every 4–8 s at random. |

## Allowed files
- `src/scene/lighting.js` (rewrite it: lights, fog, exposure for each preset)
- `src/scene/looks.js` (new: the three preset definitions as plain data + the switcher)

## Requirements
1. Choose the preset with `?look=a`, `?look=b` or `?look=c` in the address; the default is A.
2. A small button in the bottom-right corner ("Look A ▸") cycles through A → B → C. Create it
   from JavaScript inside `looks.js`; keep it out of the left 45% of the screen (the joystick
   lives there). Under it, a single line of small text with the preset's name.
3. Read the cabin's materials from `ctx.cabin.materials` and set their colours per preset
   (e.g. window and door glow). **Don't edit `cabin.js`**, and don't add or move geometry.
4. Each preset may set: tone-mapping exposure, fog colour and density, scene background,
   light colours, intensities and positions, and material colours/emissive.
5. Smooth, slight flicker on the red lamp is welcome; anything bigger isn't in this brief.

## Budget
- At most **+4 draw calls** over the current scene in any preset (now about 17–21).
- **No post-processing passes** (no EffectComposer, no bloom, nothing that renders the scene
  twice). No shadows. No textures.
- Lights in the scene at any one time: at most 4.

## Done when
- [ ] All three presets work by address and by button, on desktop and on a phone-sized window.
- [ ] `node tools/check.mjs NEON-001` prints PASS.
- [ ] PR includes 3 screenshots at 844×390 from the start position (one per preset, for C taken
      during a flash) and the fps / draws / tris line for each.

## Out of scope (don't do these)
Changing the cabin model, adding paratroopers, sounds, sky or outside world, camera shake.

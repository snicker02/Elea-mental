# Elea-mental

Silk, fur, fire, dirt, water and storm that grow into, burn, flood and light each other. Runs in the browser: https://snicker02.github.io/Elea-mental/

> **Flashing lights:** scenes with Lightning flash, never more than 2.5 times a second. Turn it off with Mix → Lightning at 0. It is on in the Storm element and the Drowned garden preset, and off everywhere else.

![Nine scenes from Elea-mental](preview.jpg)

## The elements

- **Silk** ties itself into knots, gimbal rings, braids, wreaths or a drifting veil, with up to 12 mirrored copies. Light runs along the threads.
- **Fur** grows stripes, mazes, spots or rosettes from the seed, turns in whorls, and parts behind a wandering point that leaves a glowing furrow.
- **Fire** is built from thousands of strands, with licks that tear off at the tips, burning on a bed of coals.
- **Dirt** is soil, clods and grains. Glowing cracks light it from below, stones float, and sand streams with the wind.
- **Water** is a rolling sea that carries threads of light. The wandering point leaves a glowing wake, and the surface can freeze into cracked plates.
- **Storm** is a funnel of wind and debris that follows the point, with lightning.

## When they meet (Mix)

- **Burn away**: a burning edge travels through the silk, turns it to sparks and ash, and it weaves itself again behind.
- **Bare soil / Sprouting fur**: fur grows out of dirt in patches.
- **Wildfire**: flames follow the wandering point across fur, dirt or water. Fur is singed and grows back.
- **Bed of coals**: cracked ground under the fire, lit by it.
- **Flood**: water fills the valleys of fur or dirt land.
- **Over water**: silk, fire and storms stand over reflecting water.
- **Rain and Lightning**: rain rings the water, and strikes light up the whole scene.

## What else it does

- **Color**: two colors, an Iris gradient, or your own photo spread over the scene.
- **Seamless loops**: every motion is back at its start after one Loop length, so recorded video repeats without a jump.
- **Sound**: the microphone or a sound file can drive the glow, the push, the waves and the dust.
- **Export**: PNG, JPG or WebP up to 8192 px, and MP4 or WebM video. Videos have no sound track.

## Controls

| | |
|---|---|
| Drag the ring | Move the hidden point that parts, pushes and kicks things (never shown in exports) |
| Drag elsewhere | Orbit (Shift or right button pans, wheel zooms) |
| Double-click / double-tap | Put the point there |
| Two fingers | Pinch zooms, drag pans |
| Space | Play / pause |

**Auto speed** (Scene) draws fewer strands and grains in the preview when a device is slow. Exports always use all of them. If the preview is still slow, set Resolution to ½×.

## Files

`index.html`, `main.js` (interface, export, dragging), `engine/shaders.js` (all the scene math), `engine/renderer.js`, `engine/strands.js`, `engine/ground.js`, `engine/audio.js`, `engine/video.js`, `engine/params.js` (every setting), `engine/presets.js`. WebGL1, no build step. Checks: `node tests/check.mjs`.

The controls come from the shared snicker-kit on snicker02.github.io. Opening `index.html` straight from disk won't work, because browsers block modules there: use GitHub Pages or `python3 -m http.server`.

## Changelog

- **0.3.0** — First public release: silk, fur, fire, dirt, water and storm that mix with each other, with seamless loops, sound, and image and video export.

## License

MIT © 2026 Brad Stefanov (snicker02)

---

Created with help from Claude AI

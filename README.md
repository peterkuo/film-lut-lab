# Film LUT Lab

A local, zero-upload WebGL film emulation lab for phones, tablets, and desktop browsers. Develop photos with classic film-inspired curves, organic grain, vignette, halation, light leaks, and an optional quartz date stamp. Save custom presets locally, back them up as JSON, share parameter-only recipe links, or export industry-standard `.cube` 3D LUTs.

- **Status:** `v001 · Beta` (pending initial GitHub Pages publication)
- **Target URL:** <https://peterkuo.github.io/film-lut-lab/>
- **More apps:** [TaiOne Web Apps Directory](https://peterkuo.github.io/webApps/)

## Features

- **100% local WebGL1 pipeline** with automatic Canvas 2D fallback (works offline and after WebGL context loss).
- **9 unlocked film stocks** (darkroom-inspired originals, not official film products): `NE100` (Neutral), `P400` (Portrait 400), `G200` (Amber 200), `T800` (Tungsten 800 with crimson halation), `S400` (Emerald 400), `V50` (Vivid 50), `CC` (Chrome), `TX400` (Silver 400 B&W), `HP400` (Soft B&W).
- **3 built-in sample scenes** (Harbor Dusk, Warm Still Life, Rainy Alley) for instant exploration before opening your own photo.
- **Full tone & film controls:** Strength, Exposure (EV), Contrast, Warmth, Tint, Fade, Highlights, Shadows, Saturation, Grain amount & size, Vignette, Halation, 4 Light leak patterns, and optional Quartz date stamp.
- **Before / After comparison:** Interactive vertical split wipe or press-and-hold Compare (or hold `Space`).
- **Custom presets & JSON backup:** Save, apply, delete (with Undo toast), export JSON backup, and import JSON across devices.
- **`.cube` 3D LUT export:** Generate a 17×17×17 `.cube` file client-side for Lightroom, DaVinci Resolve, or Premiere.
- **Multi-format export:** Download JPEG, PNG, or WebP (Original ≤ 4096 px, 2048 px, or 1200 px) or copy PNG to clipboard where supported.
- **Memory-safe on iOS Safari:** No large AI models, no FFmpeg.wasm / COOP/COEP headers. EXIF orientation aware with smart preview downsampling.

## Privacy & Page Views

Your photos never leave your device. Recipe sharing only places numeric grading parameters in the URL fragment (`#stock=...`). Only custom presets and language preference are stored in `localStorage`.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/film-lut-lab/` with a fixed title and random cache buster. It excludes URL parameters, fragments, user input, and actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and Offline Use

Browser tabs check for a new release when opened or reloaded. Installed home-screen apps keep a separate copy and update only when you tap **? → Check for updates and install**. Both modes work offline once cached.

Press `Ctrl+S` / `⌘S` (or **? → Download offline HTML**) to save a standalone single-file HTML copy. Downloaded files stay fixed on that version even online.

- **iPhone / iPad:** In Safari, tap Share → Add to Home Screen → Add.
- **Android:** In Chrome, open the ⋮ menu and choose Install or Add to Home screen.

## Languages

Shared navigation and help chrome support 18 languages. During `v001 · Beta`, darkroom UI labels are fully localized in English (`en`) and Traditional Chinese (`zh-TW`), with English fallback for other locales. All 18 directory names are filled in `tools/directory-names.json`.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). To regenerate the minimalist app icons, run `node tools/icons.mjs`.

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)

<div align="center">

<img src="public/icon.svg" width="72" alt="">

# Twist

**A 3D cube you can turn in your browser, and lessons that teach you to solve it from zero.**

[Play online](https://webgpu-cube.vercel.app) · [Start learning](https://webgpu-cube.vercel.app/#/learn/basics/pieces) · [Roadmap](docs/ROADMAP.md) · [Contributing](#contributing)

[![Tests](https://img.shields.io/github/actions/workflow/status/honkinglin/webgpu-cube/deploy.yml?branch=main&label=tests)](https://github.com/honkinglin/webgpu-cube/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

English | [简体中文](README.zh-CN.md)

<img src="docs/images/lesson-en.webp" width="800" alt="A lesson in Twist: an arrow on the cube shows each turn, and the step is complete once every turn is made">

</div>

Never solved a cube? Twist shows one small step per screen and draws an arrow on the cube. You make the turn yourself, and if it's the wrong one, Twist tells you why and turns it back.

There is nothing to install and no account. It's free, works offline after the first visit, and comes in English and Chinese.

## Features

### Learn

- **27 lessons**, from holding the cube to 6×6 and up. Basics, 2×2, 3×3, 4×4, 5×5 and faster 3×3 (CFOP) are fully hands-on. For 6×6 and up, every case plays step by step on the 3D cube.
- **Coach** for 2×2 to 5×5. It reads your cube as it is now, suggests one small step and explains why.
- **Solve your own cube**, 2×2 to 5×5. Enter the colors of a real cube. Twist checks them, points out mistakes and walks you through the solve.
- **Graduation**, 2×2 to 5×5. Solve a full scramble on your own, then see which step needed the most hints and which lesson to review.

### Practice

- **Algorithm library** with all 41 F2L, 57 OLL and 21 PLL cases, plus special cases for big cubes.
- **Random drill** that starts with three cases, adds more as you learn them, and brings them back for review after 1, 3, 7, 14 and 30 days.
- **Two-step method**: 16 algorithms that finish any 3×3 top layer.
- **Whole top layer**: solve it in one go and see how long you spent looking and turning in each step.
- **See where the time goes**: every 3×3 solve is split into steps, with a pointer to the one worth practicing.
- **Cross drill**: random crosses, compared with a shortest solution when you finish.

### Play

- **2×2 to 10×10**, by dragging, on-screen keys or keyboard.
- **Daily challenge** with the same 3×3 scramble for everyone.
- **Solve history** with averages of 5 and 12, a progress chart and replays of any scramble.
- **Patterns**: follow the arrows to make a checkerboard, a cube in a cube and seven more, then turn them back.
- **Result image** with a QR code that opens the same scramble.
- **Challenge links** that give a friend the same scramble and show who was faster.

You can also switch between dark and light, turn off sound, and pick a sticker palette that is easier to tell apart if you mix up red and green or yellow and orange.

## Screenshots

| | |
| --- | --- |
| ![Title screen](docs/images/home-en.webp) | ![Entering the colors of a real cube](docs/images/solve-en.webp) |
| Title screen | Solve your own cube |
| ![Random algorithm drill](docs/images/drill-en.webp) | ![Daily challenge with its calendar](docs/images/daily-en.webp) |
| Algorithm drill | Daily challenge |

## Controls

| Input | Action |
| --- | --- |
| Drag the cube | Turn the layer you touch |
| Drag the background, or arrow keys | Look around. Double-click the background to reset |
| `R` `L` `U` `D` `F` `B` | Turn that face. Hold `Shift` to reverse |
| `M` `E` `S` | Turn a middle layer (3×3) |
| `X` `Y` `Z` | Rotate the whole cube |
| `Ctrl`/`Cmd` + `Z` | Undo. Add `Shift` to redo |

## Browser support

Twist uses WebGPU where available and switches to WebGL2 where it isn't. The label in the corner of the scene shows which one is running. Add `?webgl` before the `#` in the address to force WebGL2.

## Run it locally

You need [Node.js](https://nodejs.org) 20 or later.

```bash
git clone https://github.com/honkinglin/webgpu-cube.git
cd webgpu-cube
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run all tests |
| `npm run build` | Check types and write a static site to `dist/` |
| `npm run preview` | Serve the built site, including offline support |

## How it works

Twist is written in TypeScript with raw WebGPU, no 3D engine. [Preact](https://preactjs.com) draws the interface and [Vite](https://vite.dev) builds it.

- **The cube never drifts.** Its state is integer positions and orientations only, however many turns you make.
- **The whole cube is one draw call.** Each piece is an instance, and the shader draws stickers with distance functions, so edges stay sharp at any distance.
- **A still cube costs almost nothing.** Frames are drawn only when something changes.
- **Pictures match the algorithms.** Each demo's starting position is worked out backward from its algorithm, and tests check the result.

| Folder | Contents |
| --- | --- |
| `src/core` | Cube model, notation, scrambles and coach. Pure logic, no browser needed |
| `src/render` | WebGPU and WebGL2 backends |
| `src/stage` | Camera, animation, dragging and the state of each mode |
| `src/content` | Lessons and algorithms |
| `src/i18n` | Language switching and the English dictionary |
| `src/ui` | Preact interface |
| `tests` | Tests for the cube model, coach, lessons, algorithms, practice modes and translations |

## Deploy your own

- **Vercel**: import the repository. The settings are in `vercel.json`. Web Analytics is optional, uses no cookies and is only included in builds made on Vercel.
- **GitHub Pages**: set Source to GitHub Actions under Settings → Pages. Every push to `main` is then tested, built and published.
- **Anywhere else**: run `npm run build` and upload `dist/` to any static host.

## Contributing

Bug reports, clearer lesson wording and code are all welcome.

- Found a problem or a confusing step? [Open an issue](https://github.com/honkinglin/webgpu-cube/issues) and say which lesson or page it was.
- Improving the English text? Edit `src/i18n/en.ts`.
- Changing code or lessons? Run `npm test && npm run build` before opening a pull request.

The detailed [contributing guide](CONTRIBUTING.md) and the [roadmap](docs/ROADMAP.md) are in Chinese for now. Issues and pull requests in English are fine.

## License

[MIT](LICENSE). The [Rubik](https://fonts.google.com/specimen/Rubik) and [ZCOOL QingKe HuangYou](https://fonts.google.com/specimen/ZCOOL+QingKe+HuangYou) fonts are under the SIL Open Font License.

This project is not affiliated with the Rubik's brand.

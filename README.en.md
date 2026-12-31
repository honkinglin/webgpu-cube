# Twist

English | [简体中文](README.md)

A 3D cube you can turn in your browser, plus lessons that teach you to solve it from zero. Rendered with raw WebGPU, no 3D engine.

Play it at <https://webgpu-cube.vercel.app>

## What's inside

- **Play**: 2×2 to 10×10. Turn by dragging, with on-screen keys or with the keyboard. Scramble, undo, redo, timer and best times. Progress is saved on your device.
- **Daily challenge**: one 3×3 scramble a day, the same for everyone. Each day you solve adds a sticker to the calendar.
- **Solve history**: every solve is kept with its time, moves and scramble. See averages of 5 and 12, chart your progress and replay any scramble. Stored only in your browser.
- **Easy-to-tell-apart colors**: for anyone who mixes up red and green or yellow and orange. The colors differ more in brightness, and each has a small symbol.
- **Send to a friend**: get a link after a solve. Your friend gets the same scramble and sees who was faster.
- **Works offline**: after the first visit you can play and take lessons without a connection, and install it like an app.
- **Coach** (2×2 to 4×4): reads your cube as it is now, gives you one small step at a time and tells you why. Follow it and it moves on by itself. Turn something else and it gives a new hint for the new position.
- **Graduation** (2×2 to 4×4): solve a fully scrambled cube from start to finish and ask for a hint only when you're stuck. Afterward it shows which step took the most hints and which lesson to review.
- **Solve your own cube** (2×2 to 4×4): enter the colors of a real cube. The site checks them, points at the piece you got wrong, then walks you through the solve one turn at a time.
- **Lessons**: basics, 2×2, 3×3, faster 3×3 (CFOP), 4×4, 5×5, 6×6 and up. 27 lessons in total, and every case plays step by step on the 3D cube. Each finished lesson adds a sticker to your progress cube. The basics and all the 2×2, 3×3 and 4×4 lessons are hands-on: arrows are drawn on the cube, you make each turn yourself, and a wrong turn is explained and turned back.
- **Algorithm library**: all 41 F2L, 57 OLL and 21 PLL cases, plus edge pairing and special cases for big cubes. A random drill starts with 3 cases and adds more as you learn them, then checks again days later.
- **Chinese and English**: follows your browser language. Switch at the top right and your choice is remembered.
- **Dark mode and sound**: dark by default with a light option. Sound can be turned off. Both are at the top right.

## Run it

You need Node.js 20 or later.

```bash
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` writes a static site to `dist/` that you can host anywhere.

## Deploy

- **GitHub Pages**: every push to `main` is tested, built and published by `.github/workflows/deploy.yml`. The first time, set Source to GitHub Actions under Settings → Pages.
- **Vercel**: import the repository. `vercel.json` already holds the settings. Turn on Web Analytics in the project to see visits per page. The analytics code uses no cookies and is only included in builds made on Vercel.

## Browser support

WebGPU first, with an automatic fallback to WebGL2. The bottom right corner shows which one is in use. Add `?webgl` to the address to force the fallback.

## Code layout

| Folder | Contents |
| --- | --- |
| `src/core` | Cube model, notation parser, scrambles, coach. Pure logic, no browser needed |
| `src/render` | WebGPU and WebGL2 backends sharing meshes and data layout |
| `src/stage` | Camera, animation queue, dragging, and the state for play and playback |
| `src/content` | Lessons and algorithms, all plain data |
| `src/i18n` | Language switching and the English dictionary |
| `src/ui` | Preact interface |
| `tests` | Tests for the model, coach, algorithms, lessons and translations |

Some design decisions:

- Cube state uses integer coordinates and orientations only, so it never drifts.
- Each piece is an instance and the whole cube is one draw call. Stickers are drawn with distance functions in the shader and stay sharp at any distance.
- Frames are drawn only when something changes. A still cube costs nothing.
- Demo starting positions are worked out backward from the algorithm, so pictures and algorithms always match.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the plan in [docs/ROADMAP.md](docs/ROADMAP.md), both in Chinese. Fixes to the English text go in `src/i18n/en.ts`.

## License

Code is released under the [MIT](LICENSE) license. This project is not affiliated with the Rubik's brand.

The fonts [Rubik](https://fonts.google.com/specimen/Rubik) and [ZCOOL QingKe HuangYou](https://fonts.google.com/specimen/ZCOOL+QingKe+HuangYou) are under the SIL OFL license.

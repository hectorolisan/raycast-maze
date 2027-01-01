# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Project

**Raycast Maze** is a first-person hedge maze for the browser. Static page: Vite 8 + TypeScript 7 + Tailwind CSS 4, no UI
framework, no backend. All visible content is in Spanish.

## Commands

pnpm is the package manager (`pnpm-lock.yaml` is committed).

- `pnpm dev` — dev server at localhost:5173
- `pnpm build` — `tsc && vite build` into `./dist/` (test files are type-checked too)
- `pnpm lint` — Oxlint (`.oxlintrc.json`)
- `pnpm format` / `pnpm format:check` — Prettier
- `pnpm test` — Vitest, unit tests of logic only (no UI/E2E tests)

CI (`ci.yml`) runs format check, lint, tests and build on pushes and PRs. `deploy.yml` publishes `./dist/` to GitHub Pages
after CI passes on `main`. Vite's `base` comes from `PAGES_BASE_PATH` (`/raycast-maze` in CI, empty locally): never hardcode
`/…` asset URLs in code. Actions are pinned to a SHA and there is no Dependabot: update dependencies and actions by hand.

## Architecture

`src/lib` is pure logic with tests next to it; `src/render` and `src/input.ts` touch the browser; `src/main.ts` wires them.

- **Maze** (`lib/maze.ts`): `size` counts corridors per side and is always odd, so there is one exact center. The grid is
  `2 * size + 1` squares wide, row-major in a `Uint8Array`, always closed by an outer wall (the raycaster has no bounds
  checks and relies on it). Randomness comes from `size` + seed through `createRandom`; an inline snapshot guards the
  output, because changing the algorithm breaks every seed players have shared.
  Generation: growing tree (`BRANCHING` picks old corridors now and then), `LOOPS` opens part of the dead ends, and the
  3 x 3 clearing around the goal gets one entrance, the farthest from the start. A test keeps the number of choices on the way
  to the center high; plain depth-first carving fails it.
- **Raycasting** (`lib/raycast.ts` + `render/`): the CPU casts one ray per screen column (DDA) into a `Float32Array`
  (`RAY_STRIDE` floats: distance, position along the wall, face). `renderer.ts` uploads it as a one-row `RGBA32F` texture and
  draws one triangle; the fragment shader turns each column into wall, floor or sky. `FACE` values are injected into the
  shader source. The FOV setting is horizontal degrees at 16:9; `halfHeightOf` turns it into the view plane used by both sides.
- **Lighting** (`render/shaders.ts`): the maze is also a texture (`uGrid`). Nearest reads walk towards the sun for shadows
  (`uSun.xy` must stay positive); linear reads give soft occlusion near walls. Leaf and gravel textures are drawn once at
  startup with Canvas 2D (`render/textures.ts`) and hold data (brightness, hue), not colors.
  `lib/light.ts` holds the palette of each time of day; its keys are uniform names, set only when the time changes.
- **Performance**: the CPU side is cheap (about 1 ms to build the largest maze, under 0.1 ms per frame of rays); fill rate is
  the limit. `lib/scaler.ts` lowers the canvas resolution on slow GPUs. Walls are stored as 255 so the grid uploads to the GPU
  without a copy; test squares for zero / non-zero.
- **Movement** (`lib/player.ts`): speeds are in squares per second and independent of the frame rate; long moves are split
  so nobody crosses a wall.
- **Screens** (`index.html` + `main.ts`): every screen is static HTML tagged with `data-screen` (space-separated list of
  screens where it shows); buttons use `data-action`. The menu is a title screen over the live maze: `menuView` circles
  the goal, right behind the title. Pointer Lock drives the game: capturing the mouse means playing, losing
  it means paused. Touch has no capture: `input.ts` keeps its own on/off state, and the last press decides which one a game
  uses (`#touch` holds the stick and the pause button). The timer adds frame time only while playing. The other screens keep the last frame and skip rendering.
  Winning and giving up share a section with `render/map.ts`: Canvas 2D from above, the shortest way (`findPath`) drawn little
  by little, plus the squares walked (`trail`) or where the player gave up.
- **Settings** (`lib/settings.ts` + `settings-dialog.ts`): `sanitizeSettings` is the only way in for storage and form values.
  Form field names match the `Settings` keys. Size and seed apply to the next game; `time: "random"` picks again on every game.
- **Sound** (`lib/synth.ts` + `audio.ts`): no audio files; `RECIPES` computes every sound as samples, and tests check the
  levels. `audio.ts` makes them in small tasks after loading and opens the `AudioContext` on the first click (browsers require
  it). Two buses: interface sounds go to `master`; wind, birds or crickets, steps and the goal go to `world`, silent unless playing.
- **CSP**: added to `index.html` at build time only (`vite.config.ts`). No inline scripts or `style` attributes in the HTML;
  set dynamic styles from JS.
- **PWA**: `vite-plugin-pwa` (`autoUpdate`) precaches everything; the service worker only exists in the production build.
- **UI**: `src/style.css` holds the shadcn-style tokens (dark neutral, primary `#333b4b`). Use tokens, never
  hardcoded colors. `primary` is for fills; use `ring` for thin lines and focus, which need more contrast.
- **Crosshair**: each shape is a `<symbol id="crosshair-…">` in `index.html`, used by the HUD and the settings. A new shape needs
  the symbol, its option in the form and its id in `CROSSHAIRS`.

## Conventions

- Commits follow Conventional Commits, in English and lowercase (`feat(maze): …`).
- Features go on a `feat/<slug>` branch with tests and a squash-merged PR; everything else goes straight to `main`.

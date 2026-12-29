# Raycast Maze

First-person **hedge maze** for the browser: a different maze every game, and one goal, reach the center.

- **Vite 8** + **TypeScript 7** — static page, no framework, no backend.
- **WebGL2** — shades the walls, floor and sky found by the raycaster, no 3D library.
- **Tailwind CSS 4** — three switchable UI styles.
- **vite-plugin-pwa** — installable, works offline.
- **Fontsource** — self-hosted fonts.
- **Oxlint** + **Prettier** — linting and formatting.
- **Vitest** — unit tests.
- **pnpm** — package manager.

> Live demo: [hectorolisan.github.io/raycast-maze](https://hectorolisan.github.io/raycast-maze/)

![cover](./public/cover.webp)

## Features

- **New maze every game**, always with a way to the center, where a golden light marks the goal.
- **Size** from 7 × 7 to 101 × 101 corridors.
- **Seed**: the same seed and size always give the same maze, to repeat it or race a friend.
- **Timer** that stops while the game is paused.
- **Three UI styles**: dark garden, classic (light/dark with a primary color) and 90s retro.

| Control   | Action |
| :-------- | :----- |
| `W A S D` | Move   |
| Mouse     | Look   |
| `Esc`     | Pause  |

## How It Works

The maze is a flat 2D grid of walls and open squares. For every screen column the CPU casts one ray from the player, finds the
wall it hits and its distance: far walls become short lines, near walls tall ones. The GPU then paints each column with leaves,
sunlight, shadows and haze. On slow GPUs the game lowers its own resolution to stay smooth.

## Project Structure

```
/
├── public/
│   ├── cover.webp
│   └── favicon.svg
├── src/
│   ├── lib/                    # Pure logic, tests next to each file
│   │   ├── maze.ts             # Seeded maze generator
│   │   ├── player.ts           # Movement, collisions, goal check
│   │   ├── random.ts           # Seeded PRNG and random seeds
│   │   ├── raycast.ts          # One ray per screen column (DDA)
│   │   ├── scaler.ts           # Resolution scaling for slow GPUs
│   │   ├── settings.ts         # Settings validation and storage
│   │   └── time.ts             # Timer format
│   ├── render/
│   │   ├── renderer.ts         # WebGL2 setup and frame drawing
│   │   ├── shaders.ts          # Walls, floor, sky and lighting
│   │   └── textures.ts         # Leaf and gravel textures
│   ├── input.ts                # Keyboard and mouse capture
│   ├── main.ts                 # Screens and game loop
│   ├── settings-dialog.ts      # Settings form
│   ├── style.css               # Tailwind + design tokens of the three styles
│   └── theme.ts                # Applies UI style, mode and primary color
├── .github/workflows/          # CI, Pages deploy
├── AGENTS.md
├── index.html                  # Every screen, as static HTML
├── LICENSE
├── package.json
├── vite.config.ts              # Base path, PWA, CSP
└── README.md
```

## Available Scripts

| Command             | Action                                                                                   |
| :------------------ | :--------------------------------------------------------------------------------------- |
| `pnpm install`      | Install all dependencies                                                                 |
| `pnpm dev`          | Start dev server at `localhost:5173`                                                     |
| `pnpm build`        | Type-check and build into `./dist/` (deployed to GitHub Pages after CI passes on `main`) |
| `pnpm preview`      | Preview the production build                                                             |
| `pnpm lint`         | Run Oxlint                                                                               |
| `pnpm format`       | Format with Prettier                                                                     |
| `pnpm format:check` | Check formatting                                                                         |
| `pnpm test`         | Run Vitest                                                                               |

> You can also use `npm` or `bun` if you prefer.

---

Developed by Héctor Olivares Sánchez.

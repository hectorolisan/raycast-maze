# Raycast Maze

First-person **hedge maze** for the browser: a different maze every game, and one goal, reach the center.

- **Vite 8** + **TypeScript 7** — static page, no framework, no backend.
- **Tailwind CSS 4** — three switchable UI styles.
- **Oxlint** + **Prettier** — linting and formatting.
- **Vitest** — unit tests.
- **pnpm** — package manager.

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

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

- **UI styles**: `src/style.css` defines the same shadcn-style tokens three times, selected by `data-ui` on `<html>`:
  `garden` (default), `tokens` (shared with other hectorolisan apps, with `.dark` and `--primary-*`) and `retro`. Use tokens,
  never hardcoded colors. `theme(static)` keeps every Tailwind color variable available at runtime for the primary color.

## Conventions

- Commits follow Conventional Commits, in English and lowercase (`feat(maze): …`).
- Features go on a `feat/<slug>` branch with tests and a squash-merged PR; everything else goes straight to `main`.

import { createRandom } from "./random";

export const MIN_SIZE = 7;
export const MAX_SIZE = 101;
export const DEFAULT_SIZE = 15;

/** full white: the grid doubles as the GPU map texture */
export const WALL = 255;

export interface Maze {
  /** grid squares per side: 2 * size + 1 */
  width: number;
  /** row-major, WALL or 0 */
  grid: Uint8Array;
  start: { x: number; y: number; angle: number };
  goal: { x: number; y: number };
}

/** Odd, so there is one exact center corridor */
export function clampSize(size: number): number {
  if (!Number.isFinite(size)) return DEFAULT_SIZE;
  const clamped = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(size)));
  return clamped % 2 ? clamped : clamped + 1;
}

/** chance of growing from an old corridor instead of the newest: more branches, shorter corridors */
const BRANCHING = 0.1;
/** share of dead ends opened into a loop, so following one wall is not enough */
const LOOPS = 0.3;
/** squares from the goal to the edge of its clearing (3 x 3 corridors) */
const CLEARING = 2;

/** Steps from the start to every square; -1 if there is no way */
export function distancesFrom({ grid, width }: Pick<Maze, "grid" | "width">, start: number): Int32Array {
  const distances = new Int32Array(grid.length).fill(-1);
  const queue = [start];
  distances[start] = 0;
  for (const square of queue) {
    for (const next of [square + 1, square + width, square - 1, square - width]) {
      if (grid[next] || distances[next] >= 0) continue;
      distances[next] = distances[square] + 1;
      queue.push(next);
    }
  }
  return distances;
}

export function squareOf({ width }: Pick<Maze, "width">, { x, y }: { x: number; y: number }): number {
  return Math.floor(y) * width + Math.floor(x);
}

/** Squares of a shortest way from the start to the goal, both included */
export function findPath(maze: Maze): number[] {
  const { width } = maze;
  const toGoal = distancesFrom(maze, squareOf(maze, maze.goal));
  const path = [squareOf(maze, maze.start)];
  for (let left = toGoal[path[0]] - 1; left >= 0; left--) {
    const square = path[path.length - 1];
    path.push([1, width, -1, -width].map((step) => square + step).find((next) => toGoal[next] === left)!);
  }
  return path;
}

/** Centers of the first squares of a path, up to progress (0 to 1); the last point moves smoothly between squares */
export function pointsAlong(path: number[], width: number, progress: number): { x: number; y: number }[] {
  const center = (square: number) => ({ x: (square % width) + 0.5, y: Math.floor(square / width) + 0.5 });
  const reached = progress * (path.length - 1);
  const last = Math.floor(reached);
  const points = path.slice(0, last + 1).map(center);
  if (last < reached) {
    const from = points[last];
    const to = center(path[last + 1]);
    const rest = reached - last;
    points.push({ x: from.x + (to.x - from.x) * rest, y: from.y + (to.y - from.y) * rest });
  }
  return points;
}

/**
 * Corridors sit on odd coordinates, with a wall square between neighbors.
 * 1. Growing tree: reaches every corridor, so there is always a way.
 * 2. Some dead ends become loops.
 * 3. The clearing in the center gets a single entrance, as far from the start as possible.
 */
export function generateMaze(requestedSize: number, seed: string): Maze {
  const size = clampSize(requestedSize);
  const width = size * 2 + 1;
  const random = createRandom(`${size}:${seed}`);
  const grid = new Uint8Array(width * width).fill(WALL);
  const start = width + 1;
  const options = [0, 0, 0, 0];

  const inClearing = (cell: number) => {
    const x = cell % width;
    return Math.abs(x - size) <= CLEARING && Math.abs((cell - x) / width - size) <= CLEARING;
  };

  /** fills options with the steps to neighbors that accept() likes; returns how many */
  function findSteps(cell: number, accept: (step: number) => boolean): number {
    const x = cell % width;
    let count = 0;
    if (x < width - 2 && accept(1)) options[count++] = 1;
    if (cell + 2 * width < grid.length && accept(width)) options[count++] = width;
    if (x > 1 && accept(-1)) options[count++] = -1;
    if (cell > 2 * width && accept(-width)) options[count++] = -width;
    return count;
  }

  // open from the beginning, so corridors grow around it
  for (let y = size - CLEARING; y <= size + CLEARING; y++) {
    grid.fill(0, y * width + size - CLEARING, y * width + size + CLEARING + 1);
  }

  const active = [start];
  grid[start] = 0;
  while (active.length) {
    const index = random() < BRANCHING ? Math.floor(random() * active.length) : active.length - 1;
    const cell = active[index];
    const count = findSteps(cell, (step) => grid[cell + 2 * step] === WALL);
    if (count === 0) {
      active.splice(index, 1);
      continue;
    }
    const step = options[Math.floor(random() * count)];
    grid[cell + step] = 0;
    grid[cell + 2 * step] = 0;
    active.push(cell + 2 * step);
  }

  for (let y = 1; y < width; y += 2) {
    for (let x = 1; x < width; x += 2) {
      const cell = y * width + x;
      if (cell === start || inClearing(cell)) continue;
      const exits = findSteps(cell, (step) => grid[cell + step] === 0);
      if (exits !== 1 || random() >= LOOPS) continue;
      const count = findSteps(cell, (step) => grid[cell + step] === WALL && !inClearing(cell + 2 * step));
      if (count) grid[cell + options[Math.floor(random() * count)]] = 0;
    }
  }

  const goal = size * width + size;
  const distances = distancesFrom({ grid, width }, start);
  let entrance = 0;
  let farthest = -1;
  for (const out of [1, width, -1, -width]) {
    const along = Math.abs(out) === 1 ? width : 1;
    for (let shift = -CLEARING; shift <= CLEARING; shift += 2) {
      const wall = goal + out * (CLEARING + 1) + along * shift;
      if (distances[wall + out] <= farthest) continue;
      farthest = distances[wall + out];
      entrance = wall;
    }
  }
  grid[entrance] = 0;

  return {
    width,
    grid,
    start: { x: 1.5, y: 1.5, angle: grid[start + 1] ? Math.PI / 2 : 0 },
    goal: { x: size + 0.5, y: size + 0.5 },
  };
}

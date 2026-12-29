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

/** Depth-first carving reaches every corridor, so the goal always has a way in */
export function generateMaze(requestedSize: number, seed: string): Maze {
  const size = clampSize(requestedSize);
  const width = size * 2 + 1;
  const random = createRandom(`${size}:${seed}`);
  const grid = new Uint8Array(width * width).fill(WALL);
  const steps = [1, width, -1, -width];
  const stack = new Uint32Array(size * size);
  const start = width + 1;
  const options = [0, 0, 0, 0];

  stack[0] = start;
  grid[start] = 0;
  for (let top = 0; top >= 0;) {
    const cell = stack[top];
    const x = cell % width;
    const y = (cell - x) / width;
    let count = 0;
    if (x < width - 2 && grid[cell + 2]) options[count++] = steps[0];
    if (y < width - 2 && grid[cell + 2 * width]) options[count++] = steps[1];
    if (x > 1 && grid[cell - 2]) options[count++] = steps[2];
    if (y > 1 && grid[cell - 2 * width]) options[count++] = steps[3];
    if (count === 0) {
      top--;
      continue;
    }
    const step = options[Math.floor(random() * count)];
    grid[cell + step] = 0;
    grid[cell + 2 * step] = 0;
    stack[++top] = cell + 2 * step;
  }

  // clearing around the goal
  for (let y = size - 1; y <= size + 1; y++) grid.fill(0, y * width + size - 1, y * width + size + 2);

  return {
    width,
    grid,
    start: { x: 1.5, y: 1.5, angle: grid[start + 1] ? Math.PI / 2 : 0 },
    goal: { x: size + 0.5, y: size + 0.5 },
  };
}

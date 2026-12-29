import { describe, expect, test } from "vitest";
import { clampSize, DEFAULT_SIZE, generateMaze, MAX_SIZE, MIN_SIZE, type Maze, WALL } from "./maze";

/** open squares reachable from the start */
function flood({ grid, width, start }: Maze): Set<number> {
  const first = Math.floor(start.y) * width + Math.floor(start.x);
  const seen = new Set([first]);
  for (const cell of seen) {
    for (const next of [cell + 1, cell - 1, cell + width, cell - width]) if (!grid[next]) seen.add(next);
  }
  return seen;
}

describe("generateMaze", () => {
  test.each([MIN_SIZE, 9, 15, 51, MAX_SIZE])("size %i: every open square, goal included, is reachable", (size) => {
    for (let i = 0; i < 20; i++) {
      const maze = generateMaze(size, `seed-${i}`);
      const reachable = flood(maze);
      expect(reachable.has(Math.floor(maze.goal.y) * maze.width + Math.floor(maze.goal.x))).toBe(true);
      expect(reachable.size).toBe(maze.grid.filter((square) => !square).length);
    }
  });

  test("is closed by an outer wall", () => {
    const { grid, width } = generateMaze(MIN_SIZE, "border");
    for (let i = 0; i < width; i++) {
      expect([grid[i], grid[i * width], grid[i * width + width - 1], grid[(width - 1) * width + i]]).toEqual([
        WALL,
        WALL,
        WALL,
        WALL,
      ]);
    }
  });

  test("starts facing an open square", () => {
    for (let i = 0; i < 20; i++) {
      const { grid, width, start } = generateMaze(MIN_SIZE, `facing-${i}`);
      const x = Math.floor(start.x + Math.cos(start.angle));
      const y = Math.floor(start.y + Math.sin(start.angle));
      expect(grid[y * width + x]).toBe(0);
    }
  });

  test("same seed, same maze; other seed, other maze", () => {
    expect(generateMaze(21, "abc")).toEqual(generateMaze(21, "abc"));
    expect(generateMaze(21, "abc").grid).not.toEqual(generateMaze(21, "abd").grid);
  });

  // changing the algorithm breaks every seed players have shared
  test("seeds keep producing the same maze between versions", () => {
    const { grid, width } = generateMaze(MIN_SIZE, "raycast");
    const rows = Array.from({ length: width }, (_, y) =>
      Array.from(grid.subarray(y * width, (y + 1) * width), (square) => (square ? "#" : " ")).join(""),
    );
    expect(rows).toMatchInlineSnapshot(`
      [
        "###############",
        "#   #   #     #",
        "### ### # # ###",
        "# #   #   #   #",
        "# ### ####### #",
        "#     #   #   #",
        "# ####    # # #",
        "#           # #",
        "######   #### #",
        "#     #       #",
        "# ##### #######",
        "# #   # #     #",
        "# # # # ##### #",
        "#   #         #",
        "###############",
      ]
    `);
  });
});

test.each([
  [1, MIN_SIZE],
  [500, MAX_SIZE],
  [16, 17],
  [Number.NaN, DEFAULT_SIZE],
])("clampSize(%d) is %i", (size, expected) => expect(clampSize(size)).toBe(expected));

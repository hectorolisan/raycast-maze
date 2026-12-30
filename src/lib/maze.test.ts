import { describe, expect, test } from "vitest";
import {
  clampSize,
  DEFAULT_SIZE,
  distancesFrom,
  findPath,
  generateMaze,
  MAX_SIZE,
  MIN_SIZE,
  type Maze,
  pointsAlong,
  squareOf,
  WALL,
} from "./maze";

function exitsOf({ grid, width }: Maze, cell: number): number {
  return [1, width, -1, -width].filter((step) => !grid[cell + step]).length;
}

describe("generateMaze", () => {
  test.each([MIN_SIZE, 15, 31, MAX_SIZE])("size %i: every open square, goal included, is reachable", (size) => {
    for (let i = 0; i < 20; i++) {
      const maze = generateMaze(size, `seed-${i}`);
      const distances = distancesFrom(maze, squareOf(maze, maze.start));
      expect(distances[squareOf(maze, maze.goal)]).toBeGreaterThan(0);
      expect(maze.grid.every((square, index) => square === WALL || distances[index] >= 0)).toBe(true);
    }
  });

  test("the way to the center is full of choices, not one long corridor", () => {
    let junctions = 0;
    let loops = 0;
    for (let i = 0; i < 50; i++) {
      const maze = generateMaze(15, `choices-${i}`);
      junctions += findPath(maze)
        .slice(0, -1)
        .filter((square) => exitsOf(maze, square) > 2).length;
      // a tree has one passage less than corridors; the clearing is left out
      let corridors = 0;
      let exits = 0;
      for (let y = 1; y < maze.width; y += 2) {
        for (let x = 1; x < maze.width; x += 2) {
          if (Math.max(Math.abs(x - 15), Math.abs(y - 15)) <= 2) continue;
          corridors++;
          exits += exitsOf(maze, y * maze.width + x);
        }
      }
      // the entrance to the clearing counts as one exit
      loops += (exits - 1) / 2 - (corridors - 1);
    }
    expect(junctions / 50).toBeGreaterThan(8);
    expect(loops / 50).toBeGreaterThan(3);
  });

  test("the clearing has a single entrance", () => {
    for (const size of [MIN_SIZE, 15, MAX_SIZE]) {
      const { grid, width } = generateMaze(size, "entrance");
      let open = 0;
      for (let i = -3; i <= 3; i++) {
        for (const [x, y] of [
          [size + i, size - 3],
          [size + i, size + 3],
          [size - 3, size + i],
          [size + 3, size + i],
        ]) {
          if (!grid[y * width + x]) open++;
        }
      }
      expect(open).toBe(1);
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
        "#######################",
        "#       #         #   #",
        "####### ### ##### # # #",
        "#   #   #   #   #   # #",
        "# ### ### ### # ### # #",
        "#   # #   #   #   #   #",
        "# # # # ### ##### ### #",
        "# #   #         #   # #",
        "# ####### ######### # #",
        "#       #     # #   # #",
        "# ##### #     # # ### #",
        "#     # #     # #   # #",
        "# ### # #     # ### # #",
        "# #   # #     #     # #",
        "# # ### ######### ### #",
        "# # #     #   #     # #",
        "# # # # ### # ##### # #",
        "# #         # #   # # #",
        "# ########### # # # ###",
        "#   #   #   # # # #   #",
        "# # # # # # ### # ### #",
        "#     #   #     #     #",
        "#######################",
      ]
    `);
  });
});

test.each([MIN_SIZE, 15, MAX_SIZE])("findPath, size %i: walks open squares to the goal, the shortest way", (size) => {
  const maze = generateMaze(size, "path");
  const path = findPath(maze);
  const start = squareOf(maze, maze.start);
  const goal = squareOf(maze, maze.goal);
  expect([path[0], path.at(-1)]).toEqual([start, goal]);
  expect(path.length).toBe(distancesFrom(maze, start)[goal] + 1);
  for (let i = 1; i < path.length; i++) {
    expect(maze.grid[path[i]]).toBe(0);
    expect([1, maze.width]).toContain(Math.abs(path[i] - path[i - 1]));
  }
});

test("pointsAlong grows from the first square to the last", () => {
  // right, right, down on a grid 10 squares wide
  const path = [11, 12, 13, 23];
  expect(pointsAlong(path, 10, 0)).toEqual([{ x: 1.5, y: 1.5 }]);
  expect(pointsAlong(path, 10, 0.5)).toEqual([
    { x: 1.5, y: 1.5 },
    { x: 2.5, y: 1.5 },
    { x: 3, y: 1.5 },
  ]);
  expect(pointsAlong(path, 10, 1)).toEqual([
    { x: 1.5, y: 1.5 },
    { x: 2.5, y: 1.5 },
    { x: 3.5, y: 1.5 },
    { x: 3.5, y: 2.5 },
  ]);
});

test.each([
  [1, MIN_SIZE],
  [500, MAX_SIZE],
  [16, 17],
  [Number.NaN, DEFAULT_SIZE],
])("clampSize(%d) is %i", (size, expected) => expect(clampSize(size)).toBe(expected));

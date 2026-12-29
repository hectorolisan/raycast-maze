import { expect, test } from "vitest";
import { generateMaze } from "./maze";
import { createPlayer, createStride, hasReachedGoal, movePlayer } from "./player";

const maze = generateMaze(15, "player");
const idle = { forward: 0, strafe: 0 };

test("walks forward from the start, then stops when keys are released", () => {
  const player = createPlayer(maze);
  for (let i = 0; i < 30; i++) movePlayer(player, maze, { forward: 1, strafe: 0 }, 1 / 60);
  expect(Math.hypot(player.x - maze.start.x, player.y - maze.start.y)).toBeGreaterThan(1);
  for (let i = 0; i < 60; i++) movePlayer(player, maze, idle, 1 / 60);
  expect(Math.hypot(player.velocityX, player.velocityY)).toBeLessThan(0.01);
});

test("never enters a wall, even with long frames", () => {
  const player = createPlayer(maze);
  for (let i = 0; i < 5000; i++) {
    player.angle = i * 0.37;
    movePlayer(player, maze, { forward: 1, strafe: i % 3 === 0 ? 1 : -1 }, i % 7 === 0 ? 0.1 : 1 / 60);
    expect(maze.grid[Math.floor(player.y) * maze.width + Math.floor(player.x)]).toBe(0);
  }
});

/** speed in the open clearing after one step */
function speedWith(strafe: number): number {
  const player = { ...createPlayer(maze), ...maze.goal };
  movePlayer(player, maze, { forward: 1, strafe }, 0.05);
  return Math.hypot(player.velocityX, player.velocityY);
}

test("diagonal is not faster than straight", () => expect(speedWith(1)).toBeCloseTo(speedWith(0)));

test("goal is reached only near the center", () => {
  const player = createPlayer(maze);
  expect(hasReachedGoal(player, maze)).toBe(false);
  expect(hasReachedGoal({ ...player, ...maze.goal }, maze)).toBe(true);
});

test("walking into a wall is one strong impact, then none", () => {
  const player = { ...createPlayer(maze), angle: Math.PI };
  const impacts = Array.from({ length: 60 }, () => movePlayer(player, maze, { forward: 1, strafe: 0 }, 1 / 60));
  expect(impacts.filter(({ impact }) => impact > 1.6)).toHaveLength(1);
  expect(impacts.at(-1)!.distance).toBeCloseTo(0);
});

test("footsteps follow the distance walked and stop with the player", () => {
  const stride = createStride();
  const count = (frames: number, distance: number) =>
    Array.from({ length: frames }, () => stride(distance)).filter(Boolean);
  expect(count(100, 0)).toHaveLength(0);
  expect(count(115, 0.1)).toHaveLength(10);
});

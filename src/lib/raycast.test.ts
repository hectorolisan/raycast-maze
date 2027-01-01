import { expect, test } from "vitest";
import { generateMaze, MAX_SIZE } from "./maze";
import { castRays, FACE, halfHeightOf, RAY_STRIDE } from "./raycast";

// 5x5 room: open 3x3 center
const room = Uint8Array.from({ length: 25 }, (_, i) => {
  const [x, y] = [i % 5, Math.floor(i / 5)];
  return x % 4 === 0 || y % 4 === 0 ? 1 : 0;
});

function cast(angle: number, columns = 1, x = 2.5, y = 2) {
  const out = new Float32Array(columns * RAY_STRIDE);
  castRays(room, 5, { x, y, angle, halfWidth: 0.8 }, columns, out);
  return out;
}

test.each([
  ["east", 0, 1.5, 2, FACE.west],
  ["south", Math.PI / 2, 2, 2.5, FACE.north],
  ["west", Math.PI, 1.5, 2, FACE.east],
  ["north", -Math.PI / 2, 1, 2.5, FACE.south],
])("looking %s hits the facing wall", (_, angle, distance, along, face) => {
  const [d, u, f] = cast(angle);
  expect(d).toBeCloseTo(distance);
  expect(u).toBeCloseTo(along);
  expect(f).toBe(face);
});

test("a flat wall has the same distance in every column (no fisheye)", () => {
  const rays = cast(0, 9, 3.2, 2.5);
  for (let column = 0; column < 9; column++) expect(rays[column * RAY_STRIDE]).toBeCloseTo(0.8);
});

test("every ray ends on a wall inside the largest maze", () => {
  const { grid, width, goal } = generateMaze(MAX_SIZE, "rays");
  const out = new Float32Array(500 * RAY_STRIDE);
  for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
    castRays(grid, width, { ...goal, angle, halfWidth: 0.8 }, 500, out);
    for (let i = 0; i < out.length; i += RAY_STRIDE) {
      expect(out[i]).toBeGreaterThan(0);
      expect(out[i]).toBeLessThan(width * 2);
    }
  }
});

test("90 degrees on 16:9 sees as far to each side as ahead", () => {
  expect(halfHeightOf(90, 16 / 9) * (16 / 9)).toBeCloseTo(1);
  expect(halfHeightOf(60, 1)).toBeLessThan(halfHeightOf(110, 1));
});

test("an upright screen sees as far to the sides as a lying one sees up and down", () => {
  expect(halfHeightOf(80, 9 / 19) * (9 / 19)).toBeCloseTo(halfHeightOf(80, 19 / 9));
});

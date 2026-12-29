import { afterEach, expect, test, vi } from "vitest";
import { LIGHTS, resolveTime, TIMES_OF_DAY } from "./light";

afterEach(() => vi.restoreAllMocks());

test.each(TIMES_OF_DAY)("the %s sun is a unit vector the shadow walk can follow", (time) => {
  const { uSun } = LIGHTS[time];
  expect(Math.min(...uSun)).toBeGreaterThan(0);
  expect(Math.hypot(...uSun)).toBeCloseTo(1, 2);
});

test("random can give every time of day, a fixed one never changes", () => {
  const random = vi.spyOn(Math, "random");
  const picks = [0, 0.5, 0.999].map((value) => {
    random.mockReturnValue(value);
    return resolveTime("random");
  });
  expect(picks).toEqual([...TIMES_OF_DAY]);
  expect(resolveTime("night")).toBe("night");
});

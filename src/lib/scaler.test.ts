import { expect, test } from "vitest";
import { createScaler } from "./scaler";

/** runs 1000 frames whose time depends on the current scale */
function settle(frameTime: (scale: number) => number): number {
  const scaler = createScaler();
  for (let i = 0; i < 1000; i++) scaler.sample(frameTime(scaler.scale));
  return scaler.scale;
}

test("fast GPUs keep full resolution", () => expect(settle(() => 16.7)).toBe(1));

test("slow GPUs lower it until the game is smooth", () => {
  const scale = settle((current) => 30 * current ** 2);
  expect(scale).toBeLessThan(1);
  expect(30 * scale ** 2).toBeLessThanOrEqual(20);
});

test("never goes below half", () => {
  const scale = settle((current) => 200 * current ** 2);
  expect(scale).toBeGreaterThanOrEqual(0.5);
  expect(scale).toBeLessThan(0.6);
});

test("goes back to full resolution when the screen is the limit", () => expect(settle(() => 33.3)).toBeCloseTo(1));

test("ignores long gaps", () => expect(settle(() => 5000)).toBe(1));

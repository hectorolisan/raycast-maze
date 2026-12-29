import { expect, test } from "vitest";
import { createRandom, randomSeed } from "./random";

test("same seed repeats the sequence, inside [0, 1)", () => {
  const [a, b] = [createRandom("x"), createRandom("x")];
  for (let i = 0; i < 1000; i++) {
    const value = a();
    expect(value).toBe(b());
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  }
});

test("random seeds differ and are typeable", () => {
  const seeds = Array.from({ length: 50 }, randomSeed);
  expect(new Set(seeds).size).toBe(50);
  for (const seed of seeds) expect(seed).toMatch(/^[0-9A-Z]{1,7}$/);
});

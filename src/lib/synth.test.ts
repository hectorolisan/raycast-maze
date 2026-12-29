import { expect, test } from "vitest";
import { RECIPES, SAMPLE_RATE } from "./synth";

const sounds = Object.entries(RECIPES).flatMap(([name, make]) =>
  make().map((samples, take) => ({ name, take, samples })),
);

test.each(sounds)("$name $take is audible, never clips and ends in silence", ({ samples }) => {
  const peak = samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0);
  expect(peak).toBeGreaterThan(0.1);
  expect(peak).toBeLessThanOrEqual(0.81);
  expect(samples[0]).toBeCloseTo(0);
  expect(samples.at(-1)).toBeCloseTo(0);
});

test("steps are shorter than the time between two of them", () => {
  for (const { samples } of sounds.filter(({ name }) => name === "step")) {
    expect(samples.length / SAMPLE_RATE).toBeLessThan(0.3);
  }
});

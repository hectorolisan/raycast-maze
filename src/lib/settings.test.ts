import { afterEach, expect, test, vi } from "vitest";
import { DEFAULT_SIZE, MAX_SIZE } from "./maze";
import { loadSettings, sanitizeSettings, saveSettings } from "./settings";

const defaults = { size: DEFAULT_SIZE, seed: "", sensitivity: 1, ui: "garden", mode: "dark", primary: "teal" };

afterEach(() => vi.unstubAllGlobals());

test.each([null, undefined, 7, "text", [], {}])("%j gives the defaults", (input) => {
  expect(sanitizeSettings(input)).toEqual(defaults);
});

test("keeps valid values and fixes the rest", () => {
  const seed = `  ${"x".repeat(50)}`;
  expect(sanitizeSettings({ size: "9999", seed, sensitivity: -4, ui: "retro", mode: "neon", primary: "red" })).toEqual({
    size: MAX_SIZE,
    seed: "x".repeat(32),
    sensitivity: 0.2,
    ui: "retro",
    mode: "dark",
    primary: "red",
  });
  expect(sanitizeSettings({ size: "abc", sensitivity: "abc", seed: { a: 1 } })).toEqual(defaults);
});

test("survives a save and load", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  const settings = sanitizeSettings({ size: 31, seed: "hola", ui: "tokens" });
  saveSettings(settings);
  expect(loadSettings()).toEqual(settings);
  store.set([...store.keys()][0], "{broken");
  expect(loadSettings()).toEqual(defaults);
});

test("works with storage blocked", () => {
  vi.stubGlobal("localStorage", undefined);
  expect(() => saveSettings(sanitizeSettings(null))).not.toThrow();
  expect(loadSettings()).toEqual(defaults);
});

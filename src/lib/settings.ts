import { TIMES_OF_DAY } from "./light";
import { clampSize, DEFAULT_SIZE } from "./maze";

export const CROSSHAIRS = ["dot", "cross", "plus", "square"] as const;
export const TIMES = [...TIMES_OF_DAY, "random"] as const;
export const MAX_SEED_LENGTH = 32;
export const SENSITIVITY = { min: 0.2, max: 3, default: 1 };
export const VOLUME = { min: 0, max: 100, default: 70 };
/** horizontal degrees on a 16:9 screen */
export const FOV = { min: 60, max: 110, default: 80 };

export interface Settings {
  size: number;
  /** empty: a new maze every game */
  seed: string;
  sensitivity: number;
  fov: number;
  crosshair: (typeof CROSSHAIRS)[number];
  volume: number;
  /** random: a new one every game */
  time: (typeof TIMES)[number];
}

const STORAGE_KEY = "raycast-maze:settings";

function inRange(value: unknown, range: typeof FOV): number {
  const number = Number(value ?? range.default);
  return Number.isFinite(number) ? Math.min(range.max, Math.max(range.min, number)) : range.default;
}

function oneOf<T>(options: readonly T[], value: unknown): T {
  return options.includes(value as T) ? (value as T) : options[0];
}

/** Storage and form values are not trusted: anything invalid falls back to its default */
export function sanitizeSettings(input: unknown): Settings {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Partial<Record<keyof Settings, unknown>>;
  return {
    size: clampSize(Number(raw.size ?? DEFAULT_SIZE)),
    seed: typeof raw.seed === "string" ? raw.seed.trim().slice(0, MAX_SEED_LENGTH) : "",
    sensitivity: inRange(raw.sensitivity, SENSITIVITY),
    fov: inRange(raw.fov, FOV),
    crosshair: oneOf(CROSSHAIRS, raw.crosshair),
    volume: inRange(raw.volume, VOLUME),
    time: oneOf(TIMES, raw.time),
  };
}

export function loadSettings(): Settings {
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return sanitizeSettings(null);
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // storage blocked: settings last until the page closes
  }
}

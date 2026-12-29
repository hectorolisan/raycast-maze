import { clampSize, DEFAULT_SIZE } from "./maze";

export const UI_STYLES = ["garden", "tokens", "retro"] as const;
export const MODES = ["dark", "light"] as const;
// prettier-ignore
export const PRIMARY_COLORS = [
  "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan",
  "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose", "neutral",
] as const;

export const MAX_SEED_LENGTH = 32;
export const SENSITIVITY = { min: 0.2, max: 3, default: 1 };

export interface Settings {
  size: number;
  /** empty: a new maze every game */
  seed: string;
  sensitivity: number;
  ui: (typeof UI_STYLES)[number];
  /** mode and primary only apply to the "tokens" style */
  mode: (typeof MODES)[number];
  primary: (typeof PRIMARY_COLORS)[number];
}

const STORAGE_KEY = "raycast-maze:settings";

function oneOf<T>(options: readonly T[], value: unknown): T {
  return options.includes(value as T) ? (value as T) : options[0];
}

/** Storage and form values are not trusted: anything invalid falls back to its default */
export function sanitizeSettings(input: unknown): Settings {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Partial<Record<keyof Settings, unknown>>;
  const sensitivity = Number(raw.sensitivity ?? SENSITIVITY.default);
  return {
    size: clampSize(Number(raw.size ?? DEFAULT_SIZE)),
    seed: typeof raw.seed === "string" ? raw.seed.trim().slice(0, MAX_SEED_LENGTH) : "",
    sensitivity: Number.isFinite(sensitivity)
      ? Math.min(SENSITIVITY.max, Math.max(SENSITIVITY.min, sensitivity))
      : SENSITIVITY.default,
    ui: oneOf(UI_STYLES, raw.ui),
    mode: oneOf(MODES, raw.mode),
    primary: oneOf(PRIMARY_COLORS, raw.primary ?? "teal"),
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

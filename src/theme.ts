import type { Settings } from "./lib/settings";

// light tones: dark text on top keeps the contrast
const BRIGHT = new Set<Settings["primary"]>(["amber", "yellow", "lime"]);

export function applyTheme({ ui, mode, primary }: Settings): void {
  const { dataset, classList, style } = document.documentElement;
  const bright = BRIGHT.has(primary);
  dataset.ui = ui;
  classList.toggle("dark", mode === "dark");
  style.setProperty("--primary-light", `var(--color-${primary}-${bright ? 400 : 600})`);
  style.setProperty("--primary-fg-light", bright ? `var(--color-${primary}-950)` : "var(--color-white)");
  style.setProperty("--primary-dark", `var(--color-${primary}-500)`);
  style.setProperty("--primary-fg-dark", `var(--color-${primary}-950)`);
}

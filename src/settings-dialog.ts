import { MAX_SIZE, MIN_SIZE } from "./lib/maze";
import {
  MAX_SEED_LENGTH,
  PRIMARY_COLORS,
  sanitizeSettings,
  saveSettings,
  SENSITIVITY,
  type Settings,
} from "./lib/settings";

const COLOR_NAMES: Record<Settings["primary"], string> = {
  red: "Rojo",
  orange: "Naranja",
  amber: "Ámbar",
  yellow: "Amarillo",
  lime: "Lima",
  green: "Verde",
  emerald: "Esmeralda",
  teal: "Turquesa",
  cyan: "Cian",
  sky: "Celeste",
  blue: "Azul",
  indigo: "Índigo",
  violet: "Violeta",
  purple: "Morado",
  fuchsia: "Fucsia",
  pink: "Rosa",
  rose: "Rosa intenso",
  neutral: "Neutro",
};

/** Fills the dialog, then saves and reports every change */
export function setupSettings(initial: Settings, onChange: (settings: Settings) => void): void {
  const dialog = document.querySelector<HTMLDialogElement>("#settings")!;
  const form = dialog.querySelector("form")!;
  const field = <T extends HTMLElement>(name: string) => form.querySelector<T>(`[name="${name}"]`)!;

  Object.assign(field<HTMLInputElement>("size"), { min: MIN_SIZE, max: MAX_SIZE });
  Object.assign(field<HTMLInputElement>("sensitivity"), { min: SENSITIVITY.min, max: SENSITIVITY.max });
  field<HTMLInputElement>("seed").maxLength = MAX_SEED_LENGTH;
  form.querySelector("#colors")!.append(
    ...PRIMARY_COLORS.map((color) => {
      const radio = Object.assign(document.createElement("input"), { type: "radio", name: "primary", value: color });
      radio.className = "swatch";
      radio.title = COLOR_NAMES[color];
      radio.setAttribute("aria-label", COLOR_NAMES[color]);
      radio.style.backgroundColor = `var(--color-${color}-500)`;
      return radio;
    }),
  );

  function showLabels({ size, sensitivity, ui }: Settings) {
    form.querySelector("#size-value")!.textContent = `${size} × ${size}`;
    form.querySelector("#sensitivity-value")!.textContent = sensitivity.toLocaleString("es-ES");
    form.querySelector<HTMLElement>("#token-options")!.hidden = ui !== "tokens";
  }

  for (const [name, value] of Object.entries(initial)) {
    (form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | RadioNodeList).value = String(value);
  }
  showLabels(initial);

  form.addEventListener("input", () => {
    const settings = sanitizeSettings(Object.fromEntries(new FormData(form)));
    showLabels(settings);
    saveSettings(settings);
    onChange(settings);
  });
  document.addEventListener("click", ({ target }) => {
    if (target instanceof Element && target.closest('[data-action="settings"]')) dialog.showModal();
  });
}

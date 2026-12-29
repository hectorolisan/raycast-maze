import { MAX_SIZE, MIN_SIZE } from "./lib/maze";
import {
  FOV,
  MAX_SEED_LENGTH,
  sanitizeSettings,
  saveSettings,
  SENSITIVITY,
  type Settings,
  VOLUME,
} from "./lib/settings";

/** Fills the dialog, then saves and reports every change */
export function setupSettings(initial: Settings, onChange: (settings: Settings) => void): void {
  const dialog = document.querySelector<HTMLDialogElement>("#settings")!;
  const form = dialog.querySelector("form")!;
  const field = <T extends HTMLElement>(name: string) => form.querySelector<T>(`[name="${name}"]`)!;

  Object.assign(field<HTMLInputElement>("size"), { min: MIN_SIZE, max: MAX_SIZE });
  Object.assign(field<HTMLInputElement>("sensitivity"), { min: SENSITIVITY.min, max: SENSITIVITY.max });
  Object.assign(field<HTMLInputElement>("volume"), { min: VOLUME.min, max: VOLUME.max });
  Object.assign(field<HTMLInputElement>("fov"), { min: FOV.min, max: FOV.max });
  field<HTMLInputElement>("seed").maxLength = MAX_SEED_LENGTH;

  function showLabels({ size, sensitivity, fov, volume }: Settings) {
    form.querySelector("#size-value")!.textContent = `${size} × ${size}`;
    form.querySelector("#sensitivity-value")!.textContent = sensitivity.toLocaleString("es-ES");
    form.querySelector("#volume-value")!.textContent = `${volume} %`;
    form.querySelector("#fov-value")!.textContent = `${fov}°`;
    for (const { style, min, max, valueAsNumber } of form.querySelectorAll<HTMLInputElement>(".slider")) {
      style.setProperty("--fill", `${((valueAsNumber - Number(min)) / (Number(max) - Number(min))) * 100}%`);
    }
  }

  for (const [name, value] of Object.entries(initial)) {
    (form.elements.namedItem(name) as HTMLInputElement | RadioNodeList).value = String(value);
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

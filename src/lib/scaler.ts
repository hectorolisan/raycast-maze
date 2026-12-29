/** below 50 fps */
const SLOW_FRAME = 20;
const WINDOW = 45;
const STEP = 0.8;
const MIN_SCALE = 0.5;
/** a tab switch, not a slow GPU */
const GAP = 250;

export interface Scaler {
  scale: number;
  /** takes one frame time in ms; true when scale has changed */
  sample: (milliseconds: number) => boolean;
}

/** Lowers the render resolution on slow GPUs. Undoes the step and stops when it does not help (e.g. a 30 Hz screen). */
export function createScaler(): Scaler {
  let frames = 0;
  let total = 0;
  let slowAverage = Infinity;
  let done = false;

  const scaler: Scaler = {
    scale: 1,
    sample(milliseconds) {
      if (done || milliseconds > GAP) return false;
      total += milliseconds;
      if (++frames < WINDOW) return false;
      const average = total / frames;
      frames = total = 0;
      if (average <= SLOW_FRAME) return false;
      if (average > slowAverage * 0.95) {
        done = true;
        scaler.scale = Math.min(1, scaler.scale / STEP);
        return true;
      }
      if (scaler.scale * STEP < MIN_SCALE) {
        done = true;
        return false;
      }
      slowAverage = average;
      scaler.scale *= STEP;
      return true;
    },
  };
  return scaler;
}

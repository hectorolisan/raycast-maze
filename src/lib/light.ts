export const TIMES_OF_DAY = ["day", "evening", "night"] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

type Vector = readonly [number, number, number];

/** Every key is a uniform of the fragment shader. Colors are linear light, so they may go above 1. */
export interface Light {
  /** unit vector towards the sun or the moon; x and y must stay positive (the shadow walk relies on it) */
  uSun: Vector;
  uSunlight: Vector;
  uSkylight: Vector;
  /** horizon, and the color far hedges fade into */
  uHaze: Vector;
  uZenith: Vector;
  uCloud: Vector;
  /** halo around the sun or the moon */
  uGlow: Vector;
  /** 1: stars, and a moon instead of a sun */
  uNight: number;
}

export const LIGHTS: Record<TimeOfDay, Light> = {
  day: {
    uSun: [0.541, 0.361, 0.76],
    uSunlight: [3.1, 2.75, 1.9],
    uSkylight: [0.2, 0.27, 0.24],
    uHaze: [0.58, 0.72, 0.8],
    uZenith: [0.1, 0.28, 0.6],
    uCloud: [0.95, 0.95, 0.95],
    uGlow: [1, 0.85, 0.6],
    uNight: 0,
  },
  evening: {
    uSun: [0.756, 0.504, 0.417],
    uSunlight: [3.7, 1.75, 0.8],
    uSkylight: [0.27, 0.21, 0.25],
    uHaze: [1.15, 0.6, 0.27],
    uZenith: [0.17, 0.22, 0.4],
    uCloud: [1.15, 0.52, 0.36],
    uGlow: [1.9, 0.8, 0.22],
    uNight: 0,
  },
  night: {
    uSun: [0.541, 0.361, 0.76],
    uSunlight: [0.38, 0.52, 0.85],
    uSkylight: [0.045, 0.065, 0.11],
    uHaze: [0.035, 0.055, 0.11],
    uZenith: [0.006, 0.012, 0.035],
    uCloud: [0.075, 0.09, 0.14],
    uGlow: [0.25, 0.32, 0.5],
    uNight: 1,
  },
};

export function resolveTime(time: TimeOfDay | "random"): TimeOfDay {
  return time === "random" ? TIMES_OF_DAY[Math.floor(Math.random() * TIMES_OF_DAY.length)] : time;
}

import { createRandom } from "./random";

export const SAMPLE_RATE = 44_100;

const random = createRandom("sounds");
const noise = () => random() * 2 - 1;
const between = (min: number, max: number) => min + random() * (max - min);
const wave = (phase: number) => Math.sin(2 * Math.PI * phase);

/** Samples a function of time, scaled so its loudest point is `peak`. Short fades avoid clicks at the edges. */
function render(seconds: number, peak: number, signal: (time: number) => number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  const fadeIn = 0.001 * SAMPLE_RATE;
  const fadeOut = 0.012 * SAMPLE_RATE;
  let loudest = 0;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = signal(i / SAMPLE_RATE) * Math.min(1, i / fadeIn, (samples.length - 1 - i) / fadeOut);
    loudest = Math.max(loudest, Math.abs(samples[i]));
  }
  return samples.map((sample) => (sample / loudest) * peak);
}

/** Keeps the noise around one frequency (state variable filter) */
function filteredNoise(frequency: number, damping: number): () => number {
  const f = 2 * Math.sin((Math.PI * frequency) / SAMPLE_RATE);
  let low = 0;
  let band = 0;
  return () => {
    low += f * band;
    band += f * (noise() - low - damping * band);
    return band;
  };
}

/** Many tiny hits, like gravel under a shoe. Call it once per sample. */
function grains(count: number, spread: number, decay: number): () => number {
  const hits = Array.from({ length: count }, () => Math.floor(random() * spread * SAMPLE_RATE)).toSorted(
    (a, b) => a - b,
  );
  const fall = Math.exp(-1 / (decay * SAMPLE_RATE));
  let sample = 0;
  let next = 0;
  let level = 0;
  return () => {
    level *= fall;
    for (; hits[next] === sample; next++) level += between(0.3, 1);
    sample++;
    return level;
  };
}

/** the weight of the foot: pitch falls from 115 to 55 Hz */
const thump = (time: number) => wave(55 * time + 1.2 * (1 - Math.exp(-time / 0.02))) * Math.exp(-time / 0.035);

function footstep() {
  const crunch = filteredNoise(between(1700, 3000), 0.9);
  const hits = grains(9, 0.085, 0.009);
  return render(0.2, 0.7, (time) => crunch() * hits() + thump(time) * 0.45);
}

function chirp() {
  const notes = Array.from({ length: Math.floor(between(2, 6)) }, (_, index) => ({
    at: index * between(0.1, 0.14),
    length: between(0.05, 0.09),
    from: between(3000, 4400),
    slide: between(-900, 1300),
  }));
  return render(0.85, 0.3, (time) =>
    notes.reduce((sum, { at, length, from, slide }) => {
      const t = time - at;
      if (t < 0 || t > length) return sum;
      return sum + wave(from * t + (slide * t * t) / (2 * length)) * Math.sin((Math.PI * t) / length) ** 2;
    }, 0),
  );
}

/** One insect: the same short trill again and again */
function cricket() {
  const frequency = between(4100, 5000);
  const pulse = between(0.032, 0.042);
  const pulses = Math.floor(between(3, 6));
  const rest = between(0.3, 0.45);
  return render(2, 0.3, (time) => {
    const beat = time % rest;
    return beat < pulse * pulses ? wave(frequency * time) * Math.sin((Math.PI * beat) / pulse) ** 2 : 0;
  });
}

/** Notes one after another, with soft bell overtones */
function chime(frequencies: number[], gap: number, decay: number, peak: number) {
  return render(gap * frequencies.length + decay * 4, peak, (time) =>
    frequencies.reduce((sum, frequency, index) => {
      const t = time - index * gap;
      if (t < 0) return sum;
      const tone = wave(frequency * t) + 0.35 * wave(2.01 * frequency * t) * Math.exp(-t / 0.12);
      return sum + tone * Math.exp(-t / decay) * Math.min(1, t / 0.004);
    }, 0),
  );
}

const variants = <T>(count: number, make: () => T) => Array.from({ length: count }, make);

/** Every sound of the game, made from scratch. Several takes of the same sound keep it from feeling repeated. */
export const RECIPES = {
  click: () => [
    render(0.09, 0.4, (time) => wave(340 * time + 4.5 * (1 - Math.exp(-time / 0.012))) * Math.exp(-time / 0.02)),
  ],
  tick: () => [render(0.03, 0.18, (time) => wave(1700 * time) * Math.exp(-time / 0.005))],
  start: () => [chime([392, 587.33], 0.09, 0.22, 0.4)],
  step: () => variants(6, footstep),
  wind: () => [render(3, 0.8, noise)],
  pause: () => [chime([523.25, 349.23], 0.08, 0.14, 0.32)],
  resume: () => [chime([349.23, 523.25], 0.08, 0.14, 0.32)],
  chirp: () => variants(5, chirp),
  cricket: () => variants(4, cricket),
  win: () => [chime([523.25, 659.25, 783.99, 1046.5], 0.13, 0.42, 0.55)],
};

export type SoundName = keyof typeof RECIPES;

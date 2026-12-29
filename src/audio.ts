import { RECIPES, SAMPLE_RATE, type SoundName } from "./lib/synth";

/** squares from which the goal can be heard */
const GOAL_RANGE = 10;
/** seconds between updates of the moving sounds */
const UPDATE = 0.1;
/** seconds between ticks while dragging a slider */
const TICK_GAP = 0.045;

export interface GameAudio {
  /** interface sounds, also heard with the game paused */
  playInterface: (name: "tick" | "click" | "start" | "pause" | "resume" | "win") => void;
  /** pan: -1 left, 1 right */
  playStep: (pan: number) => void;
  /** 0 to 100 */
  setVolume: (volume: number) => void;
  /** birds, or crickets at night */
  setNight: (night: boolean) => void;
  /** wind, birds, steps and the goal only sound while playing */
  setWorldActive: (active: boolean) => void;
  /** goal distance in squares, and its direction in radians from where the player looks */
  followGoal: (distance: number, direction: number) => void;
}

const ready = new Map<SoundName, AudioBuffer[]>();

/** Makes a sound the first time it is needed */
function takesOf(name: SoundName): AudioBuffer[] {
  let takes = ready.get(name);
  if (!takes) {
    takes = RECIPES[name]().map((samples) => {
      const buffer = new AudioBuffer({ length: samples.length, sampleRate: SAMPLE_RATE });
      buffer.copyToChannel(samples, 0);
      return buffer;
    });
    ready.set(name, takes);
  }
  return takes;
}

/** Makes every sound in advance, one per task: the menu keeps moving and the first click answers at once */
function warmUp([name, ...rest] = Object.keys(RECIPES) as SoundName[]): void {
  if (!name) return;
  setTimeout(() => {
    takesOf(name);
    warmUp(rest);
  }, 50);
}

function createMixer(volume: number) {
  const context = new AudioContext({ latencyHint: "interactive" });
  const master = new GainNode(context, { gain: volume });
  const world = new GainNode(context, { gain: 0 });
  world.connect(master).connect(context.destination);

  const wind = new AudioBufferSourceNode(context, { buffer: takesOf("wind")[0], loop: true });
  const windGain = new GainNode(context, { gain: 0.09 });
  const gusts = new OscillatorNode(context, { frequency: 0.11 });
  wind
    .connect(new BiquadFilterNode(context, { type: "lowpass", frequency: 420 }))
    .connect(windGain)
    .connect(world);
  gusts.connect(new GainNode(context, { gain: 0.045 })).connect(windGain.gain);
  wind.start();
  gusts.start();

  const goalGain = new GainNode(context, { gain: 0 });
  const goalPan = new StereoPannerNode(context);
  goalGain.connect(goalPan).connect(world);
  for (const [frequency, gain] of [
    [220, 0.5],
    [330.6, 0.3],
    [440.9, 0.2],
  ]) {
    const tone = new OscillatorNode(context, { frequency });
    tone.connect(new GainNode(context, { gain })).connect(goalGain);
    tone.start();
  }

  return { context, master, world, goalGain, goalPan };
}

/** Starts on the first sound: browsers only allow audio after a click or a key */
export function createAudio(): GameAudio {
  let mixer: ReturnType<typeof createMixer> | undefined;
  let failed = false;
  let volume = 0;
  let lastTick = 0;
  let lastUpdate = 0;
  let nextAnimal = 0;
  let night = false;
  warmUp();

  function open() {
    if (failed) return;
    try {
      mixer ??= createMixer(volume);
      if (mixer.context.state === "suspended") mixer.context.resume().catch(() => {});
    } catch {
      // no audio device: play in silence
      failed = true;
    }
    return mixer;
  }

  function play(name: SoundName, destination: AudioNode, { pan = 0, rate = 1, gain = 1 } = {}) {
    const { context } = mixer!;
    const takes = takesOf(name);
    const buffer = takes[Math.floor(Math.random() * takes.length)];
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
    source
      .connect(new GainNode(context, { gain }))
      .connect(new StereoPannerNode(context, { pan }))
      .connect(destination);
    source.start();
  }

  return {
    playInterface(name) {
      const opened = open();
      if (!opened) return;
      const { currentTime } = opened.context;
      if (name === "tick") {
        if (currentTime - lastTick < TICK_GAP && lastTick) return;
        lastTick = currentTime;
      }
      play(name, opened.master);
    },
    playStep(pan) {
      if (!mixer) return;
      play("step", mixer.world, { pan, rate: 0.9 + Math.random() * 0.2, gain: 0.45 + Math.random() * 0.15 });
    },
    setVolume(next) {
      // squared: the ear hears loudness on a curve
      volume = (next / 100) ** 2;
      mixer?.master.gain.setTargetAtTime(volume, mixer.context.currentTime, 0.02);
    },
    setNight(next) {
      night = next;
    },
    setWorldActive(active) {
      if (!mixer) return;
      const { context, world } = mixer;
      world.gain.setTargetAtTime(active ? 1 : 0, context.currentTime, active ? 0.4 : 0.06);
      nextAnimal = context.currentTime + (night ? 0.5 : 2);
    },
    followGoal(distance, direction) {
      if (!mixer) return;
      const { context, world, goalGain, goalPan } = mixer;
      const { currentTime } = context;
      if (currentTime - lastUpdate < UPDATE) return;
      lastUpdate = currentTime;
      const closeness = Math.max(0, 1 - distance / GOAL_RANGE);
      goalGain.gain.setTargetAtTime(closeness ** 2 * 0.16, currentTime, 0.15);
      goalPan.pan.setTargetAtTime(Math.sin(direction) * 0.8, currentTime, 0.1);
      if (currentTime < nextAnimal) return;
      nextAnimal = currentTime + (night ? 0.8 + Math.random() * 2.2 : 3 + Math.random() * 9);
      play(night ? "cricket" : "chirp", world, {
        pan: Math.random() * 1.8 - 0.9,
        rate: 0.85 + Math.random() * 0.3,
        gain: 0.2 + Math.random() * 0.6,
      });
    },
  };
}

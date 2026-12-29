import { createRandom } from "../lib/random";

const SIZE = 512;
/** one leaf: about 5 x 26 px, pointing up */
const LEAF = "M-2.4 0Q-3 -12 0 -26Q3 -12 2.4 0Z";
const PEBBLE = "M-4 0Q-4 -3 0 -3Q5 -3 4 1Q3 4 0 3Q-4 3 -4 0Z";

interface Marks {
  path: string;
  count: number;
  /** degrees the marks can lean */
  spread: number;
  background: string;
  /** fill style; progress goes from 0 (bottom) to 1 (top) */
  fill: (progress: number, random: () => number) => string;
}

/** Tile of random marks whose edges match. Channels are data for the shader, not color. */
function scatter({ path, count, spread, background, fill }: Marks): OffscreenCanvas {
  const canvas = new OffscreenCanvas(SIZE, SIZE);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Canvas 2D is not available");
  const random = createRandom(path);
  const mark = new Path2D(path);
  const reach = 40;
  context.fillStyle = background;
  context.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < count; i++) {
    const x = random() * SIZE;
    const y = random() * SIZE;
    const angle = ((random() - 0.5) * spread * Math.PI) / 180;
    const scale = 0.6 + random() * 0.8;
    const cos = Math.cos(angle) * scale;
    const sin = Math.sin(angle) * scale;
    context.fillStyle = fill(i / count, random);
    // repeat near the edges, so the tile wraps
    for (let left = x - SIZE; left < SIZE + reach; left += SIZE) {
      for (let top = y - SIZE; top < SIZE + reach; top += SIZE) {
        if (left < -reach || top < -reach) continue;
        context.setTransform(cos, sin, -sin, cos, left, top);
        // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- canvas fill, not Array.fill
        context.fill(mark);
      }
    }
  }
  return canvas;
}

/** r: brightness, g: hue shift. Later leaves sit on top and catch more light. */
export const leafTexture = () =>
  scatter({
    path: LEAF,
    count: 5200,
    spread: 130,
    background: "rgb(8 90 0)",
    fill: (progress, random) => `rgb(${20 + progress * 130 + random() * 100} ${random() * 255} 0)`,
  });

/** r: brightness, g: hue shift */
export const gravelTexture = () =>
  scatter({
    path: PEBBLE,
    count: 6000,
    spread: 360,
    background: "rgb(70 128 0)",
    fill: (_, random) => `rgb(${60 + random() * 150} ${random() * 255} 0)`,
  });

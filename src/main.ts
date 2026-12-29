import "./style.css";
import { createControls } from "./input";
import { DEFAULT_SIZE, generateMaze } from "./lib/maze";
import { createPlayer, movePlayer } from "./lib/player";
import { randomSeed } from "./lib/random";
import { createRenderer } from "./render/renderer";

/** a background tab must not teleport the player */
const MAX_FRAME = 0.1;

const canvas = document.querySelector("canvas")!;
const menu = document.querySelector<HTMLElement>("#menu")!;
const renderer = createRenderer(canvas);
const maze = generateMaze(DEFAULT_SIZE, randomSeed());
const player = createPlayer(maze);
const controls = createControls(canvas, (locked) => (menu.hidden = locked));

document.querySelector("#play")!.addEventListener("click", () => {
  // the browser refuses for a moment after Esc; the menu stays open to try again
  controls.lock().catch(() => {});
});

if (renderer) {
  renderer.setMaze(maze);
  new ResizeObserver(() => {
    renderer.resize(
      Math.round(canvas.clientWidth * devicePixelRatio),
      Math.round(canvas.clientHeight * devicePixelRatio),
    );
  }).observe(canvas);

  let last = 0;
  const frame = (now: number) => {
    const seconds = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    player.angle += controls.takeTurn();
    movePlayer(player, maze, controls.move(), seconds);
    renderer.render({ ...player, pitch: controls.pitch }, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

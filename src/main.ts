import "./style.css";
import { createControls } from "./input";
import { generateMaze, type Maze } from "./lib/maze";
import { createPlayer, hasReachedGoal, movePlayer, type Player } from "./lib/player";
import { randomSeed } from "./lib/random";
import { createScaler } from "./lib/scaler";
import { loadSettings, type Settings } from "./lib/settings";
import { formatTime } from "./lib/time";
import { createRenderer, type Renderer, type View } from "./render/renderer";
import { setupSettings } from "./settings-dialog";

type Screen = "menu" | "playing" | "paused" | "won" | "unsupported";

/** a slow frame must not teleport the player */
const MAX_FRAME = 0.1;

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = find<HTMLCanvasElement>("canvas");
const timer = find("#timer");
const lockError = find("#lock-error");

let settings = loadSettings();

function showScreen(next: Screen) {
  for (const element of document.querySelectorAll<HTMLElement | SVGElement>("[data-screen]")) {
    // SVG elements have no hidden property
    element.toggleAttribute("hidden", !element.dataset.screen!.split(" ").includes(next));
  }
  lockError.hidden = true;
  find(`section[data-screen="${next}"] .btn-primary`)?.focus();
}

function run(renderer: Renderer) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let screen: Screen = "menu";
  let maze: Maze;
  let player: Player;
  let elapsed = 0;
  let last = performance.now();
  let shownTime = "";
  let scaler = createScaler();

  function goTo(next: Screen) {
    screen = next;
    showScreen(next);
  }

  function newMaze() {
    const seed = settings.seed || randomSeed();
    maze = generateMaze(settings.size, seed);
    player = createPlayer(maze);
    elapsed = 0;
    controls.pitch = 0;
    renderer.setMaze(maze);
    const size = (maze.width - 1) / 2;
    for (const element of document.querySelectorAll("[data-maze]")) {
      element.textContent = `${size} × ${size} · Seed ${seed}`;
    }
  }

  const controls = createControls(canvas, (locked) => {
    if (locked) goTo("playing");
    else if (screen === "playing") goTo("paused");
  });
  applySettings(settings);

  function applySettings({ sensitivity, crosshair }: Settings) {
    controls.sensitivity = sensitivity;
    find("#crosshair use").setAttribute("href", `#crosshair-${crosshair}`);
  }

  function capture() {
    // the browser refuses for about a second after Esc
    controls.lock().catch(() => (lockError.hidden = false));
  }

  function menuView(now: number): Omit<View, "fov"> {
    const { x, y } = maze.goal;
    return { x: x - 1.1, y: y - 1.1, angle: Math.PI / 4 + (calm.matches ? 0 : now * 0.00006), pitch: 0 };
  }

  function step(milliseconds: number) {
    elapsed += milliseconds;
    player.angle += controls.takeTurn();
    movePlayer(player, maze, controls.move(), Math.min(MAX_FRAME, milliseconds / 1000));
    const time = formatTime(elapsed);
    if (time !== shownTime) timer.textContent = shownTime = time;
    if (!hasReachedGoal(player, maze)) return;
    find("#final-time").textContent = time;
    goTo("won");
    document.exitPointerLock();
  }

  function draw(now: number) {
    const view = screen === "menu" ? menuView(now) : { ...player, pitch: controls.pitch };
    renderer.render({ ...view, fov: settings.fov }, now / 1000);
  }

  function fitCanvas() {
    const ratio = devicePixelRatio * scaler.scale;
    renderer.resize(Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio));
  }

  function frame(now: number) {
    const milliseconds = Math.max(0, now - last);
    last = now;
    if (screen === "playing") step(milliseconds);
    // paused and won: the last image stays on screen
    if (screen === "playing" || screen === "menu") {
      if (scaler.sample(milliseconds)) fitCanvas();
      draw(now);
    }
    requestAnimationFrame(frame);
  }

  setupSettings(settings, (next) => {
    settings = next;
    applySettings(next);
    // paused: show the new field of view behind the dialog
    draw(performance.now());
  });
  document.addEventListener("click", ({ target }) => {
    const action = target instanceof Element && target.closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action === "play") {
      newMaze();
      capture();
    } else if (action === "resume") capture();
    else if (action === "menu") goTo("menu");
  });
  new ResizeObserver(() => {
    scaler = createScaler();
    fitCanvas();
    // resizing clears the canvas: paint before the browser shows it
    draw(performance.now());
  }).observe(canvas);
  canvas.addEventListener("webglcontextrestored", () => draw(performance.now()));

  newMaze();
  goTo("menu");
  requestAnimationFrame(frame);
}

const renderer = createRenderer(canvas);
if (renderer) run(renderer);
else showScreen("unsupported");

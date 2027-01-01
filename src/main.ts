import "./style.css";
import { createAudio } from "./audio";
import { createControls } from "./input";
import { resolveTime } from "./lib/light";
import { generateMaze, type Maze, squareOf } from "./lib/maze";
import { createPlayer, createStride, hasReachedGoal, movePlayer, type Player } from "./lib/player";
import { randomSeed } from "./lib/random";
import { createScaler } from "./lib/scaler";
import { loadSettings, type Settings } from "./lib/settings";
import { formatTime } from "./lib/time";
import { createMap } from "./render/map";
import { createRenderer, type Renderer, type View } from "./render/renderer";
import { setupSettings } from "./settings-dialog";

type Screen = "menu" | "playing" | "paused" | "won" | "surrendered" | "unsupported";

/** a slow frame must not teleport the player */
const MAX_FRAME = 0.1;
/** milliseconds to draw the way to the goal at the end of a game */
const REVEAL_TIME = 3000;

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
  find(`section[data-screen~="${next}"] .btn-primary`)?.focus();
}

function run(renderer: Renderer) {
  const audio = createAudio();
  const hasStepped = createStride();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let screen: Screen = "menu";
  let maze: Maze;
  let player: Player;
  /** squares walked, in order */
  let trail: number[];
  let elapsed = 0;
  let last = performance.now();
  let shownTime = "";
  let scaler = createScaler();
  let foot = 0.15;
  let drawMap: (progress: number) => void;
  let revealed = 0;
  /** from the last press, so laptops with a touch screen get the right controls */
  let touch = matchMedia("(pointer: coarse)").matches;

  function goTo(next: Screen) {
    screen = next;
    showScreen(next);
    audio.setWorldActive(next === "playing");
  }

  function changeTime(setting: Settings["time"]) {
    const time = resolveTime(setting);
    renderer.setTime(time);
    audio.setNight(time === "night");
  }

  function newMaze() {
    const seed = settings.seed || randomSeed();
    maze = generateMaze(settings.size, seed);
    player = createPlayer(maze);
    trail = [squareOf(maze, player)];
    elapsed = 0;
    controls.pitch = 0;
    renderer.setMaze(maze);
    changeTime(settings.time);
    const size = (maze.width - 1) / 2;
    for (const element of document.querySelectorAll("[data-maze]")) {
      element.textContent = `${size} × ${size} · Seed ${seed}`;
    }
  }

  const controls = createControls(canvas, (active) => {
    if (active) {
      find("#touch").hidden = !touch;
      audio.playInterface(elapsed ? "resume" : "start");
      goTo("playing");
    } else if (screen === "playing") {
      audio.playInterface("pause");
      goTo("paused");
    }
  });
  applySettings(settings);

  function applySettings({ sensitivity, crosshair, volume }: Settings) {
    audio.setVolume(volume);
    controls.sensitivity = sensitivity;
    find("#crosshair use").setAttribute("href", `#crosshair-${crosshair}`);
  }

  function capture() {
    // the browser refuses for about a second after Esc
    controls.start(touch).catch(() => (lockError.hidden = false));
  }

  function menuView(now: number): Omit<View, "fov"> {
    const { x, y } = maze.goal;
    const angle = Math.PI / 4 + (calm.matches ? 0 : now * 0.00006);
    return { x: x - 2 * Math.cos(angle), y: y - 2 * Math.sin(angle), angle, pitch: 0 };
  }

  function step(milliseconds: number) {
    elapsed += milliseconds;
    player.angle += controls.takeTurn();
    const distance = movePlayer(player, maze, controls.move(), Math.min(MAX_FRAME, milliseconds / 1000));
    const square = squareOf(maze, player);
    if (square !== trail.at(-1)) trail.push(square);
    if (hasStepped(distance)) {
      foot = -foot;
      audio.playStep(foot);
    }
    const toGoalX = maze.goal.x - player.x;
    const toGoalY = maze.goal.y - player.y;
    audio.followGoal(Math.hypot(toGoalX, toGoalY), Math.atan2(toGoalY, toGoalX) - player.angle);
    const time = formatTime(elapsed);
    if (time !== shownTime) timer.textContent = shownTime = time;
    if (!hasReachedGoal(player, maze)) return;
    find("#final-time").textContent = time;
    audio.playInterface("win");
    trail.push(squareOf(maze, maze.goal));
    showMap("won", { trail });
    controls.stop();
  }

  function showMap(next: Screen, marks: Parameters<typeof createMap>[2]) {
    goTo(next);
    drawMap = createMap(find<HTMLCanvasElement>("#map"), maze, marks);
    revealed = calm.matches ? 1 : 0;
    drawMap(revealed);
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
    if ((screen === "won" || screen === "surrendered") && revealed < 1) {
      revealed = Math.min(1, revealed + milliseconds / REVEAL_TIME);
      drawMap(revealed);
    }
    // other screens: the last image stays behind
    if (screen === "playing" || screen === "menu") {
      if (scaler.sample(milliseconds)) fitCanvas();
      draw(now);
    }
    requestAnimationFrame(frame);
  }

  setupSettings(settings, (next) => {
    if (next.time !== settings.time) changeTime(next.time);
    settings = next;
    applySettings(next);
    audio.playInterface("tick");
    // paused: show the new field of view and light behind the dialog
    draw(performance.now());
  });
  document.addEventListener("pointerdown", ({ pointerType }) => (touch = pointerType !== "mouse"), { capture: true });
  // no click arrives while another finger is down
  find("[data-action=pause]").addEventListener("pointerdown", controls.stop);
  // with the mouse, the browser pauses by releasing it
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && screen === "playing") controls.stop();
  });
  document.addEventListener("click", ({ target }) => {
    if (!(target instanceof Element)) return;
    if (target.closest("button, a")) audio.playInterface("click");
    const action = target.closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action === "play") {
      newMaze();
      capture();
    } else if (action === "resume") capture();
    else if (action === "pause") controls.stop();
    else if (action === "surrender") showMap("surrendered", { player });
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

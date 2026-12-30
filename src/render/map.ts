import { findPath, type Maze, pointsAlong } from "../lib/maze";

interface Marks {
  /** where the player gave up */
  player?: { x: number; y: number };
  /** squares the player walked */
  trail?: number[];
}

/** Seen from above. The returned function draws the paths up to progress (0 to 1). The canvas must be visible. */
export function createMap(canvas: HTMLCanvasElement, maze: Maze, { player, trail }: Marks): (progress: number) => void {
  const { width, grid, start, goal } = maze;
  const style = getComputedStyle(canvas);
  const color = (token: string) => style.getPropertyValue(token);
  // whole pixels per square: no seams between walls
  const scale = Math.max(1, Math.ceil((canvas.clientWidth * devicePixelRatio) / width));
  // room for the dots next to the outer wall
  const margin = Math.ceil(8 * devicePixelRatio);
  canvas.width = canvas.height = width * scale + 2 * margin;
  const cssPixel = canvas.width / canvas.clientWidth;
  const context = canvas.getContext("2d")!;
  const path = findPath(maze);

  // drawn once: the largest maze has 20,000 walls
  const walls = document.createElement("canvas");
  walls.width = walls.height = width * scale;
  const wallsContext = walls.getContext("2d")!;
  wallsContext.fillStyle = color("--background");
  wallsContext.fillRect(0, 0, walls.width, walls.height);
  wallsContext.fillStyle = color("--track");
  grid.forEach((square, index) => {
    if (square) wallsContext.fillRect((index % width) * scale, Math.floor(index / width) * scale, scale, scale);
  });

  function drawDot({ x, y }: { x: number; y: number }, token: string, radius = 5) {
    context.beginPath();
    context.arc(x * scale, y * scale, radius * cssPixel, 0, 2 * Math.PI);
    context.fillStyle = color(token);
    context.fill();
    context.lineWidth = 2 * cssPixel;
    context.strokeStyle = color("--background");
    context.stroke();
  }

  const thickness = Math.max(scale * 0.25, 2 * cssPixel);
  // side by side, so both can be seen where they match
  const apart = trail ? thickness * 0.8 : 0;

  function drawPath(squares: number[], progress: number, token: string, shift: number) {
    context.beginPath();
    for (const { x, y } of pointsAlong(squares, width, progress)) context.lineTo(x * scale + shift, y * scale + shift);
    context.lineWidth = thickness;
    context.lineJoin = context.lineCap = "round";
    context.strokeStyle = color(token);
    context.stroke();
  }

  context.translate(margin, margin);
  return (progress) => {
    context.clearRect(-margin, -margin, canvas.width, canvas.height);
    context.drawImage(walls, 0, 0);

    if (trail) drawPath(trail, progress, "--danger", apart);
    drawPath(path, progress, "--goal", -apart);

    drawDot(start, "--ring");
    drawDot(goal, "--goal");
    if (player) drawDot(player, "--danger", 7);
  };
}

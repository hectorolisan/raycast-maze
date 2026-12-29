import { findPath, type Maze } from "../lib/maze";
import type { Player } from "../lib/player";

/** Seen from above. The returned function draws the way to the goal up to progress (0 to 1). The canvas must be visible. */
export function createMap(canvas: HTMLCanvasElement, maze: Maze, player: Player): (progress: number) => void {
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
  const path = findPath(maze).map((square) => ({ x: (square % width) + 0.5, y: Math.floor(square / width) + 0.5 }));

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

  context.translate(margin, margin);
  return (progress) => {
    context.clearRect(-margin, -margin, canvas.width, canvas.height);
    context.drawImage(walls, 0, 0);

    const reached = progress * (path.length - 1);
    const last = Math.floor(reached);
    const next = path[Math.min(last + 1, path.length - 1)];
    context.beginPath();
    for (const { x, y } of path.slice(0, last + 1)) context.lineTo(x * scale, y * scale);
    const rest = reached - last;
    context.lineTo(
      (path[last].x + (next.x - path[last].x) * rest) * scale,
      (path[last].y + (next.y - path[last].y) * rest) * scale,
    );
    context.lineWidth = Math.max(scale * 0.35, 2 * cssPixel);
    context.lineJoin = context.lineCap = "round";
    context.strokeStyle = color("--goal");
    context.stroke();

    drawDot(start, "--ring");
    drawDot(goal, "--goal");
    drawDot(player, "--foreground", 7);
  };
}

import type { Maze } from "./maze";

/** keeps the camera off the hedges */
const RADIUS = 0.22;
/** squares per second */
const SPEED = 3.4;
/** higher: snappier start and stop */
const RESPONSE = 14;
const GOAL_RADIUS = 0.6;
/** longest move checked at once; must stay below one wall */
const MAX_STEP = 0.2;
/** squares between two footsteps */
const STRIDE = 1.15;

export interface Player {
  x: number;
  y: number;
  angle: number;
  velocityX: number;
  velocityY: number;
}

export interface Input {
  /** -1 back, 1 forward; anything between on the touch stick */
  forward: number;
  /** -1 left, 1 right */
  strafe: number;
}

export function createPlayer({ start }: Maze): Player {
  return { ...start, velocityX: 0, velocityY: 0 };
}

function isFree({ grid, width }: Maze, x: number, y: number): boolean {
  const left = Math.floor(x - RADIUS);
  const right = Math.floor(x + RADIUS);
  const top = Math.floor(y - RADIUS) * width;
  const bottom = Math.floor(y + RADIUS) * width;
  return !(grid[top + left] || grid[top + right] || grid[bottom + left] || grid[bottom + right]);
}

/** pixels from the center of the touch stick to full speed */
export const STICK_RADIUS = 48;

/** Finger offset from the center of the stick, in pixels, to an input no longer than 1 */
export function readStick(x: number, y: number): Input {
  const length = Math.max(STICK_RADIUS, Math.hypot(x, y));
  return { forward: -y / length, strafe: x / length };
}

/** Axes move apart, so the player slides along walls. Returns the squares walked. */
export function movePlayer(player: Player, maze: Maze, input: Input, seconds: number): number {
  // a half-pushed stick walks slower; two keys are not faster than one
  const length = Math.max(1, Math.hypot(input.forward, input.strafe));
  const forward = (input.forward / length) * SPEED;
  const strafe = (input.strafe / length) * SPEED;
  const cos = Math.cos(player.angle);
  const sin = Math.sin(player.angle);
  // frame-rate independent smoothing
  const blend = 1 - Math.exp(-RESPONSE * seconds);
  player.velocityX += (cos * forward - sin * strafe - player.velocityX) * blend;
  player.velocityY += (sin * forward + cos * strafe - player.velocityY) * blend;

  const steps = Math.max(1, Math.ceil((SPEED * seconds) / MAX_STEP));
  const stepX = (player.velocityX * seconds) / steps;
  const stepY = (player.velocityY * seconds) / steps;
  const { x, y } = player;
  for (let i = 0; i < steps; i++) {
    if (isFree(maze, player.x + stepX, player.y)) player.x += stepX;
    else player.velocityX = 0;
    if (isFree(maze, player.x, player.y + stepY)) player.y += stepY;
    else player.velocityY = 0;
  }
  return Math.hypot(player.x - x, player.y - y);
}

/** Takes the distance walked each frame; true when a foot lands */
export function createStride(): (distance: number) => boolean {
  let walked = STRIDE / 2;
  return (distance) => {
    // standing still: the next step lands soon after moving again
    if (distance < 0.001) walked = STRIDE / 2;
    walked += distance;
    if (walked < STRIDE) return false;
    walked -= STRIDE;
    return true;
  };
}

export function hasReachedGoal({ x, y }: Player, { goal }: Maze): boolean {
  return Math.hypot(goal.x - x, goal.y - y) < GOAL_RADIUS;
}

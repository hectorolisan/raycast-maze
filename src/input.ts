import type { Input } from "./lib/player";

/** radians per mouse count at sensitivity 1 */
const TURN = 0.0022;
const MAX_PITCH = 0.7;

const KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);

export interface Controls {
  /** current W A S D state */
  move: () => Input;
  /** mouse turn since the last call, in radians */
  takeTurn: () => number;
  pitch: number;
  sensitivity: number;
  /** rejects when the browser refuses to capture the mouse */
  lock: () => Promise<void>;
}

export function createControls(canvas: HTMLCanvasElement, onLockChange: (locked: boolean) => void): Controls {
  const pressed = new Set<string>();
  let turn = 0;
  const isLocked = () => document.pointerLockElement === canvas;
  const axis = (positive: string, negative: string) => Number(pressed.has(positive)) - Number(pressed.has(negative));

  const controls: Controls = {
    // physical keys: W A S D stay together on any keyboard layout
    move: () => ({ forward: axis("KeyW", "KeyS"), strafe: axis("KeyD", "KeyA") }),
    takeTurn() {
      const taken = turn;
      turn = 0;
      return taken;
    },
    pitch: 0,
    sensitivity: 1,
    async lock() {
      try {
        // raw mouse: no system acceleration
        await canvas.requestPointerLock({ unadjustedMovement: true });
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "NotSupportedError")) throw error;
        await canvas.requestPointerLock();
      }
    },
  };

  document.addEventListener("keydown", (event) => {
    if (!isLocked() || !KEYS.has(event.code)) return;
    event.preventDefault();
    pressed.add(event.code);
  });
  document.addEventListener("keyup", (event) => pressed.delete(event.code));
  document.addEventListener("mousemove", ({ movementX, movementY }) => {
    if (!isLocked()) return;
    turn += movementX * TURN * controls.sensitivity;
    const pitch = controls.pitch - movementY * TURN * controls.sensitivity;
    controls.pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, pitch));
  });
  document.addEventListener("pointerlockchange", () => {
    // key releases are lost while unfocused
    pressed.clear();
    turn = 0;
    onLockChange(isLocked());
  });
  return controls;
}

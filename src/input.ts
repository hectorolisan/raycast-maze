import { type Input, readStick, STICK_RADIUS } from "./lib/player";

/** radians per mouse count at sensitivity 1 */
const TURN = 0.0022;
/** radians per pixel dragged at sensitivity 1 */
const TOUCH_TURN = 0.006;
const MAX_PITCH = 0.7;

const KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);

export interface Controls {
  /** current W A S D and touch stick state */
  move: () => Input;
  /** turn since the last call, in radians */
  takeTurn: () => number;
  pitch: number;
  sensitivity: number;
  /** rejects when the browser refuses to capture the mouse; touch needs no capture */
  start: (touch: boolean) => Promise<void>;
  stop: () => void;
}

export function createControls(canvas: HTMLCanvasElement, onActiveChange: (active: boolean) => void): Controls {
  const stick = document.querySelector<HTMLElement>("#stick")!;
  const knob = stick.querySelector<HTMLElement>("div")!;
  const pressed = new Set<string>();
  let turn = 0;
  let touching = false;
  let tilt = readStick(0, 0);
  /** fingers on the screen: where the stick was born, and the last point of the one that looks around */
  let moveFinger: PointerEvent | undefined;
  let lookFinger: PointerEvent | undefined;
  const isLocked = () => document.pointerLockElement === canvas;
  const isActive = () => touching || isLocked();
  const axis = (positive: string, negative: string) => Number(pressed.has(positive)) - Number(pressed.has(negative));

  const controls: Controls = {
    // physical keys: W A S D stay together on any keyboard layout
    move: () => ({ forward: axis("KeyW", "KeyS") + tilt.forward, strafe: axis("KeyD", "KeyA") + tilt.strafe }),
    takeTurn() {
      const taken = turn;
      turn = 0;
      return taken;
    },
    pitch: 0,
    sensitivity: 1,
    async start(touch) {
      if (touch) return setTouching(true);
      try {
        // raw mouse: no system acceleration
        await canvas.requestPointerLock({ unadjustedMovement: true });
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "NotSupportedError")) throw error;
        await canvas.requestPointerLock();
      }
    },
    stop() {
      if (touching) setTouching(false);
      else document.exitPointerLock();
    },
  };

  function look(x: number, y: number) {
    turn += x * controls.sensitivity;
    controls.pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, controls.pitch - y * controls.sensitivity));
  }

  function moveStick(x: number, y: number) {
    tilt = readStick(x, y);
    knob.style.transform = `translate(${tilt.strafe * STICK_RADIUS}px, ${-tilt.forward * STICK_RADIUS}px)`;
  }

  function releaseStick() {
    moveFinger = undefined;
    moveStick(0, 0);
    // back to the corner set in the page
    stick.style.left = stick.style.top = "";
  }

  function reset() {
    // key and finger releases are lost while not playing
    pressed.clear();
    turn = 0;
    lookFinger = undefined;
    releaseStick();
    onActiveChange(isActive());
  }

  function setTouching(next: boolean) {
    touching = next;
    reset();
  }

  document.addEventListener("keydown", (event) => {
    if (!isActive() || !KEYS.has(event.code)) return;
    event.preventDefault();
    pressed.add(event.code);
  });
  document.addEventListener("keyup", (event) => pressed.delete(event.code));
  document.addEventListener("mousemove", ({ movementX, movementY }) => {
    if (!isLocked()) return;
    look(movementX * TURN, movementY * TURN);
  });
  document.addEventListener("pointerlockchange", reset);

  canvas.addEventListener("pointerdown", (event) => {
    if (!touching || event.pointerType === "mouse") return;
    if (!moveFinger && event.clientX < innerWidth / 2) {
      moveFinger = event;
      stick.style.left = `${event.clientX}px`;
      stick.style.top = `${event.clientY}px`;
    } else lookFinger ??= event;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId === moveFinger?.pointerId) {
      moveStick(event.clientX - moveFinger.clientX, event.clientY - moveFinger.clientY);
    } else if (event.pointerId === lookFinger?.pointerId) {
      look((event.clientX - lookFinger.clientX) * TOUCH_TURN, (event.clientY - lookFinger.clientY) * TOUCH_TURN);
      lookFinger = event;
    }
  });
  for (const type of ["pointerup", "pointercancel"] as const) {
    canvas.addEventListener(type, ({ pointerId }) => {
      if (pointerId === moveFinger?.pointerId) releaseStick();
      else if (pointerId === lookFinger?.pointerId) lookFinger = undefined;
    });
  }
  // a long press is the thumb on the stick, not a request for a menu
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  return controls;
}

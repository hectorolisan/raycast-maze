import { type Light, LIGHTS, type TimeOfDay } from "../lib/light";
import type { Maze } from "../lib/maze";
import { castRays, halfHeightOf, RAY_STRIDE } from "../lib/raycast";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shaders";
import { gravelTexture, leafTexture } from "./textures";

export interface View {
  x: number;
  y: number;
  angle: number;
  /** slope of the view center; positive looks up */
  pitch: number;
  /** horizontal degrees on a 16:9 screen */
  fov: number;
}

export interface Renderer {
  setMaze: (maze: Maze) => void;
  setTime: (time: TimeOfDay) => void;
  /** size in device pixels */
  resize: (width: number, height: number) => void;
  render: (view: View, seconds: number) => void;
}

const UNIFORMS = ["uResolution", "uEye", "uDirection", "uPitch", "uHalfHeight", "uGoal", "uTime"] as const;

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("WebGL2 context lost");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader));
    throw new Error(`Shader error: ${gl.getProgramInfoLog(program)} ${logs?.join(" ")}`);
  }
  return program;
}

function createTexture(gl: WebGL2RenderingContext, unit: number, filter: number, wrap: number): WebGLTexture {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return texture;
}

/** Returns null when the browser has no WebGL2 */
export function createRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "high-performance",
  });
  if (!context) return null;
  const gl = context;

  let program: WebGLProgram;
  let light: Light = LIGHTS.day;
  let maze: Maze | undefined;
  let rays = new Float32Array(0);
  let uniforms = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

  function uploadMaze({ grid, width }: Maze) {
    gl.activeTexture(gl.TEXTURE1);
    // rows of an odd-sized grid are not 4-byte aligned
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, width, 0, gl.RED, gl.UNSIGNED_BYTE, grid);
  }

  function allocateRays() {
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, canvas.width, 1, 0, gl.RGBA, gl.FLOAT, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function applyLight() {
    for (const [name, value] of Object.entries(light)) {
      const location = gl.getUniformLocation(program, name);
      if (typeof value === "number") gl.uniform1f(location, value);
      else gl.uniform3fv(location, value);
    }
  }

  function setup() {
    program = createProgram(gl);
    gl.useProgram(program);
    for (const [unit, name] of ["uRays", "uGrid", "uLeaves", "uGravel"].entries()) {
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    }
    uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as typeof uniforms;

    createTexture(gl, 0, gl.NEAREST, gl.CLAMP_TO_EDGE);
    createTexture(gl, 1, gl.LINEAR, gl.CLAMP_TO_EDGE);
    const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");
    for (const [unit, image] of [
      [2, leafTexture()],
      [3, gravelTexture()],
    ] as const) {
      createTexture(gl, unit, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (anisotropic) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
    applyLight();
    if (canvas.width) allocateRays();
    if (maze) uploadMaze(maze);
  }

  setup();
  // without preventDefault the browser never restores the context
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", setup);

  return {
    setMaze(next) {
      maze = next;
      uploadMaze(next);
    },
    setTime(time) {
      light = LIGHTS[time];
      applyLight();
    },
    resize(width, height) {
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      rays = new Float32Array(width * RAY_STRIDE);
      allocateRays();
    },
    render({ x, y, angle, pitch, fov }, seconds) {
      if (!maze || !rays.length) return;
      const { width, height } = canvas;
      const halfHeight = halfHeightOf(fov, width / height);
      castRays(maze.grid, maze.width, { x, y, angle, halfWidth: (halfHeight * width) / height }, width, rays);
      gl.activeTexture(gl.TEXTURE0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, 1, gl.RGBA, gl.FLOAT, rays);
      gl.uniform2f(uniforms.uResolution, width, height);
      gl.uniform2f(uniforms.uEye, x, y);
      gl.uniform2f(uniforms.uDirection, Math.cos(angle), Math.sin(angle));
      gl.uniform1f(uniforms.uPitch, pitch);
      gl.uniform1f(uniforms.uHalfHeight, halfHeight);
      gl.uniform2f(uniforms.uGoal, maze.goal.x, maze.goal.y);
      gl.uniform1f(uniforms.uTime, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

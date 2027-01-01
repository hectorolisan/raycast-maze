/** floats per ray: distance, position along the wall, face, unused (RGBA texel) */
export const RAY_STRIDE = 4;

/** Wall face a ray hits; the shader uses the same numbers */
export const FACE = { west: 0, east: 1, north: 2, south: 3 } as const;

export interface Camera {
  x: number;
  y: number;
  /** radians, clockwise on the map (y grows down) */
  angle: number;
  /** half width of the view plane at distance 1 */
  halfWidth: number;
}

/**
 * Horizontal degrees on a 16:9 screen -> half height of the view plane at distance 1.
 * The short side of the screen is the fixed one: longer screens see more, nothing gets stretched.
 */
export function halfHeightOf(fov: number, aspect: number): number {
  return (Math.tan((fov * Math.PI) / 360) * (9 / 16)) / Math.min(1, aspect);
}

/**
 * One ray per screen column. Steps from grid line to grid line (DDA), so cost depends on squares crossed, not on
 * distance. Distance is perpendicular to the screen: straight walls stay straight.
 * The grid must be closed by walls and the camera must be inside it.
 */
export function castRays(grid: Uint8Array, width: number, camera: Camera, columns: number, out: Float32Array): void {
  const { x, y, angle, halfWidth } = camera;
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const startCell = Math.floor(y) * width + Math.floor(x);
  const fracX = x - Math.floor(x);
  const fracY = y - Math.floor(y);

  for (let column = 0; column < columns; column++) {
    const offset = ((2 * column + 1) / columns - 1) * halfWidth;
    const rayX = dirX - dirY * offset;
    const rayY = dirY + dirX * offset;
    const deltaX = Math.abs(1 / rayX);
    const deltaY = Math.abs(1 / rayY);
    const stepX = rayX < 0 ? -1 : 1;
    const stepY = rayY < 0 ? -width : width;
    // a ray parallel to an axis never reaches that axis' lines
    let sideX = rayX === 0 ? Infinity : (rayX < 0 ? fracX : 1 - fracX) * deltaX;
    let sideY = rayY === 0 ? Infinity : (rayY < 0 ? fracY : 1 - fracY) * deltaY;
    let cell = startCell;
    let distance: number;
    let hitX: boolean;

    do {
      hitX = sideX < sideY;
      if (hitX) {
        distance = sideX;
        sideX += deltaX;
        cell += stepX;
      } else {
        distance = sideY;
        sideY += deltaY;
        cell += stepY;
      }
    } while (grid[cell] === 0);

    const i = column * RAY_STRIDE;
    out[i] = distance;
    out[i + 1] = hitX ? y + rayY * distance : x + rayX * distance;
    out[i + 2] = hitX ? (rayX > 0 ? FACE.west : FACE.east) : rayY > 0 ? FACE.north : FACE.south;
  }
}

import { FACE } from "../lib/raycast";

/** half the vertical field of view, as a slope */
export const HALF_HEIGHT = 0.49;

export const VERTEX_SHADER = `#version 300 es
// one triangle that covers the screen
void main() {
  gl_Position = vec4(vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0), 0.0, 1.0);
}`;

/** The CPU finds the wall of each column; this turns the column into wall, floor or sky and lights it. */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uRays;   // one texel per column: distance, position along the wall, face
uniform sampler2D uGrid;   // maze map, 1 = wall
uniform sampler2D uLeaves;
uniform sampler2D uGravel;
uniform vec2 uResolution;
uniform vec2 uEye;
uniform vec2 uDirection;
uniform float uPitch;
uniform vec2 uGoal;
uniform float uTime;

out vec4 fragment;

const float HALF_HEIGHT = ${HALF_HEIGHT};
const float WALL = 1.1;
const float EYE = 0.56;
const float FRINGE = 0.07;            // loose leaves above the wall
const vec3 SUN = vec3(0.541, 0.361, 0.760);
const vec3 SUNLIGHT = vec3(3.1, 2.75, 1.9);
const vec3 SKYLIGHT = vec3(0.20, 0.27, 0.24);
const vec3 HAZE = vec3(0.58, 0.72, 0.80);
const vec3 GOLD = vec3(1.0, 0.72, 0.22);

bool isWall(vec2 square) {
  return texelFetch(uGrid, ivec2(square), 0).r > 0.5;
}

// how enclosed a point is: 0 in the middle of a path, 0.5 touching a wall, more in corners
float enclosure(vec2 position) {
  return texture(uGrid, position / vec2(textureSize(uGrid, 0))).r;
}

// walks the map towards the sun until the ray clears the hedges. SUN.xy must stay positive
float sunVisibility(vec3 point, float raggedness) {
  float reach = (WALL - point.z) / SUN.z;
  vec2 square = floor(point.xy);
  vec2 next = (square + 1.0 - point.xy) / SUN.xy;
  for (int i = 0; i < 4; i++) {
    bool alongX = next.x < next.y;
    float travelled = alongX ? next.x : next.y;
    if (travelled > reach) return 1.0;
    if (alongX) { square.x += 1.0; next.x += 1.0 / SUN.x; }
    else { square.y += 1.0; next.y += 1.0 / SUN.y; }
    if (isWall(square)) return smoothstep(WALL - 0.12, WALL, point.z + travelled * SUN.z + raggedness);
  }
  return 1.0;
}

vec3 leafColor(vec2 leaf) {
  vec3 color = mix(vec3(0.012, 0.030, 0.006), vec3(0.20, 0.34, 0.045), leaf.r * leaf.r * 1.5);
  return color * mix(vec3(0.8, 1.0, 0.8), vec3(1.25, 1.0, 0.9), leaf.g);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}

vec3 sky(vec3 ray) {
  vec3 view = normalize(ray);
  vec3 color = mix(HAZE, vec3(0.10, 0.28, 0.60), pow(clamp(view.z, 0.0, 1.0), 0.55));
  vec2 plane = view.xy / (view.z + 0.12) * 1.6 + uTime * 0.006;
  float cloud = 0.0;
  for (float weight = 0.5; weight > 0.05; weight *= 0.5) {
    cloud += noise(plane) * weight;
    plane = mat2(1.6, 1.2, -1.2, 1.6) * plane + 7.3;
  }
  color = mix(color, vec3(0.95), smoothstep(0.48, 0.80, cloud) * smoothstep(0.0, 0.25, view.z) * 0.8);
  float glow = max(dot(view, SUN), 0.0);
  return color + vec3(1.0, 0.85, 0.6) * (pow(glow, 24.0) * 0.35 + pow(glow, 900.0) * 4.0);
}

void main() {
  vec2 screen = gl_FragCoord.xy / uResolution * 2.0 - 1.0;
  float slope = screen.y * HALF_HEIGHT + uPitch;
  float offset = screen.x * HALF_HEIGHT * uResolution.x / uResolution.y;
  vec2 side = vec2(-uDirection.y, uDirection.x);
  vec2 ray = uDirection + side * offset;
  float pixel = 2.0 * HALF_HEIGHT / uResolution.y;

  vec4 hit = texelFetch(uRays, ivec2(gl_FragCoord.x, 0), 0);
  float depth = hit.x;
  float height = EYE + slope * depth;
  vec3 color;

  float fringe = 0.0;
  if (height > WALL && height < WALL + FRINGE) {
    float blades = textureLod(uLeaves, vec2(hit.y * 2.3, 0.37), clamp(log2(depth * pixel * 1180.0), 0.0, 6.0)).r;
    fringe = WALL + FRINGE * smoothstep(0.15, 0.75, blades);
  }

  if (height < 0.0) {
    depth = -EYE / slope;
    vec2 ground = uEye + ray * depth;
    vec2 gradientX = side * pixel * depth;
    vec2 gradientY = ray * pixel * depth * depth / EYE;
    vec2 gravel = textureGrad(uGravel, ground, gradientX, gradientY).rg;
    vec2 leaf = textureGrad(uLeaves, ground * 1.3, gradientX * 1.3, gradientY * 1.3).rg;
    float closed = enclosure(ground);
    vec3 albedo = mix(vec3(0.075, 0.060, 0.040), vec3(0.34, 0.28, 0.20), gravel.r) * mix(0.9, 1.1, gravel.g);
    // grass creeps in from the hedges
    albedo = mix(albedo, leafColor(leaf), smoothstep(0.30, 0.44, closed + (leaf.r - 0.45) * 0.25));
    float sun = sunVisibility(vec3(ground, 0.0), (leaf.r - 0.5) * 0.12);
    float open = 1.0 - smoothstep(0.0, 0.75, closed);
    color = albedo * (SUNLIGHT * SUN.z * sun + SKYLIGHT * (0.12 + 0.88 * open));
    float ring = abs(length(ground - uGoal) - 0.55);
    color += GOLD * (exp(-ring * 28.0) * 1.6 + exp(-ring * 6.0) * 0.25) * (0.85 + 0.15 * sin(uTime * 2.0));
  } else if (height < WALL || height < fringe) {
    int face = int(hit.z);
    vec2 normal = face == ${FACE.west} ? vec2(-1, 0) : face == ${FACE.east} ? vec2(1, 0) : face == ${FACE.north} ? vec2(0, -1) : vec2(0, 1);
    float facing = max(abs(dot(normal, normalize(ray))), 0.08);
    vec2 surface = vec2(hit.y, -height);
    vec2 footprint = vec2(depth * pixel / facing, depth * pixel);
    vec2 leaf = textureGrad(uLeaves, surface * 1.5, vec2(footprint.x * 1.5, 0), vec2(0, footprint.y * 1.5)).rg;
    // second scale breaks up the tiling and adds detail up close
    vec2 detail = textureGrad(uLeaves, surface * 3.7 + 0.31, vec2(footprint.x * 3.7, 0), vec2(0, footprint.y * 3.7)).rg;
    leaf = mix(leaf, detail, 0.35);
    vec2 position = uEye + ray * depth + normal * 0.02;
    float corner = 1.0 - smoothstep(0.0, 0.5, enclosure(position + normal * 0.48));
    float rise = clamp(height / WALL, 0.0, 1.0);
    float bump = leaf.r - 0.45;
    float direct = max(dot(normal, SUN.xy) + bump * 0.5, 0.0) * step(0.0, dot(normal, SUN.xy));
    if (direct > 0.0) direct *= sunVisibility(vec3(position, height), bump * 0.25);
    // the trimmed top always catches the sun
    float rim = smoothstep(WALL - 0.13, WALL + 0.02, height + bump * 0.16);
    direct = max(direct, rim * 0.8);
    float ambient = (0.12 + 0.88 * rise * rise) * (0.45 + 0.55 * corner);
    color = leafColor(leaf) * (SUNLIGHT * direct + SKYLIGHT * ambient);
  } else {
    depth = 1e6;
    color = sky(vec3(ray, slope));
  }

  if (depth < 1e6) color = mix(HAZE * 0.75, color, exp(-depth * depth * 0.0011));

  // light beam on the goal, seen above the hedges
  vec2 toGoal = uGoal - uEye;
  float beamDepth = dot(toGoal, uDirection);
  float beamHeight = EYE + slope * beamDepth;
  if (beamDepth > 0.05 && beamDepth < depth && beamHeight > 0.0) {
    float beamWidth = max(0.07, beamDepth * 0.006);
    float away = abs(offset * beamDepth - dot(toGoal, side)) / beamWidth;
    float strength = exp(-away * away) * 0.9 + exp(-away * 0.7) * 0.25;
    color += GOLD * strength * 1.3 * exp(-beamHeight * 0.05) * smoothstep(0.0, 0.3, beamHeight);
  }

  color *= 1.0 - 0.18 * dot(screen, screen) * 0.5;
  color = pow(1.0 - exp(-color * 1.35), vec3(1.0 / 2.2));
  // dither hides banding in the sky
  fragment = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

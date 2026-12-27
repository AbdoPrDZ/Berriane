// The town for the home page: the real houses, ground and palms, drawn in one simple form, so it also moves easily on a telephone. It rises
// from the ground when it comes, and the camera follows the scroll bar.

import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LessEqualDepth,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import type { Ground } from "../../core/ground.ts";
import { readQuarters, type House } from "../../core/houses.ts";
import { signedArea, triangles, type Point } from "../../core/shapes.ts";
import { loadBytes } from "../../data/bytes.ts";
import { fileAddress, loadFacts, loadGround, loadGrove, loadHouses } from "../../data/load.ts";
import type { Landmark } from "../../data/schemas.ts";

/** The middle of the picture: the old minaret. Its place comes from data/landmarks.json. */
const MIDDLE: Point = [69, -135];
/** Metres around it that are drawn. */
const REACH = 1150;
/** A morning, a noon, a sunset and a night: haze, sky above, sun, shade, where the sun stands, and how many windows are lit. */
const DAY = [
  {
    air: "#f2d9b8",
    sky: "#8fb8d0",
    sun: [1.12, 0.86, 0.6],
    shade: [0.4, 0.43, 0.54],
    from: [-0.55, 0.45, 0.6],
    night: 0,
  },
  {
    air: "#dfe3da",
    sky: "#5f9dc7",
    sun: [0.98, 0.92, 0.8],
    shade: [0.5, 0.54, 0.6],
    from: [-0.35, 0.9, 0.35],
    night: 0,
  },
  {
    air: "#f0a673",
    sky: "#54629c",
    sun: [1.35, 0.66, 0.34],
    shade: [0.36, 0.31, 0.46],
    from: [-0.85, 0.24, 0.35],
    night: 0.25,
  },
  {
    air: "#18203c",
    sky: "#080d22",
    sun: [0.05, 0.07, 0.15],
    shade: [0.022, 0.03, 0.07],
    from: [0.5, 0.7, 0.3],
    night: 1,
  },
] as const;
/** Render as it is seen in Berriane: ochre, pink, sand, a little white. */
const WALLS = [
  "#d9a877",
  "#cf9668",
  "#e2bd8f",
  "#c98a5f",
  "#ead2ad",
  "#d8b088",
  "#f1e6d2",
  "#c67f58",
];

/** Seconds until everything stands. */
const RISES = 3.2;

/** Where the camera is, and where it looks, for each part of the page. Metres from the middle, and above the ground there. */
const WAY: { eye: [number, number, number]; to: [number, number, number] }[] = [
  { eye: [86, 34, 112], to: [-62, 12, -18] },
  { eye: [-200, 58, 160], to: [14, 20, -20] },
  { eye: [42, 22, 58], to: [-4, 13, -6] },
  { eye: [-120, 74, 190], to: [16, 20, -50] },
];

const VERTEX = /* glsl */ `
uniform float uBuilt;
in vec3 aColour;
in vec2 aWall;
/** When it begins to rise, where its foot is, and a number of its own. */
in vec3 aHouse;
#ifdef PALM
in vec4 aPlant;
#endif
out vec3 vColour;
out vec3 vNormal;
out vec2 vWall;
out float vFar;
out float vLot;
float soft(float t) { t = clamp(t, 0.0, 1.0); float u = 1.0 - t; return 1.0 - u * u * u * (1.0 - 2.2 * t); }
void main() {
  vec3 p = position;
  #ifdef PALM
    float up = soft((uBuilt - 0.35 - length(aPlant.xz) / ${REACH.toFixed(1)} * 0.5) * 3.0);
    p = p * vec3(1.0, aPlant.w / 8.0, 1.0) * up + aPlant.xyz;
  #else
    float up = soft((uBuilt * 1.7 - aHouse.x) / 0.45);
    p.y = mix(aHouse.y, p.y, up);
  #endif
  vColour = aColour;
  vNormal = normal;
  vWall = aWall;
  vLot = aHouse.z;
  vec4 seen = viewMatrix * vec4(p, 1.0);
  vFar = -seen.z;
  gl_Position = projectionMatrix * seen;
}
`;
const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uAir;
uniform vec3 uSun;
uniform vec3 uShade;
uniform vec3 uFrom;
uniform float uNight;
in vec3 vColour;
in vec3 vNormal;
in vec2 vWall;
in float vFar;
in float vLot;
out vec4 fragment;
float lot(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() {
  vec3 n = normalize(vNormal);
  float sun = max(dot(n, uFrom), 0.0);
  vec3 colour = vColour;
  float glow = 0.0;
  if (abs(n.y) < 0.5 && vWall.y > 0.0) {
    // Darker at the foot, where the street lies in the shade.
    colour *= 0.72 + 0.28 * smoothstep(0.0, 5.0, vWall.y);
    // A window here and there.
    vec2 bay = vec2(2.7, 3.1);
    vec2 cell = floor(vWall / bay);
    vec2 at = abs(fract(vWall / bay) - vec2(0.5, 0.55)) * bay;
    float near_ = 1.0 - smoothstep(160.0, 420.0, vFar);
    float hole = step(at.x, 0.42) * step(at.y, 0.6) * step(0.52, lot(cell + vLot * 91.7));
    colour = mix(colour, vec3(0.16, 0.10, 0.08), hole * 0.85 * near_);
    // In the evening somebody is at home behind most of them.
    glow = hole * step(0.35, lot(cell * 1.7 + vLot * 13.1)) * uNight * (1.0 - smoothstep(500.0, 1000.0, vFar));
  }
  // Warm light, and a little blue from the sky in the shade.
  vec3 light = uShade + uSun * sun;
  colour *= light * 1.05;
  colour = pow(colour, vec3(1.0 / 2.2));
  colour = mix(colour, vec3(1.0, 0.82, 0.46), min(1.0, glow * 1.4));
  float air = 1.0 - exp(-pow(max(vFar - 120.0, 0.0) / 900.0, 1.4));
  fragment = vec4(mix(colour, uAir, air * (1.0 - 0.6 * glow)), 1.0);
}
`;

/** The sky: haze at the horizon, blue above, and stars at night. */
const SKY_VERTEX = /* glsl */ `
out vec3 vWay;
void main() {
  vWay = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}
`;
const SKY_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uAir;
uniform vec3 uSky;
uniform vec3 uFrom;
uniform float uNight;
in vec3 vWay;
out vec4 fragment;
float lot(vec3 p) { return fract(sin(dot(p, vec3(41.3, 289.1, 97.7))) * 43758.5); }
void main() {
  vec3 way = normalize(vWay);
  vec3 colour = mix(uAir, uSky, smoothstep(0.0, 0.42, way.y));
  float sun = max(dot(way, uFrom), 0.0);
  colour += (1.0 - uNight) * vec3(1.0, 0.72, 0.42) * (0.35 * pow(sun, 14.0) + 0.5 * pow(sun, 900.0));
  vec3 cell = floor(way * 130.0);
  float star = step(0.9965, lot(cell)) * smoothstep(0.55, 0.0, length(fract(way * 130.0) - 0.5));
  colour += star * uNight * smoothstep(0.05, 0.3, way.y);
  fragment = vec4(colour, 1.0);
}
`;

class Shape {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly colour: number[] = [];
  readonly wall: number[] = [];
  readonly house: number[] = [];
  readonly index: number[] = [];

  corner(p: Vector3Like, n: Vector3Like, c: Color, wall: Point, house: Vector3Like) {
    this.position.push(...p);
    this.normal.push(...n);
    this.colour.push(c.r, c.g, c.b);
    this.wall.push(...wall);
    this.house.push(...house);
    return this.position.length / 3 - 1;
  }

  /** Upright walls over a ring, and a roof. */
  block(
    ring: readonly Point[],
    low: number,
    top: number,
    wall: Color,
    roof: Color,
    house: Vector3Like,
  ) {
    const way = signedArea([...ring]) > 0 ? 1 : -1;
    let along = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (long < 0.05) return;
      const n: Vector3Like = [((b[1] - a[1]) / long) * way, 0, (-(b[0] - a[0]) / long) * way];
      const high = top - low;
      const first = this.corner([a[0], low, a[1]], n, wall, [along, 0.01], house);
      this.corner([b[0], low, b[1]], n, wall, [along + long, 0.01], house);
      this.corner([b[0], top, b[1]], n, wall, [along + long, high], house);
      this.corner([a[0], top, a[1]], n, wall, [along, high], house);
      this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      along += long;
    });
    const first = this.position.length / 3;
    for (const [x, z] of ring) this.corner([x, top, z], [0, 1, 0], roof, [0, 0], house);
    for (const one of triangles([...ring])) this.index.push(first + one);
  }

  finish(to = new BufferGeometry()) {
    const add = (name: string, list: number[], size: number) =>
      to.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
    add("position", this.position, 3);
    add("normal", this.normal, 3);
    add("aColour", this.colour, 3);
    add("aWall", this.wall, 2);
    add("aHouse", this.house, 3);
    to.setIndex(this.index);
    return to;
  }
}
type Vector3Like = [number, number, number];

const lotOf = (x: number, z: number) => {
  const value = Math.sin(x * 12.99 + z * 78.23) * 43758.5;
  return value - Math.floor(value);
};
const near = ([x, z]: Point, far: number) => Math.hypot(x - MIDDLE[0], z - MIDDLE[1]) < far;

function landOf(ground: Ground, foot: number): BufferGeometry {
  const shape = new Shape();
  const [sand, green] = [new Color("#dcb98a"), new Color("#8f9a5a")];
  const COUNT = 110;
  const { x0, z0, step, nx, nz, cells } = ground.green;
  for (let j = 0; j <= COUNT; j++)
    for (let i = 0; i <= COUNT; i++) {
      // Finer in the middle than at the edge.
      const spread = (k: number) => {
        const t = (k / COUNT) * 2 - 1;
        return t * (0.45 + 0.55 * t * t) * REACH * 1.9;
      };
      const [x, z] = [MIDDLE[0] + spread(i), MIDDLE[1] + spread(j)];
      const [gi, gj] = [Math.round((x - x0) / step), Math.round((z - z0) / step)];
      const isGreen = gi >= 0 && gj >= 0 && gi < nx && gj < nz && cells[gj * nx + gi]! > 90;
      shape.corner(
        [x - MIDDLE[0], ground.at(x, z) - foot - 0.15, z - MIDDLE[1]],
        ground.up(x, z, 12),
        isGreen ? green : sand,
        [0, 0],
        [-1, 0, 0],
      );
      if (i && j) {
        const a = shape.position.length / 3 - 1;
        const row = COUNT + 1;
        shape.index.push(a, a - row, a - 1, a - 1, a - row, a - row - 1);
      }
    }
  return shape.finish();
}

function housesOf(
  houses: readonly House[],
  landmarks: readonly Landmark[],
  ground: Ground,
  foot: number,
) {
  const shape = new Shape();
  const walls = WALLS.map((one) => new Color(one));
  const local = (ring: readonly Point[]) =>
    ring.map(([x, z]): Point => [x - MIDDLE[0], z - MIDDLE[1]]);
  const startOf = ([x, z]: Point) =>
    (Math.hypot(x - MIDDLE[0], z - MIDDLE[1]) / REACH) * 1.1 + lotOf(x, z) * 0.12;
  for (const { ring, foot: low, roof } of houses) {
    const first = ring[0]!;
    if (!near(first, REACH)) continue;
    const lot = lotOf(...first);
    const wall = walls[Math.floor(lot * walls.length)]!;
    shape.block(
      local(ring),
      low - foot,
      roof - foot,
      wall,
      wall.clone().lerp(new Color("#e9cfa6"), 0.45),
      [startOf(first), low - foot, lot],
    );
  }
  const [pale, blue] = [new Color("#e8c98d"), new Color("#a9cfd0")];
  for (const { id, shows, ground: rings, top, category } of landmarks) {
    if (shows !== "model" || top === undefined || id === "old-minaret") continue;
    if (!["mosque", "school", "public building", "community house"].includes(category)) continue;
    for (const ring of rings) {
      const first = ring[0]!;
      if (!near(first, REACH)) continue;
      const low = ground.at(...first) - foot;
      // Only the outline is known here, so parts are a little lower than the highest one.
      const high = Math.max(low + 4, Math.min(top - foot, low + 10) - 1.5);
      shape.block(local(ring), low - 1, high, pale, id === "barbora-mosque" ? blue : pale, [
        startOf(first),
        low - 1,
        0.4,
      ]);
    }
  }
  minaret(shape, ground, foot);
  return shape.finish();
}

/** The old minaret: square, tapering, with four horns. Sizes from data/landmarks.json. */
function minaret(shape: Shape, ground: Ground, foot: number) {
  const yellow = new Color("#e6b64e");
  const low = ground.at(...MIDDLE) - foot;
  const high = 19.5;
  const house: Vector3Like = [0.55, low, 0];
  const half = (share: number) => 2.2 - 1.5 * share;
  const SIDES: Point[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const tall = high - 1.1;
  SIDES.forEach((a, i) => {
    const b = SIDES[(i + 1) % 4]!;
    const n: Vector3Like = [(a[0] + b[0]) / 2, 0.08, (a[1] + b[1]) / 2];
    const [w, t] = [half(0), half(1)];
    const first = shape.corner([a[0] * w, low, a[1] * w], n, yellow, [0, 0], house);
    shape.corner([b[0] * w, low, b[1] * w], n, yellow, [0, 0], house);
    shape.corner([b[0] * t, low + tall, b[1] * t], n, yellow, [0, 0], house);
    shape.corner([a[0] * t, low + tall, a[1] * t], n, yellow, [0, 0], house);
    shape.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    // A horn on each corner.
    const [x, z] = [a[0] * (t - 0.18), a[1] * (t - 0.18)];
    const r = 0.2;
    const tip = low + high + 0.25;
    SIDES.forEach((c, k) => {
      const d = SIDES[(k + 1) % 4]!;
      const m: Vector3Like = [(c[0] + d[0]) / 2, 0.2, (c[1] + d[1]) / 2];
      const start = shape.corner(
        [x + c[0] * r, low + tall, z + c[1] * r],
        m,
        yellow,
        [0, 0],
        house,
      );
      shape.corner([x + d[0] * r, low + tall, z + d[1] * r], m, yellow, [0, 0], house);
      shape.corner([x, tip, z], m, yellow, [0, 0], house);
      shape.index.push(start, start + 1, start + 2);
    });
  });
}

/** One palm: a trunk and a crown of leaves that hang down. All others are copies of it. */
function palm(plants: Float32Array): InstancedBufferGeometry {
  const shape = new Shape();
  const [trunk, light, dark] = ["#8a6a48", "#7f9443", "#56692f"].map((one) => new Color(one)) as [
    Color,
    Color,
    Color,
  ];
  for (let i = 0; i < 3; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / 3) * Math.PI * 2) as [number, number];
    const n: Vector3Like = [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)];
    const first = shape.corner(
      [Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25],
      n,
      trunk,
      [0, 0],
      [0, 0, 0],
    );
    shape.corner([Math.cos(b) * 0.25, 0, Math.sin(b) * 0.25], n, trunk, [0, 0], [0, 0, 0]);
    shape.corner([Math.cos(b) * 0.2, 8, Math.sin(b) * 0.2], n, trunk, [0, 0], [0, 0, 0]);
    shape.corner([Math.cos(a) * 0.2, 8, Math.sin(a) * 0.2], n, trunk, [0, 0], [0, 0, 0]);
    shape.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (far: number, side: number, y: number): Vector3Like => [
      c * far - s * side,
      y,
      s * far + c * side,
    ];
    const colour = i % 2 ? light : dark;
    const n: Vector3Like = [c * 0.3, 0.9, s * 0.3];
    const first = shape.corner(at(0, 0, 8), n, colour, [0, 0], [0, 0, 0]);
    shape.corner(at(1.7, 0.65, 8.7), n, colour, [0, 0], [0, 0, 0]);
    shape.corner(at(1.7, -0.65, 8.7), n, colour, [0, 0], [0, 0, 0]);
    shape.corner(at(3.6, 0, 7.2), n, colour, [0, 0], [0, 0, 0]);
    shape.index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  const all = shape.finish(new InstancedBufferGeometry()) as InstancedBufferGeometry;
  all.setAttribute("aPlant", new InstancedBufferAttribute(plants, 4));
  all.instanceCount = plants.length / 4;
  return all;
}

/** A name over its place in the town, and between which parts it is seen. */
export interface Pin {
  page: HTMLElement;
  at: readonly [number, number, number];
  from: number;
  until: number;
}
export interface Shown {
  /** Which part of the page is seen, from 0 to 3, also between two of them. */
  scroll: (part: number) => void;
  /** The mouse, from -1 to 1. */
  lean: (x: number, y: number) => void;
  /** Whether anybody can see it. */
  run: (runs: boolean) => void;
  close: () => void;
}

/** Loads the town and draws it on the canvas. `onReady` is called with the first picture. */
export async function showTown(
  canvas: HTMLCanvasElement,
  pins: readonly Pin[],
  onReady: () => void,
): Promise<Shown> {
  const [ground, houses, outside, grove, facts] = await Promise.all([
    loadGround(),
    loadHouses(),
    loadBytes(fileAddress("quarters.bin")).then(readQuarters),
    loadGrove(),
    loadFacts(),
  ]);
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
  const foot = ground.at(...MIDDLE);
  const uniforms = {
    uBuilt: { value: 0 },
    uAir: { value: new Color() },
    uSky: { value: new Color() },
    uSun: { value: new Vector3() },
    uShade: { value: new Vector3() },
    uFrom: { value: new Vector3() },
    uNight: { value: 0 },
  };
  // As they are seen on the screen, because they are mixed there.
  const day = DAY.map((one) => ({
    ...one,
    air: new Color(one.air).convertLinearToSRGB(),
    sky: new Color(one.sky).convertLinearToSRGB(),
    sun: new Vector3(...one.sun),
    shade: new Vector3(...one.shade),
    from: new Vector3(...one.from).normalize(),
  }));
  const light = (at: number) => {
    const i = Math.min(DAY.length - 2, Math.max(0, Math.floor(at)));
    const t = Math.min(1, Math.max(0, at - i));
    const [a, b] = [day[i]!, day[i + 1]!];
    uniforms.uAir.value.lerpColors(a.air, b.air, t);
    uniforms.uSky.value.lerpColors(a.sky, b.sky, t);
    uniforms.uSun.value.lerpVectors(a.sun, b.sun, t);
    uniforms.uShade.value.lerpVectors(a.shade, b.shade, t);
    uniforms.uFrom.value.lerpVectors(a.from, b.from, t).normalize();
    uniforms.uNight.value = a.night + (b.night - a.night) * t;
  };
  const make = (defines: Record<string, string> = {}) =>
    new ShaderMaterial({
      glslVersion: "300 es",
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      defines,
      side: DoubleSide,
    });
  const solid = make();
  const plants = Float32Array.from(
    grove.plants
      .filter(({ at, kind }, i) => kind < 6 && near(at, REACH * 0.9) && (near(at, 420) || i % 2))
      .flatMap(({ at: [x, z], tall }) => [
        x - MIDDLE[0],
        ground.at(x, z) - foot,
        z - MIDDLE[1],
        Math.min(12, Math.max(4, tall)),
      ]),
  );
  const sky = new Mesh(
    new SphereGeometry(1, 32, 24),
    new ShaderMaterial({
      glslVersion: "300 es",
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      uniforms,
      side: BackSide,
      depthWrite: false,
      depthFunc: LessEqualDepth,
    }),
  );
  const meshes = [
    sky,
    new Mesh(landOf(ground, foot), solid),
    new Mesh(housesOf([...houses, ...outside], facts.landmarks, ground, foot), solid),
    new Mesh(palm(plants), make({ PALM: "" })),
  ];
  for (const one of meshes) {
    one.frustumCulled = false;
    scene.add(one);
  }

  const camera = new PerspectiveCamera(42, 1, 1, 4000);
  const eye = new Vector3();
  const to = new Vector3();
  const over = new Vector3();
  let [wanted, part] = [0, 0];
  let [leanX, leanY, x, y] = [0, 0, 0, 0];
  let runs = false;
  let frame = 0;
  let last = 0;
  let age = 0;
  /** Between two places of the way, soft at both ends. */
  const place = (at: number, which: "eye" | "to", into: Vector3) => {
    const i = Math.min(WAY.length - 2, Math.max(0, Math.floor(at)));
    const t = Math.min(1, Math.max(0, at - i));
    const soft = t * t * (3 - 2 * t);
    const [a, b] = [WAY[i]![which], WAY[i + 1]![which]];
    into.set(a[0] + (b[0] - a[0]) * soft, a[1] + (b[1] - a[1]) * soft, a[2] + (b[2] - a[2]) * soft);
  };
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    const passed = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    age += passed;
    const follow = 1 - Math.exp(-passed * 4.5);
    part += (wanted - part) * follow;
    x += (leanX - x) * follow;
    y += (leanY - y) * follow;
    uniforms.uBuilt.value = Math.min(1, age / RISES);
    place(part, "eye", eye);
    place(part, "to", to);
    // It never stands quite still: a slow turn around the middle, and a little with the mouse.
    const turn = Math.sin(age * 0.09) * 0.12 + x * 0.05;
    const [dx, dz] = [eye.x - to.x, eye.z - to.z];
    // A narrow screen has to stand further away to see as much.
    const back = 1 + Math.max(0, 1.1 - camera.aspect) * 0.75;
    camera.position.set(
      to.x + (dx * Math.cos(turn) - dz * Math.sin(turn)) * back,
      eye.y * (1 - y * 0.06) * (1 + (back - 1) * 0.6) + (1 - uniforms.uBuilt.value) * 40,
      to.z + (dx * Math.sin(turn) + dz * Math.cos(turn)) * back,
    );
    camera.lookAt(to);
    light(part);
    renderer.render(scene, camera);
    // The names hang over their places.
    for (const { page, at, from, until } of pins) {
      over.set(at[0] - MIDDLE[0], at[1] - foot, at[2] - MIDDLE[1]).project(camera);
      const near_ = Math.min(1, Math.max(0, Math.min(part - from, until - part) * 3 + 1));
      const isSeen = over.z < 1 && Math.abs(over.x) < 0.94 && over.y > -0.1 && over.y < 0.9;
      page.style.opacity = String(isSeen ? near_ : 0);
      page.style.transform = `translate(${((over.x + 1) / 2) * canvas.clientWidth}px, ${((1 - over.y) / 2) * canvas.clientHeight}px)`;
    }
  };
  const watch = new ResizeObserver(() => {
    const { clientWidth: wide, clientHeight: high } = canvas;
    if (!wide) return;
    camera.aspect = wide / high;
    camera.updateProjectionMatrix();
    // Enough points for a moving picture. More would only cost battery.
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(wide, high, false);
  });
  watch.observe(canvas);
  const run = (next: boolean) => {
    if (next === runs) return;
    runs = next;
    if (runs) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    } else cancelAnimationFrame(frame);
  };
  requestAnimationFrame(() => requestAnimationFrame(onReady));
  return {
    scroll: (next) => (wanted = next),
    lean: (nextX, nextY) => ([leanX, leanY] = [nextX, nextY]),
    run,
    close: () => {
      run(false);
      watch.disconnect();
      for (const { geometry, material } of meshes) {
        geometry.dispose();
        material.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

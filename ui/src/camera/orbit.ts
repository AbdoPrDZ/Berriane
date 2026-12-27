// Looking at the town from outside: a point on the ground, and the eye around it.

export interface Orbit {
  /** The point that is looked at. */
  x: number;
  z: number;
  /** Direction of view, from north towards east. */
  turn: number;
  /** How far down the eye looks. */
  tilt: number;
  /** Metres between the eye and the point. */
  far: number;
}

export type Vec = [x: number, y: number, z: number];
type Heights = (x: number, z: number) => number;

const RAD = Math.PI / 180;
/** Degrees from the top to the bottom of the picture. */
export const WIDE = 42;
export const LIMITS = { tilt: [2 * RAD, 88 * RAD], far: [12, 5000], reach: 3800 } as const;
/** The eye stays this far above the ground. */
export const CLEAR = 2;
/** Metres above its point on the ground at which the eye looks. */
const LOOK = 4;

const clamp = (value: number, [low, high]: readonly [number, number]) =>
  Math.min(high, Math.max(low, value));

export const START: Orbit = { x: 20, z: 20, turn: 28 * RAD, tilt: 24 * RAD, far: 780 };

export const kept = (orbit: Orbit): Orbit => {
  const out = Math.hypot(orbit.x, orbit.z) / LIMITS.reach;
  return {
    x: out > 1 ? orbit.x / out : orbit.x,
    z: out > 1 ? orbit.z / out : orbit.z,
    turn: orbit.turn,
    tilt: clamp(orbit.tilt, LIMITS.tilt),
    far: clamp(orbit.far, LIMITS.far),
  };
};

export const turned = (orbit: Orbit, turn: number, tilt: number): Orbit =>
  kept({ ...orbit, turn: orbit.turn + turn, tilt: orbit.tilt + tilt });

/** Moves the point: metres to the right and forwards, as seen by the visitor. */
export const shifted = (orbit: Orbit, right: number, ahead: number): Orbit => {
  const [s, c] = [Math.sin(orbit.turn), Math.cos(orbit.turn)];
  return kept({
    ...orbit,
    x: orbit.x + right * c + ahead * s,
    z: orbit.z + right * s - ahead * c,
  });
};

/** The same view from further away, if something `high` at its point would take more than `room`, a share of the picture. */
export function fitted(orbit: Orbit, room: number, high = LOOK * 2): Orbit {
  const [s, c] = [Math.sin(orbit.tilt), Math.cos(orbit.tilt)];
  let { far } = orbit;
  const angle = () =>
    Math.atan2(s * far + LOOK, c * far) - Math.atan2(s * far + LOOK - high, c * far);
  while (angle() > room * WIDE * RAD) far *= 1.02;
  return { ...orbit, far };
}

/** The same view from further away, until something `high` at its point ends below `up`: 0 is the middle of the picture, 1 its upper edge. */
export function lowered(orbit: Orbit, up: number, high: number): Orbit {
  const [s, c] = [Math.sin(orbit.tilt), Math.cos(orbit.tilt)];
  let { far } = orbit;
  const angle = () => orbit.tilt + Math.atan2(high - LOOK - s * far, c * far);
  while (Math.tan(angle()) > up * Math.tan((WIDE * RAD) / 2)) far *= 1.02;
  return { ...orbit, far };
}

/**
 * The same view, turned so that something `high` at its point is seen beside the middle of the picture: `right` and `up` from
 * there, 1 is its upper edge. A panel can so stand beside what it tells about. The eye stays where it is: a few steps aside,
 * another house could hide the place.
 */
export function aside(orbit: Orbit, right: number, up: number, high = LOOK * 2): Orbit {
  const tall = Math.tan((WIDE * RAD) / 2);
  const [s, c] = [right * tall, up * tall];
  const long = Math.hypot(1, s, c) / Math.hypot(1, c);
  // From the old point back to the eye.
  const back = Math.cos(orbit.tilt) * orbit.far;
  const over = Math.sin(orbit.tilt) * orbit.far;
  const down = Math.atan2(over + LOOK - high / 2, back);
  const tilt = clamp(Math.atan(c) + Math.asin(clamp(long * Math.sin(down), [-1, 1])), LIMITS.tilt);
  const turn = orbit.turn - Math.atan2(s, Math.cos(tilt) + c * Math.sin(tilt));
  // From the eye to where the new view meets the ground.
  const ahead = over / Math.tan(tilt);
  return kept({
    x: orbit.x - Math.sin(orbit.turn) * back + Math.sin(turn) * ahead,
    z: orbit.z + Math.cos(orbit.turn) * back - Math.cos(turn) * ahead,
    turn,
    tilt,
    far: over / Math.sin(tilt),
  });
}

/** A free part of the picture: its middle, to the right and up from that of the picture, 1 is its upper edge, and its share of the height. */
export interface Free {
  right: number;
  up: number;
  room: number;
}

/** A view of something `high`, with all of it in the free part. On the smallest screens a part of it has to be enough. */
export const besidePanel = (orbit: Orbit, { right, up, room }: Free, high?: number): Orbit =>
  // A slope moves it up or down a little.
  aside(fitted(orbit, Math.max(room * 0.85, 0.12), high), right, up, high);

export const zoomed = (orbit: Orbit, times: number): Orbit =>
  kept({ ...orbit, far: orbit.far * times });

/** Where the eye is, and the point it looks at. */
export function eyeOf(orbit: Orbit, heights: Heights): { eye: Vec; to: Vec } {
  const to: Vec = [orbit.x, heights(orbit.x, orbit.z) + LOOK, orbit.z];
  const flat = Math.cos(orbit.tilt) * orbit.far;
  const x = orbit.x - Math.sin(orbit.turn) * flat;
  const z = orbit.z + Math.cos(orbit.turn) * flat;
  const y = Math.max(to[1] + Math.sin(orbit.tilt) * orbit.far, heights(x, z) + CLEAR);
  return { eye: [x, y, z], to };
}

/** Glides from one view to another. `share` is the part of the way for this picture. */
export function glided(from: Orbit, to: Orbit, share: number): Orbit {
  const mix = (a: number, b: number) => a + (b - a) * share;
  return {
    x: mix(from.x, to.x),
    z: mix(from.z, to.z),
    turn: mix(from.turn, to.turn),
    tilt: mix(from.tilt, to.tilt),
    // Twice as near feels as far as twice as distant.
    far: Math.exp(mix(Math.log(from.far), Math.log(to.far))),
  };
}

export const isNear = (a: Orbit, b: Orbit) =>
  Math.hypot(a.x - b.x, a.z - b.z) < a.far * 2e-4 &&
  Math.abs(a.turn - b.turn) < 2e-4 &&
  Math.abs(a.tilt - b.tilt) < 2e-4 &&
  Math.abs(a.far / b.far - 1) < 5e-4;

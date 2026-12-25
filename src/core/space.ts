// Small tools for places and directions in 3D. Metres, x to the east, y up, z to the south.
// A heading is an angle around y: 0 looks along +z, and a quarter turn looks along +x. A figure that faces +z looks in
// its heading when it is turned by that angle. The camera counts from north towards east: see `turnOf`.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const mix = (from: number, to: number, at: number) => from + (to - from) * at;
export const mixVec = (from: Vec3, to: Vec3, at: number): Vec3 => ({
  x: mix(from.x, to.x, at),
  y: mix(from.y, to.y, at),
  z: mix(from.z, to.z, at),
});
export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export const direction = (heading: number): Vec3 => ({
  x: Math.sin(heading),
  y: 0,
  z: Math.cos(heading),
});

/** The shortest way from one angle to another, between minus and plus half a turn. */
export function turnBetween(from: number, to: number) {
  const turn = (to - from) % (Math.PI * 2);
  if (turn > Math.PI) return turn - Math.PI * 2;
  if (turn < -Math.PI) return turn + Math.PI * 2;
  return turn;
}
export const mixAngle = (from: number, to: number, at: number) => from + turnBetween(from, to) * at;

/** From a heading to a direction of view, from north towards east, and back. */
export const turnOf = (heading: number) => Math.PI - heading;

/** A movement from 0 to 1 that begins and ends slowly. */
export const soft = (part: number) => {
  const t = clamp(part, 0, 1);
  return t * t * (3 - 2 * t);
};

/** How much of the way to cover in this step, so that the result does not depend on the frame rate. */
export const ease = (perSecond: number, seconds: number) => 1 - Math.exp(-perSecond * seconds);

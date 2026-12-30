// A view can be part of the address of the page, so it can be shared, measured and compared:
//   #orbit=x,z,turn,tilt,far      #fly=x,z,turn,tilt      #eye=x,y,z,turn,tilt,wide,lean
// `#walk=` was the name of `#fly=`. Links that people have shared go on working.
// Metres and degrees. `lean` may be left out.

import type { Eye } from "../core/camera-fit.ts";
import type { Point } from "../core/shapes.ts";
import type { Orbit, Vec } from "./orbit.ts";

const RAD = Math.PI / 180;

export type Asked =
  | { orbit: Orbit }
  | { fly: Point; turn: number; tilt: number }
  | { eye: Vec; turn: number; tilt: number; wide: number; lean: number };

type Seven = [number, number, number, number, number, number, number?];

export function readAddress(hash: string): Asked | undefined {
  const words = new URLSearchParams(hash.replace(/^#/, ""));
  const numbers = (name: string, count: number) => {
    const list = words.get(name)?.split(",").map(Number);
    return list?.length === count && list.every(Number.isFinite) ? list : undefined;
  };
  const orbit = numbers("orbit", 5);
  if (orbit) {
    const [x, z, turn, tilt, far] = orbit as [number, number, number, number, number];
    return { orbit: { x, z, turn: turn * RAD, tilt: tilt * RAD, far } };
  }
  const fly = numbers("fly", 4) ?? numbers("walk", 4);
  if (fly) {
    const [x, z, turn, tilt] = fly as [number, number, number, number];
    return { fly: [x, z], turn: turn * RAD, tilt: tilt * RAD };
  }
  const eye = numbers("eye", 6) ?? numbers("eye", 7);
  if (eye) {
    const [x, y, z, turn, tilt, wide, lean = 0] = eye as Seven;
    return { eye: [x, y, z], turn: turn * RAD, tilt: tilt * RAD, wide, lean: lean * RAD };
  }
  return undefined;
}

export const writeOrbit = ({ x, z, turn, tilt, far }: Orbit) =>
  `#orbit=${[x, z, (((turn / RAD) % 360) + 360) % 360, tilt / RAD, far]
    .map((value) => value.toFixed(1))
    .join(",")}`;

/** The view of a photograph: `tall` is the height of the picture as a share of its width. */
export const eyeAddress = ({ x, y, z, turn, tilt, lean, lens }: Eye, tall: number) =>
  `eye=${[x, y, z, turn / RAD, tilt / RAD, (2 * Math.atan(tall / 2 / lens)) / RAD, lean / RAD]
    .map((value) => value.toFixed(3))
    .join(",")}`;

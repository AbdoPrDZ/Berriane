// The opening flight and the best views of the town, for the page. They are written by hand in data/views.json.

import { WIDE, type Vec } from "../../ui/src/camera/orbit.ts";
import { poseOf } from "../../ui/src/camera/pose.ts";
import type { Ground } from "../../ui/src/core/ground.ts";
import { turnBetween } from "../../ui/src/core/space.ts";
import type { ViewList, Views } from "../../ui/src/data/schemas.ts";

const RAD = Math.PI / 180;
const round = (value: number, step = 100) => Math.round(value * step) / step;
/** Fine enough that nobody sees where the flight ends and the visitor goes on. */
const FINE = 100_000;

const orbitOf = ({ at: [x, z], turn, tilt, far, high }: ViewList["opening"]["end"] | Above) => ({
  x,
  z,
  turn: round(turn * RAD, FINE),
  tilt: round(tilt * RAD, FINE),
  far,
  ...(high !== undefined && { high }),
});
type Above = Extract<ViewList["best"][number], { above: unknown }>["above"];

export function makeViews({ opening, best }: ViewList, ground: Ground): Views {
  const land = (x: number, z: number) => ground.at(x, z);
  const end = orbitOf(opening.end);
  const last = poseOf(end, WIDE, land);
  const stops = opening.stops.map(({ time, at, high, to, toHigh }) => {
    const eye: Vec = [at[0], land(...at) + high, at[1]];
    const way = [to[0] - eye[0], land(...to) + toHigh - eye[1], to[1] - eye[2]] as const;
    return {
      time,
      eye,
      turn: Math.atan2(way[0], -way[2]),
      tilt: -Math.atan2(way[1], Math.hypot(way[0], way[2])),
    };
  });
  stops.push({ time: opening.end.time, eye: last.eye, turn: last.turn, tilt: last.tilt });
  // From the end back, each time the shorter way round, so the last direction is the one of the view.
  for (let i = stops.length - 2; i >= 0; i--)
    stops[i]!.turn = stops[i + 1]!.turn + turnBetween(stops[i + 1]!.turn, stops[i]!.turn);
  return {
    opening: {
      stops: stops.map(({ time, eye, turn, tilt }) => ({
        time,
        eye: eye.map((value) => round(value, FINE)) as Vec,
        turn: round(turn, FINE),
        tilt: round(tilt, FINE),
      })),
      end,
      wait: opening.wait,
      names: opening.names,
    },
    best: best.map((one) => ({
      id: one.id,
      ...("above" in one && { above: orbitOf(one.above) }),
      ...("stand" in one && {
        stand: [
          ...one.stand.at,
          round(one.stand.turn * RAD, 1000),
          round(one.stand.tilt * RAD, 1000),
        ] as [number, number, number, number],
      }),
    })),
  };
}

// The plan of the town that lies under both maps: the small one in the town, and the one for choosing a place.

import type { Ground } from "../core/ground.ts";
import type { Point } from "../core/shapes.ts";
import type { StreetFile } from "../data/schemas.ts";

/** Points of the plan for one metre, and metres from its middle to its edges. */
export const SCALE = 0.5;
export const REACH = { x0: -1900, z0: -1500, x1: 2500, z1: 1700 };

export const COLOURS = {
  land: "#e9dabd",
  grove: "#a9b27c",
  town: "#d8bd92",
  open: "#e6d2ab",
  wadi: "#d5c39d",
  street: "#fff8ea",
  main: "#ffffff",
  mark: "#8c3b1f",
  chosen: "#1f5f8b",
  you: "#b3261e",
};

let plan: HTMLCanvasElement | undefined;
/** The whole town, drawn once. */
export function planOf(
  ground: Ground,
  { ring, open, wadis, streets }: StreetFile,
): HTMLCanvasElement {
  if (plan) return plan;
  plan = document.createElement("canvas");
  plan.width = (REACH.x1 - REACH.x0) * SCALE;
  plan.height = (REACH.z1 - REACH.z0) * SCALE;
  const to = plan.getContext("2d")!;
  to.fillStyle = COLOURS.land;
  to.fillRect(0, 0, plan.width, plan.height);
  to.scale(SCALE, SCALE);
  to.translate(-REACH.x0, -REACH.z0);
  to.lineCap = to.lineJoin = "round";
  const trace = (points: readonly Point[]) => {
    points.forEach(([x, z], i) => (i ? to.lineTo(x, z) : to.moveTo(x, z)));
  };

  to.fillStyle = COLOURS.grove;
  const { x0, z0, step, nx, nz, cells } = ground.green;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++)
      if (cells[j * nx + i]! > 90)
        to.fillRect(x0 + (i - 0.5) * step, z0 + (j - 0.5) * step, step + 1, step + 1);
  to.strokeStyle = COLOURS.wadi;
  for (const { width, line } of wadis) {
    to.lineWidth = Math.max(width, 8);
    to.beginPath();
    trace(line);
    to.stroke();
  }
  to.fillStyle = COLOURS.town;
  to.beginPath();
  trace(ring);
  to.fill();
  to.fillStyle = COLOURS.open;
  for (const { shapes } of open)
    for (const shape of shapes) {
      to.beginPath();
      shape.forEach(trace);
      to.fill("evenodd");
    }
  const wide = { main: 14, road: 9, street: 6.5, alley: 3.5, track: 3 };
  for (const kind of ["track", "alley", "street", "road", "main"] as const) {
    to.strokeStyle = kind === "main" ? COLOURS.main : COLOURS.street;
    to.globalAlpha = kind === "track" ? 0.5 : 1;
    to.beginPath();
    for (const one of streets) if (one.kind === kind) trace(one.line);
    to.lineWidth = wide[kind];
    to.stroke();
  }
  to.globalAlpha = 1;
  return plan;
}

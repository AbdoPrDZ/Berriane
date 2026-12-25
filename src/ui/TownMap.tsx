import { useEffect, useRef } from "react";
import { watch, where } from "../camera/where.ts";
import type { Point } from "../core/shapes.ts";
import type { StreetFile } from "../data/schemas.ts";
import type { Ground } from "../core/ground.ts";
import { chosenIn, usePage } from "../store/page.ts";
import { select } from "../store/select.ts";
import { useWords } from "../store/texts.ts";

/** Points of the plan for one metre, and metres from its middle to its edges. */
const SCALE = 0.5;
const REACH = { x0: -1900, z0: -1500, x1: 2500, z1: 1700 };
/** Milliseconds between two pictures of the map. */
const PAUSE = 60;
const COLOURS = {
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

/** A small map: the plan of the town, the landmarks, the visitor and where they look. North is always up. */
export function TownMap() {
  const words = useWords();
  const { land, facts, panel } = usePage();
  const page = useRef<HTMLCanvasElement>(null);
  const chosen = chosenIn(panel);

  useEffect(() => {
    if (!land) return;
    const canvas = page.current!;
    const plan = planOf(land.ground, land.streets);
    const spots = (facts?.landmarks ?? []).flatMap(({ id, at }): [string, Point][] =>
      at ? [[id, [at[0], at[2]]]] : [],
    );
    let last = -Infinity;
    let later = 0;
    const paint = () => {
      last = performance.now();
      draw(canvas, plan, spots, chosen);
    };
    const stop = watch(() => {
      clearTimeout(later);
      const wait = PAUSE - (performance.now() - last);
      if (wait <= 0) paint();
      else later = window.setTimeout(paint, wait);
    });
    const size = new ResizeObserver(paint);
    size.observe(canvas);
    return () => {
      clearTimeout(later);
      stop();
      size.disconnect();
    };
  }, [land, facts, chosen]);

  return (
    <div className="map">
      <canvas
        ref={page}
        role="img"
        aria-label={words.mapOfTown}
        onClick={({ clientX, clientY, currentTarget }) => {
          const { left, top, width } = currentTarget.getBoundingClientRect();
          const { x, z, span } = where.middle;
          const metres = span / width;
          const at: Point = [
            x + (clientX - left - width / 2) * metres,
            z + (clientY - top - width / 2) * metres,
          ];
          let [best, least]: [string | undefined, number] = [undefined, 16 * metres];
          for (const one of facts?.landmarks ?? []) {
            if (!one.at) continue;
            const far = Math.hypot(one.at[0] - at[0], one.at[2] - at[1]);
            if (far < least) [best, least] = [one.id, far];
          }
          select(best);
        }}
      />
      <b aria-hidden>{words.north}</b>
    </div>
  );
}

let plan: HTMLCanvasElement | undefined;
/** The whole town, drawn once. */
function planOf(ground: Ground, { ring, open, wadis, streets }: StreetFile): HTMLCanvasElement {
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

function draw(
  canvas: HTMLCanvasElement,
  town: HTMLCanvasElement,
  spots: readonly [string, Point][],
  chosen: string | undefined,
) {
  const side = canvas.clientWidth;
  if (!side) return;
  const sharp = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(side * sharp))
    canvas.width = canvas.height = Math.round(side * sharp);
  const to = canvas.getContext("2d")!;
  const { x, z, turn, middle } = where;
  const scale = side / middle.span;
  const [left, top] = [middle.x - middle.span / 2, middle.z - middle.span / 2];
  to.setTransform(sharp, 0, 0, sharp, 0, 0);
  to.fillStyle = COLOURS.land;
  to.fillRect(0, 0, side, side);
  to.drawImage(
    town,
    (left - REACH.x0) * SCALE,
    (top - REACH.z0) * SCALE,
    middle.span * SCALE,
    middle.span * SCALE,
    0,
    0,
    side,
    side,
  );

  for (const [id, at] of spots) {
    const [px, py] = [(at[0] - left) * scale, (at[1] - top) * scale];
    if (px < -6 || py < -6 || px > side + 6 || py > side + 6) continue;
    const isChosen = id === chosen;
    to.beginPath();
    to.arc(px, py, isChosen ? 5.5 : 3.2, 0, 7);
    to.fillStyle = isChosen ? COLOURS.chosen : COLOURS.mark;
    to.fill();
    to.lineWidth = 1.2;
    to.strokeStyle = "#fff";
    to.stroke();
  }

  // The visitor stays on the map, also when they look at it from far outside.
  const keep = (value: number) => Math.min(side - 9, Math.max(9, value));
  to.translate(keep((x - left) * scale), keep((z - top) * scale));
  to.rotate(turn);
  const glow = to.createRadialGradient(0, 0, 0, 0, 0, 44);
  glow.addColorStop(0, "rgb(179 38 30 / 0.45)");
  glow.addColorStop(1, "rgb(179 38 30 / 0)");
  to.fillStyle = glow;
  to.beginPath();
  to.moveTo(0, 0);
  to.arc(0, 0, 44, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
  to.fill();
  to.beginPath();
  to.moveTo(0, -8);
  to.lineTo(5.5, 6);
  to.lineTo(0, 3);
  to.lineTo(-5.5, 6);
  to.closePath();
  to.fillStyle = COLOURS.you;
  to.fill();
  to.lineWidth = 1.5;
  to.strokeStyle = "#fff";
  to.stroke();
}

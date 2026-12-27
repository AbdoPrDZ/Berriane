import { useEffect, useRef } from "react";
import { watch, where } from "../camera/where.ts";
import type { Point } from "../core/shapes.ts";
import { chosenIn, usePage } from "../store/page.ts";
import { select } from "../store/select.ts";
import { useWords } from "../store/texts.ts";
import { COLOURS, planOf, REACH, SCALE } from "./plan.ts";

/** Milliseconds between two pictures of the map. */
const PAUSE = 60;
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

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Matrix4, Vector3 } from "three";
import { useGiven } from "../data/given.ts";
import { usePage } from "../store/page.ts";
import { hanging, pins, type Pin } from "../store/pins.ts";
import { useTexts } from "../store/texts.ts";
import { useView } from "../store/view.ts";

/** Points between two names, and how much more a name needs to come back, so that it does not flicker. */
const ROOM = 4;
const MORE = 10;
/** What stands before the names. */
const BARS = ".top .bar, .hint, .low > *, .panel, .nearby, .preview";

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Puts the names and marks of the page where their places are in the picture. */
export function Pins() {
  const redraw = useThree(({ invalidate }) => invalidate);
  const picture = useThree(({ gl }) => gl.domElement);
  const last = useRef({ view: new Matrix4(), turn: -1, wide: 0, high: 0 });
  /** What is shown, and how large it is. Asking the page for a size is slow. */
  const known = useRef(new WeakMap<HTMLElement, { wide: number; high: number; shown: boolean }>());

  /** Where the bars and panels of the page are. */
  const bars = useRef<Box[]>(undefined);

  useEffect(() => {
    // The page draws itself anew first.
    let later = 0;
    const look = () => {
      cancelAnimationFrame(later);
      later = requestAnimationFrame(() => {
        bars.current = undefined;
        hanging.turn++;
        redraw();
      });
    };
    const stops = [usePage, useView, useTexts, useGiven].map((store) => store.subscribe(look));
    return () => {
      cancelAnimationFrame(later);
      for (const stop of stops) stop();
    };
  }, [redraw]);
  useEffect(() => {
    Object.assign(hanging, { redraw, picture });
    // Letters that arrive later have other widths.
    const measure = () => {
      known.current = new WeakMap();
      bars.current = undefined;
      hanging.turn++;
      redraw();
    };
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      Object.assign(hanging, { redraw: () => {}, picture: undefined });
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [redraw, picture]);

  // After the camera was moved.
  useFrame(({ camera, size }) => {
    if (pins.size === 0) return;
    camera.updateMatrixWorld();
    const view = spare.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const before = last.current;
    if (
      before.turn === hanging.turn &&
      before.wide === size.width &&
      before.high === size.height &&
      before.view.equals(view)
    )
      return;
    if (before.wide !== size.width || before.high !== size.height) bars.current = undefined;
    before.view.copy(view);
    Object.assign(before, { turn: hanging.turn, wide: size.width, high: size.height });

    bars.current ??= [...document.querySelectorAll(BARS)].map((bar) => {
      const { left, right, top, bottom } = bar.getBoundingClientRect();
      return { x0: left, x1: right, y0: top, y1: bottom };
    });
    const taken = [...bars.current];
    for (const pin of [...pins].sort((a, b) => a.rank - b.rank)) {
      const one = known.current.get(pin.element) ?? measured(pin.element);
      known.current.set(pin.element, one);
      const at = place.set(...pin.at).applyMatrix4(view);
      const x = Math.round((at.x * 0.5 + 0.5) * size.width);
      let y = Math.round((0.5 - at.y * 0.5) * size.height);
      const inside = at.z < 1 && at.z > -1 && x > 0 && y > 0 && x < size.width && y < size.height;
      if (pin.rank === -1)
        for (const mark of taken.slice(bars.current.length).sort((a, b) => b.y0 - a.y0))
          if (crosses(boxOf(one, x, y, ROOM), mark)) y = mark.y0 - ROOM;
      const box = boxOf(one, x, y, one.shown ? ROOM : ROOM + MORE);
      const free = pin.rank < 0 || !taken.some((other) => crosses(box, other));
      if (inside && free) {
        taken.push(boxOf(one, x, y, 0));
        pin.element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      }
      show(pin, one, inside && free);
    }
  }, -1);
  return null;
}

const spare = new Matrix4();
const place = new Vector3();

const measured = ({ offsetWidth, offsetHeight }: HTMLElement) => ({
  wide: offsetWidth,
  high: offsetHeight,
  shown: false,
});

/** It hangs above its place. */
const boxOf = (
  { wide, high }: { wide: number; high: number },
  x: number,
  y: number,
  room: number,
) => ({
  x0: x - wide / 2 - room,
  x1: x + wide / 2 + room,
  y0: y - high - room,
  y1: y + room,
});
const crosses = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

function show({ element }: Pin, one: { shown: boolean }, shown: boolean) {
  if (one.shown === shown && element.style.visibility) return;
  one.shown = shown;
  // What cannot be seen cannot be reached with the keyboard either.
  element.style.visibility = shown ? "visible" : "hidden";
}

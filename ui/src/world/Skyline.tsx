import { useFrame, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { Horizon } from "../core/horizon.ts";
import { inBackground } from "../data/background.ts";
import { givenModels } from "../data/given.ts";
import { FILES } from "../data/load.ts";
import { hidden } from "./hidden.ts";

/** Metres the visitor may move before it is worked out again. The houses are taken a little smaller than they are for this. */
const MOVED = 0.5;
/** The same for somebody who flies so fast that they pass this in a few pictures. */
const FAST = { moved: 2, speed: 12 };

/** Keeps `hidden` right for the place of the camera. */
export function Skyline() {
  const redraw = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    let left = false;
    givenModels
      .then((models) => inBackground("roofs", { files: FILES, models }))
      .then(
        (roofs) => {
          if (left) return;
          hidden.horizon = new Horizon(roofs);
          last.x = NaN;
          redraw();
        },
        // Everything is drawn then.
        (error: unknown) => console.warn(error),
      );
    return () => {
      left = true;
      hidden.horizon = undefined;
      hidden.turn++;
    };
  }, [redraw]);
  // After the visitor has moved, before anything decides whether it is drawn.
  useFrame(({ camera }, time) => {
    const { horizon } = hidden;
    if (!horizon) return;
    const { x, y, z } = camera.position;
    const speed = Math.hypot(x - now.x, y - now.y, z - now.z) / Math.max(time, 1e-3);
    Object.assign(now, { x, y, z });
    const far = Math.hypot(x - last.x, y - last.y, z - last.z);
    if (far < (speed > FAST.speed ? FAST.moved : MOVED)) return;
    Object.assign(last, { x, y, z });
    horizon.look(x, y, z);
    hidden.turn++;
  }, -1.5);
  return null;
}
/** The places where it was worked out, and where the camera was in the last picture. */
const last = { x: NaN, y: NaN, z: NaN };
const now = { x: NaN, y: NaN, z: NaN };

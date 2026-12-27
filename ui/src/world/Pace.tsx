import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Quaternion, Vector3 } from "three";
import { progress, soon } from "../store/progress.ts";
import { useSettings } from "../store/settings.ts";
import { createSharpness, usualTime } from "./sharpness.ts";

export const pace = {
  /** Whether something moves at the moment. Then fewer points are drawn, and edges are smoothed in a simpler way. */
  moves: false,
  /** Whether the graphics card can draw everything. */
  ready: false,
  /** Draws one picture of the town, as the finishing step does it. */
  draw: () => {},
};

/** Milliseconds for one picture. Below this the computer can do more than the level "base". */
const EASY = 4;
/** Pictures that are looked at together. */
const TOGETHER = 20;
/** Milliseconds without a new picture until the town counts as standing still. */
const STILL = 160;
/** Points for each point of the page: on the densest screens, where more would hardly be seen, and on the level "base" while pictures follow each other. */
const POINTS = { most: 2, base: 1.25 };

/**
 * Finds out how fast the computer is, and keeps the picture moving. While something moves, a slow computer draws fewer
 * points, and one with a dense screen, too. As soon as everything stands still, one picture with all points follows.
 */
export function Pace({ ready }: { ready: boolean }) {
  const { gl, setDpr, invalidate } = useThree();
  const level = useSettings((settings) => settings.level);
  const measured = useRef(false);
  const times = useRef<number[]>([]);
  const sharpness = useRef(createSharpness());
  const rests = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Nothing has moved for a while, so there is time for a picture with all points. */
  const stands = useRef(false);
  const last = useRef({ at: new Vector3(Infinity), turn: new Quaternion() });

  useEffect(() => {
    times.current.length = 0;
    sharpness.current = createSharpness();
    invalidate();
    return () => clearTimeout(rests.current);
  }, [level, invalidate]);

  // Draws the same picture a few times and waits for the graphics card.
  useEffect(() => {
    if (!ready || measured.current) return;
    let gone = false;
    const measure = () => {
      if (gone) return;
      measured.current = true;
      const to = gl.getContext();
      const point = new Uint8Array(4);
      const draw = (count: number) => {
        const begun = performance.now();
        for (let i = 0; i < count; i++) pace.draw();
        to.readPixels(0, 0, 1, 1, to.RGBA, to.UNSIGNED_BYTE, point);
        return (performance.now() - begun) / count;
      };
      draw(1);
      const time = draw(4);
      const { levelChosen, setLevel } = useSettings.getState();
      if (time < EASY && !levelChosen) setLevel("high", false);
      else {
        // Pictures that move are drawn in a simpler way, so only these say how many points there may be.
        pace.moves = true;
        draw(1);
        sharpness.current.begin(draw(4));
        pace.moves = false;
      }
      progress.speed.happens();
      invalidate();
    };
    // An empty land would say little about the town.
    void soon(progress.town.happened).then(() => setTimeout(measure, 100));
    return () => {
      gone = true;
    };
  }, [ready, gl, invalidate]);

  // Runs before a picture is drawn, so a change of the size never shows an empty one.
  useFrame(({ camera }, time) => {
    const list = times.current;
    // A pause is not a slow picture.
    if (time > 0.25) {
      list.length = 0;
      pace.moves = false;
      sharpness.current.rested();
    } else if (list.push(time * 1000) === TOGETHER) {
      sharpness.current.next(usualTime(list));
      list.length = 0;
    }
    // One or two pictures, for example after a change of the light or of the points themselves, are no movement.
    if (list.length > 4) pace.moves = true;

    const { at, turn } = last.current;
    if (pace.moves || !at.equals(camera.position) || !turn.equals(camera.quaternion))
      stands.current = false;
    at.copy(camera.position);
    turn.copy(camera.quaternion);
    const most = Math.min(devicePixelRatio, POINTS.most);
    const full = level === "high" || stands.current ? most : Math.min(most, POINTS.base);
    const dpr = full * (pace.moves ? sharpness.current.share : 1);
    // The library sets its own number again whenever the page around the canvas changes, so the present one is asked for.
    if (Math.abs(dpr - gl.getPixelRatio()) > 0.004) setDpr(dpr);

    clearTimeout(rests.current);
    if (pace.moves || full < most)
      rests.current = setTimeout(() => {
        pace.moves = false;
        // Until the speed is measured, all pictures have the same size.
        stands.current = measured.current;
        list.length = 0;
        invalidate();
      }, STILL);
  }, -3);
  return null;
}

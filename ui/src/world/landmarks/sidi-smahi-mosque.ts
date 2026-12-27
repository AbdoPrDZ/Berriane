// The Sidi-Smahi mosque: a plain building with its true outline and place. No picture shows its front, so nothing is
// added that nobody has seen. A text names a minaret; there is only a mark for it.

import type { Point } from "../../core/shapes.ts";
import { flatRoof } from "../shapes/building.ts";
import { colour, type Paint } from "../shapes/builder.ts";
import { door } from "../shapes/joinery.ts";
import { straight, wall, type Opening } from "../shapes/masonry.ts";
import type { Make } from "./landmark.ts";

const LIME: Paint = { colour: colour("#ded2bd"), layer: "render", worn: 0.35 };
const FOOT: Paint = { colour: colour("#c0ab90"), layer: "render", worn: 0.5 };
const ROOF: Paint = { colour: colour("#e8e0cf"), layer: "worn", worn: 0.2 };
const DOOR: Paint = { colour: colour("#6b5a49"), layer: "wood" };

export const sidiSmahi: Make = (ground, sites) => {
  const ring = sites["sidi-smahi-mosque"]![0]!.shape[0]!;
  const land = (x: number, z: number) => ground.at(x, z);
  const high = Math.max(...ring.map((p) => land(...p)));
  const top = high + 4.9;
  // The longer side towards the street in the east.
  const sides = ring.map((a, i) => straight(a, ring[(i + 1) % ring.length]!, top, land));
  const street = sides
    .map((face, i) => ({ face, i }))
    .filter(({ face }) => face.front(0, 0)[0] > 0.5)
    .toSorted((a, b) => b.face.long - a.face.long)[0]!;
  const entrance: Opening = {
    at: street.face.long * 0.62,
    wide: 1.3,
    low: street.face.foot(street.face.long * 0.62) + 0.12,
    high: street.face.foot(street.face.long * 0.62) + 2.35,
    deep: 0.25,
  };
  const middle: Point = [
    ring.reduce((sum, p) => sum + p[0], 0) / ring.length,
    ring.reduce((sum, p) => sum + p[1], 0) / ring.length,
  ];
  return {
    draw(to, detail) {
      sides.forEach((face, i) => {
        const own = i === street.i && detail < 2 ? [entrance] : [];
        wall(
          to,
          face,
          [
            { to: (s) => face.foot(s) + 0.9, paint: FOOT },
            { to: top, paint: LIME },
          ],
          own,
          detail,
        );
        if (own.length) door(to, face, entrance, DOOR, detail, { leaves: 2 });
      });
      flatRoof(to, ring, top - 0.7, top, { wall: LIME, floor: ROOF }, 0.3);
    },
    barriers: [{ ring, low: high - 5, high: top }],
    marks: [
      { at: street.face.at(entrance.at, entrance.high + 0.5, 0.1), about: 0 },
      { at: [middle[0], top + 1.2, middle[1]], about: 1 },
    ],
    // From the street beside the cemetery wall.
    views: [
      {
        eye: [-34, land(-34, -223) + 1.7, -223],
        to: [middle[0], high + 2.4, middle[1]],
      },
    ],
  };
};

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NOTHING } from "../../ui/src/camera/keys.ts";
import { Mover } from "../../ui/src/camera/move.ts";
import { endingIn, Flight } from "../../ui/src/camera/opening.ts";
import { lowered, WIDE, type Vec } from "../../ui/src/camera/orbit.ts";
import { poseOf, type Pose } from "../../ui/src/camera/pose.ts";
import { build, groundHeights, shadeTrees, type Heights } from "../../ui/src/core/shade.ts";
import { PALMS } from "../../ui/src/core/plants.ts";
import { landmarkFile, viewFile, viewList } from "../../ui/src/data/schemas.ts";
import { makeViews } from "../../scripts/geo/views.ts";
import { drawHouses } from "../../ui/src/world/architecture/ksar/draw.ts";
import { drawSimple } from "../../ui/src/world/architecture/town/simple.ts";
import { drawLandmarks } from "../../ui/src/world/landmarks/draw.ts";
import { drawGardens } from "../../ui/src/world/vegetation/gardens.ts";
import { ground, grove, houses, outside, town } from "../support/town.ts";

const json = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));
const views = viewFile.parse(json("ui/public/assets/views.json"));
const { landmarks } = landmarkFile.parse(json("ui/public/assets/landmarks.json"));
const land = (x: number, z: number) => ground.at(x, z);

/** The highest thing at each square metre of the whole valley: ground, houses, landmarks, garden walls and crowns. */
function everything(): Heights {
  const heights = groundHeights({ x0: -1000, z0: -1500, step: 1, nx: 2600, nz: 2300 }, land);
  const add = ({ position, index }: { position: ArrayLike<number>; index: ArrayLike<number> }) =>
    build(heights, position, index);
  add(drawHouses([...houses.keys()], houses, town.designs, land, 2, town.given));
  add(drawSimple([...outside.keys()], outside));
  for (const { shapes } of drawLandmarks(town)) add(shapes[0]!);
  for (const { shape } of drawGardens(grove, land)) add(shape);
  shadeTrees(
    heights,
    grove.plants.map(({ at, tall, kind }) => ({
      at,
      top: land(...at) + tall + (kind < PALMS ? 2.5 : 0.5),
      wide: kind < PALMS ? 3.5 : tall * 0.5,
    })),
  );
  return heights;
}
const { frame, tops } = everything();
/** Metres from the eye down to the highest thing within `around` metres. */
function room([x, y, z]: Vec, around: number): number {
  let top = -Infinity;
  for (let j = Math.floor(z - around - frame.z0); j <= z + around - frame.z0; j++)
    for (let i = Math.floor(x - around - frame.x0); i <= x + around - frame.x0; i++)
      top = Math.max(top, tops[j * frame.nx + i] ?? -Infinity);
  return y - top;
}

/** How far up something may reach on small screens, below the bars: a large phone, a small one, and one on its side. */
const PHONES = [0.42, 0.25, 0.2];
/** The flight on a wide screen and on those. */
const flights = [
  views.opening,
  ...PHONES.map((up) =>
    endingIn(views.opening, lowered(views.opening.end, up, views.opening.end.high!), land),
  ),
];

describe("the opening flight", () => {
  const flight = () => new Flight(views.opening);

  it("is made from the list", () => {
    expect(views).toEqual(makeViews(viewList.parse(json("data/views.json")), ground));
  });

  // The light changes nothing that stands in the way, so this holds for all four hours.
  it.each(flights)("never comes near a wall, a crown or the ground", (opening) => {
    const flight = new Flight(opening);
    let least = Infinity;
    for (let time = 0; time <= flight.long; time += 0.05)
      least = Math.min(least, room(flight.at(time).eye, 5));
    expect(least).toBeGreaterThan(3);
  });

  it.each(flights)("moves softly", (opening) => {
    const one = new Flight(opening);
    const step = 1 / 60;
    const eyes = [...Array(Math.floor(one.long / step)).keys()].map((i) => one.at(i * step));
    const speed = (i: number) =>
      Math.hypot(...eyes[i]!.eye.map((v, k) => v - eyes[i - 1]!.eye[k]!)) / step;
    for (let i = 2; i < eyes.length; i++) {
      expect(speed(i)).toBeLessThan(90);
      expect(Math.abs(speed(i) - speed(i - 1))).toBeLessThan(0.5);
      expect(Math.abs(eyes[i]!.turn - eyes[i - 1]!.turn) / step).toBeLessThan(0.3);
    }
    expect(speed(2)).toBeLessThan(1);
    expect(speed(eyes.length - 1)).toBeLessThan(1);
  });

  it.each(flights)("ends exactly in the view the visitor goes on from", (opening) => {
    const flight = new Flight(opening);
    const [last, view] = [flight.at(flight.long), poseOf(flight.end, WIDE, land)];
    last.eye.forEach((value, i) => expect(value).toBeCloseTo(view.eye[i]!, 3));
    expect(last.turn).toBeCloseTo(view.turn, 4);
    expect(last.tilt).toBeCloseTo(view.tilt, 4);
  });

  it("waits before the town until its light is there", () => {
    const one = flight();
    for (let i = 0; i < 60 * 60; i++) one.step(1 / 60, false);
    expect(one.gone).toBeLessThanOrEqual(views.opening.wait);
    expect(one.gone).toBeGreaterThan(views.opening.wait - 1);
    for (let i = 0; i < 60 * 60 && !one.isOver; i++) one.step(1 / 60, true);
    expect(one.isOver).toBe(true);
  });

  it("can be left out at any moment, and with any wish to move", () => {
    const { end, long } = flight();
    const view = poseOf(end, WIDE, land);
    const ways: ((mover: Mover) => void)[] = [
      (mover) => mover.skip(),
      (mover) => mover.drag(3, 0),
      (mover) => mover.zoom(1.1),
      (mover) => void mover.step(1 / 60, { ...NOTHING, turn: 1 }),
    ];
    for (let time = 0; time < long; time += 3.7)
      for (const leave of ways) {
        const mover = new Mover(ground);
        mover.play(flight());
        for (let gone = 0; gone < time; gone += 0.05) mover.step(0.05, NOTHING);
        expect(mover.opening).toBeDefined();
        leave(mover);
        expect(mover.opening).toBeUndefined();
        mover.step(0, NOTHING);
        expect(Math.hypot(...mover.pose.eye.map((v, i) => v - view.eye[i]!))).toBeLessThan(5);
      }
  });

  it("names landmarks that exist, one after the other", () => {
    let before = 0;
    for (const { landmark, from, until } of views.opening.names) {
      expect(landmarks.some(({ id }) => id === landmark)).toBe(true);
      expect(from).toBeGreaterThanOrEqual(before);
      expect(until).toBeGreaterThan(from);
      before = until;
    }
  });
});

describe("the views", () => {
  const above = [
    ...landmarks.flatMap(({ id, above }) => (above ? [{ id, view: above }] : [])),
    ...views.best.flatMap(({ id, above }) => (above ? [{ id, view: above }] : [])),
    ...views.best.flatMap(({ id, above }) =>
      above?.high ? PHONES.map((up) => ({ id, view: lowered(above, up, above.high!) })) : [],
    ),
  ];

  it("stand in the open", () => {
    for (const { id, view } of above)
      expect(room(poseOf(view, WIDE, land).eye, 0.5), id).toBeGreaterThan(1);
  });

  it("are reached without flying through anything", () => {
    const poses: [string, Pose][] = above.map(({ id, view }) => [id, poseOf(view, WIDE, land)]);
    const bad: string[] = [];
    for (const [i, { id, view }] of above.entries())
      for (const [to] of poses.filter((_, k) => k !== i)) {
        const mover = new Mover(ground);
        mover.show(view, true);
        mover.show(above.find((one) => one.id === to)!.view);
        let least = Infinity;
        for (let k = 0; k < 60 && mover.step(1 / 20, NOTHING); k++)
          least = Math.min(least, room(mover.pose.eye, 0));
        if (least < 0.5) bad.push(`${id} to ${to}: ${least.toFixed(1)}`);
      }
    expect(bad).toEqual([]);
  });
});

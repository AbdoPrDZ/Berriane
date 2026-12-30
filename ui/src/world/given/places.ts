// Which houses the models that people gave take the place of, and how such a model is drawn. It works in the background.

import type { Given } from "../../core/given.ts";
import type { Quarter } from "../../core/houses.ts";
import { proofOfHouse } from "../../core/proof.ts";
import { areaOf, inside, type Point } from "../../core/shapes.ts";
import type { Model } from "../../data/published.ts";
import type { Landmark } from "../../data/schemas.ts";
import { houseOf } from "../../data/spot.ts";
import { planOf } from "../architecture/town/rules.ts";
import { drawGiven } from "../architecture/ksar/given.ts";
import { Builder, type Paint, type Place, type Solid } from "../shapes/builder.ts";
import type { Town } from "../town.ts";

/** A model and the houses whose place it takes: those of the ksar are counted first, then those outside. */
export interface Placed {
  model: Model;
  houses: number[];
  /** Where its mark hangs. */
  top: Place;
}
/** Why a model has no place. */
export type NoPlace = "landmark" | "house" | "occupied";

/**
 * Finds the houses of every model. Of two that meet the first one stays. On the ground of a landmark nothing is given, whatever
 * the server says: its own model is made with sources.
 */
export function placesOf(
  models: readonly Model[],
  { houses, sites, ground, given }: Town,
  outside: readonly Quarter[],
  landmarks: readonly Landmark[],
): { placed: Placed[]; left: { id: string; why: NoPlace }[] } {
  const known = { landmarks, sites, houses: [...houses, ...outside], ground };
  const taken = new Set<number>(given.keys());
  const placed: Placed[] = [];
  const left: { id: string; why: NoPlace }[] = [];
  for (const model of models) {
    const found = model.buildings.map((at) => houseOf(at, known));
    const own = [...new Set(found.filter((one) => typeof one === "number"))];
    const why = found.includes("landmark")
      ? "landmark"
      : own.length === 0
        ? "house"
        : own.some((one) => taken.has(one))
          ? "occupied"
          : undefined;
    if (why) {
      left.push({ id: model.id, why });
      continue;
    }
    for (const one of own) taken.add(one);
    const [x, z] = model.at;
    placed.push({ model, houses: own, top: [x, ground.at(x, z) + model.high, z] });
  }
  return { placed, left };
}

export interface DrawnModel {
  shape: Solid;
  /** The highest corner over each of its houses, in metres above the sea. */
  tops: number[];
}

/** One form of a model on its place, with the walls of its neighbours that the ordinary house had covered. */
export function drawModel(
  shape: Given,
  own: readonly number[],
  { houses, designs, ground }: Town,
  outside: readonly Quarter[],
  /** Houses that other models have taken. Their walls are part of those models. */
  gone: ReadonlySet<number> = new Set(),
): DrawnModel {
  const land = (x: number, z: number) => ground.at(x, z);
  const to = new Builder();
  to.proof = "given";
  const [x, z] = shape.at;
  const foot = land(x, z);
  const corners: Place[] = [];
  let top = -Infinity;
  for (let i = 0; i < shape.places.length; i += 3) {
    const [east, up, south] = [0, 1, 2].map((k) => shape.places[i + k]! * shape.step) as Place;
    corners.push([x + east, foot + up, z + south]);
    top = Math.max(top, foot + up);
  }
  // Everything that was sent, also what is only drawn from close by in the models of the project.
  drawGiven(to, { ...shape, always: shape.index.length }, { top }, land, 0);

  const isOwn = new Set(own);
  for (const number of own) {
    const inKsar = number < houses.length;
    const [all, first] = inKsar ? [houses, 0] : [outside, houses.length];
    const house = all[number - first]!;
    house.ring.forEach((a, i) => {
      const next = house.beside[i]!;
      if (next < 0 || isOwn.has(next + first) || gone.has(next + first)) return;
      const b = house.ring[(i + 1) % house.ring.length]!;
      const other = all[next]!;
      const wall: Paint = inKsar
        ? { colour: designs[next]!.wall, layer: "render", worn: designs[next]!.worn }
        : { colour: planOf(outside[next]!, outside).wall, layer: "worn", worn: 0.3 };
      to.proof = proofOfHouse(other);
      // The neighbour looks the other way.
      to.upright(b, a, other.foot, Math.min(other.top, house.top), wall, {
        foot: other.floor,
        tall: other.top - other.floor,
      });
    });
  }
  return {
    shape: to.finish(),
    tops: own.map((number) => {
      const { ring } = number < houses.length ? houses[number]! : outside[number - houses.length]!;
      return topOver(ring, corners) ?? top;
    }),
  };
}

/** A little inside, because walls between two houses belong to both. */
function topOver(ring: Point[], corners: readonly Place[]): number | undefined {
  const middle = ring.reduce(
    ([x, z], p) => [x + p[0] / ring.length, z + p[1] / ring.length],
    [0, 0],
  );
  const share = Math.min(0.12, 0.5 / Math.sqrt(Math.max(1, areaOf(ring))));
  let top: number | undefined;
  for (const [x, y, z] of corners) {
    const p: Point = [x + (middle[0] - x) * share, z + (middle[1] - z) * share];
    if ((top === undefined || y > top) && inside(p, ring)) top = y;
  }
  return top;
}

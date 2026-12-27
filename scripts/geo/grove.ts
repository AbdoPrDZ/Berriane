// Plants the groves: palms where the satellite picture is green, in rows where the aerial view shows rows. Garden walls and
// wells follow a rule, because no map has them.

import { chanceOf } from "../../ui/src/core/chance.ts";
import {
  BUSH,
  FRUIT,
  OLIVE,
  PALMS,
  type GardenWall,
  type Grove,
  type Plant,
  type Stone,
  type Weir,
  type Well,
} from "../../ui/src/core/plants.ts";
import {
  boxOf,
  distance,
  inside,
  nearestOn,
  pointsOn,
  simplify,
  type Point,
} from "../../ui/src/core/shapes.ts";
import type { Ground } from "../../ui/src/core/ground.ts";
import type { StreetMap } from "../../ui/src/core/streets.ts";
import type { PlantRules } from "../../ui/src/data/schemas.ts";
import { Raster } from "./raster.ts";

export interface GroveInput {
  green: Raster;
  ground: Ground;
  streets: StreetMap;
  wadis: { width: number; line: Point[] }[];
  /** Outlines where nothing grows: houses, landmarks, squares. */
  built: Point[][];
  /** The outline of the ksar. Only its gardens are green. */
  ksar: Point[];
  gardens: Point[][];
  rules: PlantRules;
}

/** Metres between two palms where the grove is dense. */
const DENSE = 6.1;
/** From this green on something is planted, and from the second one on the grove is dense. */
const FROM = 0.14;
const FULL = 0.6;

/** How green a dense grove is. */
const GROVE = 0.75;

/** What a square metre holds. */
const HOLDS = { street: 1, wadi: 2, house: 3, wall: 4, work: 5 };

/** Whether a place lies in a turned rectangle, or up to `more` metres beside it. */
const rectangle = ({ at, size, turn }: { at: Point; size: Point; turn: number }) => {
  const way = (turn * Math.PI) / 180;
  const [c, s] = [Math.cos(way), Math.sin(way)];
  return ([x, z]: Point, more = 0) => {
    const [dx, dz] = [x - at[0], z - at[1]];
    return (
      Math.abs(dx * c + dz * s) < size[0] / 2 + more &&
      Math.abs(dz * c - dx * s) < size[1] / 2 + more
    );
  };
};

/** The satellite picture with the groves that it does not show. */
export function withGroves(green: Raster, groves: PlantRules["dense"]): Raster {
  const { x0, z0, step, nx, nz } = green;
  const all = new Raster(x0, z0, x0 + nx * step, z0 + nz * step, step);
  const shapes = groves.map((one) => ({ value: one.green ?? GROVE, inside: rectangle(one) }));
  const parts = [-1 / 3, 0, 1 / 3].flatMap((u) => [-1 / 3, 0, 1 / 3].map((v) => [u, v] as const));
  all.cells.set(green.cells);
  for (const { value, inside } of shapes)
    all.cells.forEach((has, i) => {
      const [x, z] = all.place(i);
      if (!inside([x, z], step)) return;
      const share = parts.filter(([u, v]) => inside([x + u * step, z + v * step])).length / 9;
      all.cells[i] = Math.max(has, value * share);
    });
  return all;
}

export function plantGrove({
  green,
  ground,
  streets,
  wadis,
  built,
  ksar,
  gardens,
  rules,
}: GroveInput): Grove {
  const chance = chanceOf(1690);
  // Only where it is green at all.
  const cells = [...green.cells.keys()].filter((i) => green.cells[i]! > FROM);
  const box = boxOf(cells.map((i) => green.place(i)));
  const map = new Raster(box.x0 - 60, box.z0 - 60, box.x1 + 60, box.z1 + 60, 1);
  const strips = rules.dense.map((one) => ({ ...one, inside: rectangle(one) }));
  /** The green between the middles of the cells. In the ksar only gardens count: elsewhere it is the shade of the alleys. */
  const greenAt = (x: number, z: number) => {
    const strip = strips.find((one) => one.inside([x, z]));
    if (strip) return strip.green ?? GROVE;
    if (inside([x, z], ksar)) return gardens.some((ring) => inside([x, z], ring)) ? 0.4 : 0;
    const u = (x - green.x0) / green.step - 0.5;
    const v = (z - green.z0) / green.step - 0.5;
    const [i, j] = [Math.floor(u), Math.floor(v)];
    if (i < 0 || j < 0 || i + 1 >= green.nx || j + 1 >= green.nz) return 0;
    const [a, b] = [u - i, v - j];
    const at = j * green.nx + i;
    return (
      (green.cells[at]! * (1 - a) + green.cells[at + 1]! * a) * (1 - b) +
      (green.cells[at + green.nx]! * (1 - a) + green.cells[at + green.nx + 1]! * a) * b
    );
  };
  const band = (line: Point[], reach: number, value: number) => {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const part = boxOf([a, b]);
      for (let z = part.z0 - reach; z <= part.z1 + reach + 1; z++)
        for (let x = part.x0 - reach; x <= part.x1 + reach + 1; x++) {
          const at = map.index(x, z);
          if (at >= 0 && nearestOn(map.place(at), a, b).far < reach) map.cells[at] = value;
        }
    }
  };
  for (const ring of built) map.fill(ring, HOLDS.house);
  for (const { line, width } of wadis) band(line, width / 2, HOLDS.wadi);
  for (const { line, width } of streets.streets) band(line, width / 2, HOLDS.street);
  /** Whether nothing else is within so many metres. */
  const isFree = ([x, z]: Point, reach: number) => {
    for (let i = 0; i < 8; i++) {
      const way = (i * Math.PI) / 4;
      if (map.at(x + Math.cos(way) * reach, z + Math.sin(way) * reach)) return false;
      if (reach > 2 && map.at(x + Math.cos(way) * reach * 0.5, z + Math.sin(way) * reach * 0.5))
        return false;
    }
    return !map.at(x, z);
  };

  const walls = gardenWalls();
  const wells = wellsIn();
  const channels = channelsIn();
  const plants = planted();
  const { weirs, stones } = inWadis();
  return { plants: [...plants, ...bushesOf(stones)], walls, wells, channels, weirs, stones };

  /** From each basin into the garden, where the water parts. */
  function channelsIn(): Point[][] {
    const channels: Point[][] = [];
    const run = (from: Point, turn: number, most: number) => {
      const line: Point[] = [from];
      for (let far = 1; far <= most; far++) {
        const p: Point = [from[0] + Math.cos(turn) * far, from[1] + Math.sin(turn) * far];
        const k = map.index(...p);
        // The first metres still lie on the ground kept free for the basin.
        if (k < 0 || (map.cells[k] && (map.cells[k] !== HOLDS.work || far > 6))) break;
        line.push(p);
      }
      if (line.length < 5) return undefined;
      return [from, line.at(-1)!];
    };
    for (const { at, turn } of wells) {
      const start: Point = [at[0] + Math.cos(turn) * 7.1, at[1] + Math.sin(turn) * 7.1];
      const main = run(start, turn, 12 + chance() * 10);
      if (!main) continue;
      const arms = [1, -1].flatMap((side) => {
        const arm = run(main[1]!, turn + side * (0.9 + chance() * 0.5), 9 + chance() * 14);
        return arm ? [arm] : [];
      });
      for (const line of [main, ...arms]) {
        band(line, 1, HOLDS.work);
        channels.push(line);
      }
    }
    return channels;
  }

  /** Low dams where the bed runs between gardens, and stones where the last flood left them. */
  function inWadis() {
    const weirs: Weir[] = [];
    const stones: Stone[] = [];
    const [fine] = ground.grids;
    const isFine = ([x, z]: Point) =>
      x > fine!.x0 + 30 &&
      z > fine!.z0 + 30 &&
      x < fine!.x0 + (fine!.nx - 1) * fine!.step - 30 &&
      z < fine!.z0 + (fine!.nz - 1) * fine!.step - 30;
    for (const { line, width } of wadis)
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        const long = distance(a, b);
        const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
        for (let far = 0; far < long; far += 1.5) {
          const [x, z] = [a[0] + u * far, a[1] + v * far];
          if (!isFine([x, z])) continue;
          const across = (by: number): Point => [x - v * by, z + u * by];
          // More of them, and larger ones, along the banks.
          const by = (chance() < 0.5 ? -1 : 1) * Math.sqrt(chance()) * (width / 2 + 0.3);
          const size = 0.18 + chance() ** 4 * 0.9;
          const at = across(by);
          if (chance() < 0.75 && streets.clear(at, 4) > 1) stones.push({ at, size });
          const isGarden = [1, -1].every(
            (side) => greenAt(...across(side * (width / 2 + 9))) > 0.3,
          );
          if (!isGarden || streets.clear([x, z], 30) < 24) continue;
          if (weirs.some((one) => distance(one.line[0], [x, z]) < 260)) continue;
          weirs.push({
            line: [across(width / 2 + 2.2), across(-width / 2 - 2.2)],
            tall: 0.9 + chance() * 0.3,
          });
        }
      }
    return { weirs, stones };
  }

  /** Bushes hold on beside the larger stones. */
  function bushesOf(stones: Stone[]): Plant[] {
    return stones
      .filter(({ size }) => size > 0.42)
      .map(({ at }) => ({
        at: [at[0] + (chance() - 0.5) * 2, at[1] + (chance() - 0.5) * 2],
        kind: BUSH,
        tall: 0.5 + chance() * 0.7,
        turn: chance() * Math.PI * 2,
      }));
  }

  function gardenWalls(): GardenWall[] {
    const walls: GardenWall[] = [];
    const tall = () => 1.3 + chance() * 0.9;
    /** Marks a wall in the map and keeps it. */
    const keep = (line: Point[]) => {
      if (line.length < 2 || distance(line[0]!, line.at(-1)!) < 5) return;
      band(line, 0.8, HOLDS.wall);
      walls.push({ line: simplify(line, 0.35), tall: tall() });
    };
    // Along both sides of every street and every wadi in the grove, with gates.
    const beside: { line: Point[]; out: number; deep: number }[] = [
      ...streets.streets
        .filter(({ kind }) => kind !== "track")
        .map(({ line, width }) => ({ line, out: width / 2 + 0.7, deep: 9 })),
      ...wadis.map(({ line, width }) => ({ line, out: width / 2 + 1.4, deep: 9 })),
    ];
    const starts: { at: Point; way: Point }[] = [];
    for (const { line, out, deep } of beside)
      for (const side of [1, -1]) {
        let run: Point[] = [];
        let gate = 25 + chance() * 40;
        let next = 10 + chance() * 25;
        const end = () => {
          keep(run);
          run = [];
        };
        for (let i = 1; i < line.length; i++) {
          const [a, b] = [line[i - 1]!, line[i]!];
          const long = distance(a, b);
          const way: Point = [
            (-(b[1] - a[1]) / long) * side || 0,
            ((b[0] - a[0]) / long) * side || 0,
          ];
          for (const [x, z] of pointsOn([a, b], 2)) {
            const at: Point = [x + way[0] * out, z + way[1] * out];
            const isGreen = greenAt(at[0] + way[0] * deep, at[1] + way[1] * deep) > 0.24;
            const free =
              !map.at(...at) &&
              !map.at(at[0] + way[0], at[1] + way[1]) &&
              streets.clear(at, 3) > 0.5;
            gate -= 2;
            next -= 2;
            if (!isGreen || !free || gate < 0) {
              end();
              if (gate < 0) gate = 30 + chance() * 45;
              continue;
            }
            run.push(at);
            if (next < 0) {
              next = 32 + chance() * 30;
              starts.push({ at, way });
            }
          }
        }
        end();
      }
    // Walls between the gardens, straight away from the street until something is in the way.
    for (const { at, way } of starts) {
      const bend = (chance() - 0.5) * 0.25;
      const to: Point = [way[0] - way[1] * bend, way[1] + way[0] * bend];
      const line: Point[] = [at];
      const most = 35 + chance() * 60;
      for (let far = 2; far < most; far += 2) {
        const p: Point = [at[0] + to[0] * far, at[1] + to[1] * far];
        if (map.at(...p) || greenAt(...p) < 0.16 || streets.clear(p, 3) < 0.5) break;
        line.push(p);
      }
      if (line.length > 6) keep(line);
    }
    return walls;
  }

  function wellsIn(): Well[] {
    const wells: Well[] = [];
    for (let i = 0; i < 6000 && wells.length < 60; i++) {
      const at = green.place(cells[Math.floor(chance() * cells.length)]!);
      const turn = Math.floor(chance() * 16) * (Math.PI / 8);
      const basin: Point = [at[0] + Math.cos(turn) * 4.5, at[1] + Math.sin(turn) * 4.5];
      if (greenAt(...at) < 0.5 || !isFree(at, 4) || !isFree(basin, 5)) continue;
      if (wells.some((one) => distance(one.at, at) < 85)) continue;
      wells.push({ at, turn });
      for (const p of [at, basin])
        for (let x = -4; x <= 4; x++)
          for (let z = -4; z <= 4; z++) {
            const k = map.index(p[0] + x, p[1] + z);
            if (k >= 0 && x * x + z * z < 18) map.cells[k] = HOLDS.work;
          }
    }
    return wells;
  }

  function planted(): Plant[] {
    const plants: Plant[] = [];
    const near = new Map<string, Point[]>();
    const CELL = 6;
    const isAway = ([x, z]: Point, least: number) => {
      const reach = Math.ceil(least / CELL);
      const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
      for (let a = i - reach; a <= i + reach; a++)
        for (let b = j - reach; b <= j + reach; b++)
          for (const p of near.get(`${a},${b}`) ?? [])
            if (Math.hypot(p[0] - x, p[1] - z) < least) return false;
      return true;
    };
    const add = (plant: Plant) => {
      plants.push(plant);
      const key = `${Math.floor(plant.at[0] / CELL)},${Math.floor(plant.at[1] / CELL)}`;
      const list = near.get(key);
      if (list) list.push(plant.at);
      else near.set(key, [plant.at]);
    };
    const turn = () => chance() * Math.PI * 2;
    const palm = () => Math.floor(chance() * PALMS);

    for (const { at, kind, tall } of rules.single)
      add({
        at,
        kind: kind === "palm" ? palm() : kind === "bush" ? BUSH : FRUIT,
        tall,
        turn: turn(),
      });
    for (const { line, kind, step, tall } of rules.lines)
      for (const p of pointsOn(line, step))
        add({
          at: p,
          kind: kind === "palm" ? palm() : kind === "bush" ? BUSH : OLIVE,
          tall: tall * (0.85 + chance() * 0.3),
          turn: turn(),
        });

    // Rows: all of one age, with a few gaps.
    const orchards = rules.rows.map((one) => {
      const way = (one.turn * Math.PI) / 180;
      return { ...one, c: Math.cos(way), s: Math.sin(way), inside: rectangle(one) };
    });
    for (const { at, size, step, c, s } of orchards) {
      const age = 4 + chance() * 2.5;
      for (let v = -size[1] / 2 + step / 2; v < size[1] / 2; v += step)
        for (let u = -size[0] / 2 + step / 2; u < size[0] / 2; u += step) {
          const [du, dv] = [u + (chance() - 0.5) * 0.7, v + (chance() - 0.5) * 0.7];
          const p: Point = [at[0] + du * c - dv * s, at[1] + du * s + dv * c];
          const [odds, more] = [chance(), chance()];
          if (odds < 0.05 || greenAt(...p) < 0.06 || !isFree(p, 1.4)) continue;
          add({ at: p, kind: palm(), tall: age * (0.8 + more * 0.45), turn: turn() });
        }
    }

    // Everywhere else palms stand as they were planted over the centuries. Fruit trees grow between them.
    const inGardens = [...green.cells.keys()].filter((i) => {
      const box = green.place(i);
      return gardens.some((ring) => ring.some((p) => distance(p, box) < 30));
    });
    const inStrips = [...green.cells.keys()].filter((i) => {
      const at = green.place(i);
      return strips.some((one) => one.inside(at, 8));
    });
    const spots = [...new Set([...cells, ...inGardens, ...inStrips])].flatMap((i) => {
      const [x, z] = green.place(i);
      return Array.from({ length: 14 }, (): Point => [
        x + (chance() - 0.5) * green.step,
        z + (chance() - 0.5) * green.step,
      ]);
    });
    for (let i = spots.length - 1; i > 0; i--) {
      const k = Math.floor(chance() * (i + 1));
      [spots[i], spots[k]] = [spots[k]!, spots[i]!];
    }
    for (const p of spots) {
      const g = greenAt(...p);
      const [odds, kind, age] = [chance(), chance(), chance()];
      const dense = Math.min(1, Math.max(0, (g - FROM) / (FULL - FROM)));
      if (odds > dense * 1.2 || orchards.some((one) => one.inside(p, 3))) continue;
      if (!isFree(p, 1.4) || !isAway(p, DENSE + (1 - dense) * 4)) continue;
      // Neighbours are often of the same age. The panorama of 2018 shows tops 10 to 14 m above the ground.
      const old = 0.5 + 0.5 * Math.sin(p[0] / 47 + Math.sin(p[1] / 31) * 2) * Math.cos(p[1] / 53);
      const known = strips.find((one) => one.inside(p))?.tall;
      const tall = known ? known * (0.75 + age * 0.4) : 5.5 + old * 5 + age ** 1.2 * 6.5;
      if (kind < 0.86) add({ at: p, kind: palm(), tall, turn: turn() });
      else
        add({
          at: p,
          kind: kind < 0.95 ? FRUIT : OLIVE,
          tall: 2.4 + age * 2.2,
          turn: turn(),
        });
    }
    return plants;
  }
}

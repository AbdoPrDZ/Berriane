// What joiners and smiths make: shutters, doors, canopies, pipes.

import type { Point } from "../../core/shapes.ts";
import { colour, lighter, type Builder, type Paint, type Place } from "./builder.ts";
import {
  block,
  fill,
  panel,
  shapeOf,
  turnedBody,
  type Detail,
  type Face,
  type Opening,
  type Side,
} from "./masonry.ts";

const DARK: Paint = { colour: colour("#231d18"), layer: "render" };
/** A pane before a dark room. */
export const GLASS: Paint = { colour: colour("#23221f"), layer: "glass" };

/** Shutters with slats in a frame, laid on the wall. */
export function shutters(
  to: Builder,
  face: Face,
  { at, wide, low, high }: Opening,
  paint: Paint,
  detail: Detail,
  { leaves = 2, out = 0, slat = 0.062 }: { leaves?: number; out?: number; slat?: number } = {},
) {
  const [s0, s1] = [at - wide / 2, at + wide / 2];
  const edge = 0.06;
  if (detail === 2) return panel(to, face, [s0, s1], [low, high], out + 0.03, paint);
  const frame: Paint = { ...paint, colour: lighter(paint.colour, 1.12) };
  const front: [number, number] = [out, out + 0.05];
  // In an opening nobody sees the outer sides of the frame.
  const seen = (...inner: Side[]) => (out < 0 ? inner : undefined);
  block(to, face, [s0, s1], [low, low + edge], front, frame, seen("over"));
  block(to, face, [s0, s1], [high - edge, high], front, frame, seen("under"));
  block(to, face, [s0, s0 + edge], [low + edge, high - edge], front, frame, seen("end"));
  block(to, face, [s1 - edge, s1], [low + edge, high - edge], front, frame, seen("start"));
  const each = (wide - edge * 2) / leaves;
  const shade: Paint = { ...paint, colour: lighter(paint.colour, detail ? 0.85 : 0.5) };
  panel(to, face, [s0 + edge, s1 - edge], [low + edge, high - edge], out + 0.005, shade);
  for (let i = 1; i < leaves; i++) {
    const s = s0 + edge + each * i;
    const post: Side[] = ["start", "end"];
    block(to, face, [s - 0.025, s + 0.025], [low + edge, high - edge], front, frame, post);
  }
  if (detail) return;
  const count = Math.round((high - low - edge * 2) / slat);
  const step = (high - low - edge * 2) / count;
  for (let i = 0; i < leaves; i++) {
    const [a, b] = [
      s0 + edge + each * i + (i ? 0.025 : 0),
      s0 + edge + each * (i + 1) - (i + 1 < leaves ? 0.025 : 0),
    ];
    for (let k = 0; k < count; k++) {
      const y = low + edge + step * k;
      const [l, r] = face.leftwards ? [b, a] : [a, b];
      to.quad(
        [
          face.at(l, y, out + 0.042),
          face.at(r, y, out + 0.042),
          face.at(r, y + step * 0.92, out + 0.012),
          face.at(l, y + step * 0.92, out + 0.012),
        ],
        paint,
      );
    }
  }
}

/** The leaf of a door in an opening that was left free, with a frame. It fills arches too. */
export function door(
  to: Builder,
  face: Face,
  opening: Opening,
  paint: Paint,
  detail: Detail,
  { leaves = 1, boards = true }: { leaves?: number; boards?: boolean } = {},
) {
  const back = -(opening.deep ?? 0.2);
  fill(to, face, shapeOf(opening, detail), paint, { out: back });
  if (detail) return;
  const { at, wide, low, high, arch = 0 } = opening;
  const [s0, s1] = [at - wide / 2, at + wide / 2];
  const frame: Paint = { ...paint, colour: lighter(paint.colour, 0.75) };
  const top = high - arch;
  const front: [number, number] = [back, back + 0.045];
  block(to, face, [s0, s0 + 0.07], [low, top], front, frame, ["end"]);
  block(to, face, [s1 - 0.07, s1], [low, top], front, frame, ["start"]);
  block(to, face, [s0, s1], [top - 0.07, top], front, frame, ["under"]);
  const each = (wide - 0.14) / leaves;
  for (let i = 0; i < leaves; i++) {
    const [a, b] = [s0 + 0.07 + each * i, s0 + 0.07 + each * (i + 1)];
    if (i)
      block(to, face, [a - 0.008, a + 0.008], [low, top - 0.07], [back, back + 0.03], frame, [
        "start",
        "end",
      ]);
    if (boards)
      for (const part of [0.12, 0.5, 0.88]) {
        const y = low + (top - low) * part;
        block(to, face, [a + 0.02, b - 0.02], [y - 0.05, y + 0.05], [back, back + 0.025], frame, [
          "over",
          "under",
        ]);
      }
    const s = i ? a + 0.09 : b - 0.09;
    block(to, face, [s - 0.02, s + 0.02], [low + 0.98, low + 1.1], [back, back + 0.06], {
      colour: colour("#4a4540"),
      layer: "metal",
    });
  }
}

/** A window with a frame and dark glass in an opening that was left free. */
export function glazed(
  to: Builder,
  face: Face,
  opening: Opening,
  frame: Paint,
  detail: Detail,
  { leaves = 2 }: { leaves?: number } = {},
) {
  const back = -(opening.deep ?? 0.2);
  fill(to, face, shapeOf(opening, detail), GLASS, { out: back });
  if (detail === 2) return;
  const { at, wide, low, high } = opening;
  const [s0, s1] = [at - wide / 2, at + wide / 2];
  const front: [number, number] = [back, back + 0.05];
  block(to, face, [s0, s0 + 0.05], [low, high], front, frame, ["end"]);
  block(to, face, [s1 - 0.05, s1], [low, high], front, frame, ["start"]);
  block(to, face, [s0, s1], [low, low + 0.05], front, frame, ["over"]);
  block(to, face, [s0, s1], [high - 0.05, high], front, frame, ["under"]);
  for (let i = 1; i < leaves; i++) {
    const s = s0 + (wide * i) / leaves;
    block(to, face, [s - 0.025, s + 0.025], [low, high], front, frame, ["start", "end"]);
  }
}

/** A canopy of sheet metal with a scalloped edge over a door. */
export function canopy(
  to: Builder,
  face: Face,
  { at, wide, y, deep }: { at: number; wide: number; y: number; deep: number },
  paint: Paint,
  detail: Detail,
) {
  const [s0, s1] = [at - wide / 2, at + wide / 2];
  const [l, r] = face.leftwards ? [s1, s0] : [s0, s1];
  const low = y - deep * 0.12;
  const over = [
    face.at(l, low, deep),
    face.at(r, low, deep),
    face.at(r, y, 0),
    face.at(l, y, 0),
  ] as Parameters<Builder["quad"]>[0];
  to.quad(over, paint);
  const under: Paint = { ...paint, colour: lighter(paint.colour, 0.7) };
  to.quad([over[1], over[0], over[3], over[2]], under);
  // The edge hangs down in points: once for each side of the metal.
  const tooth = 0.17;
  const hang = (
    from: number,
    count: number,
    spot: (t: number, y: number) => ReturnType<Face["at"]>,
    long: number,
  ) => {
    for (let i = 0; i < count; i++) {
      const [a, b] = [from + (long * i) / count, from + (long * (i + 1)) / count];
      const [ya, yb] = [0, 0];
      const m = (a + b) / 2;
      for (const flip of [false, true]) {
        const p = [spot(a, ya - 0.08), spot(m, -0.2), spot(b, yb - 0.08), spot(b, 0), spot(a, 0)];
        const [c0, c1, c2, c3, c4] = (flip ? p.toReversed() : p) as [
          ReturnType<Face["at"]>,
          ReturnType<Face["at"]>,
          ReturnType<Face["at"]>,
          ReturnType<Face["at"]>,
          ReturnType<Face["at"]>,
        ];
        to.quad([c0, c1, c2, c3], flip ? under : paint);
        to.quad([c0, c3, c4, c4], flip ? under : paint);
      }
    }
  };
  if (detail === 2) return;
  const parts = detail === 0 ? Math.round(wide / tooth) : 3;
  hang(0, parts, (t, d) => face.at(l + (r - l) * t, low + d, deep), 1);
  const sides = detail === 0 ? Math.round(deep / tooth) : 2;
  for (const s of [s0, s1])
    hang(0, sides, (t, d) => face.at(s, y - (y - low) * t + d, deep * t), 1);
}

/** An upright pipe on a wall. */
export function pipe(
  to: Builder,
  face: Face,
  s: number,
  [low, high]: [number, number],
  paint: Paint,
) {
  const [x, , z] = face.at(s, low, 0.07);
  turnedBody(
    to,
    [x, z],
    [
      [0.05, low],
      [0.05, high],
    ],
    6,
    paint,
  );
}

/** A lantern of iron on an arm, as on the walls of the souk. */
export function lantern(to: Builder, face: Face, s: number, y: number, detail: Detail) {
  if (detail) return;
  const iron: Paint = { colour: colour("#2b2826"), layer: "metal" };
  const glass: Paint = { colour: colour("#d9cfae"), layer: "metal" };
  block(to, face, [s - 0.02, s + 0.02], [y - 0.42, y + 0.1], [0, 0.03], iron);
  block(to, face, [s - 0.015, s + 0.015], [y - 0.02, y + 0.02], [0.03, 0.42], iron);
  const [x, , z] = face.at(s, y, 0.42);
  const body: [number, number][] = [
    [0.09, y + 0.03],
    [0.15, y + 0.34],
  ];
  turnedBody(to, [x, z], body, 4, glass, { edges: true });
  turnedBody(
    to,
    [x, z],
    [
      [0.18, y + 0.34],
      [0.02, y + 0.5],
    ],
    4,
    iron,
    { edges: true },
  );
}

/** A spout that throws the rain of a roof away from the wall. */
export function spout(to: Builder, face: Face, s: number, y: number, detail: Detail) {
  if (detail === 2) return;
  const wood: Paint = { colour: colour("#5d5148"), layer: "wood" };
  block(to, face, [s - 0.06, s + 0.06], [y - 0.05, y + 0.05], [0, 0.62], wood);
}

/** A painted edge around an opening, as wide as `wide`. */
export function surround(
  to: Builder,
  face: Face,
  { at, wide: across, low, high }: Opening,
  wide: number,
  paint: Paint,
  detail: Detail,
) {
  const [a, b] = [at - across / 2, at + across / 2];
  if (detail === 2) return;
  const [upright, flat]: [Side[], Side[]] = [
    ["start", "end"],
    ["over", "under"],
  ];
  for (const [s0, s1, y0, y1, sides] of [
    [a - wide, a, low - wide, high + wide, upright],
    [b, b + wide, low - wide, high + wide, upright],
    [a, b, high, high + wide, flat],
    [a, b, low - wide, low, flat],
  ] as const) {
    if (detail) panel(to, face, [s0, s1], [y0, y1], 0.02, paint);
    else block(to, face, [s0, s1], [y0, y1], [0, 0.03], paint, sides);
  }
}

/** Iron bars before the dark of a room, in an opening that was left free. */
export function barred(
  to: Builder,
  face: Face,
  opening: Opening,
  paint: Paint,
  detail: Detail,
  dark: Paint = DARK,
) {
  const back = -(opening.deep ?? 0.2);
  fill(to, face, shapeOf(opening, detail), dark, { out: back });
  if (detail) return;
  const { at, wide, low, high } = opening;
  const count = Math.max(2, Math.round(wide / 0.13));
  const front: [number, number] = [back + 0.06, back + 0.08];
  for (let i = 1; i < count; i++) {
    const s = at - wide / 2 + (wide * i) / count;
    block(to, face, [s - 0.01, s + 0.01], [low, high], front, paint, ["start", "end"]);
  }
  const across = high - low < 0.7 ? 1 : 3;
  for (let i = 1; i <= across; i++) {
    const y = low + ((high - low) * i) / (across + 1);
    block(to, face, [at - wide / 2, at + wide / 2], [y - 0.015, y + 0.015], front, paint, [
      "over",
      "under",
    ]);
  }
}

/** A roller shutter of sheet metal in an opening that was left free. */
export function roller(to: Builder, face: Face, opening: Opening, paint: Paint, detail: Detail) {
  const back = -(opening.deep ?? 0.2);
  const { at, wide, low, high } = opening;
  const [s0, s1] = [at - wide / 2, at + wide / 2];
  if (detail) return panel(to, face, [s0, s1], [low, high], back, paint);
  const rail: Paint = { ...paint, colour: lighter(paint.colour, 0.75) };
  block(to, face, [s0, s0 + 0.05], [low, high], [back, back + 0.05], rail, ["end"]);
  block(to, face, [s1 - 0.05, s1], [low, high], [back, back + 0.05], rail, ["start"]);
  block(to, face, [s0, s1], [low, low + 0.08], [back, back + 0.045], rail, ["over"]);
  const count = Math.round((high - low - 0.08) / 0.105);
  const step = (high - low - 0.08) / count;
  const [l, r] = face.leftwards ? [s1 - 0.05, s0 + 0.05] : [s0 + 0.05, s1 - 0.05];
  for (let k = 0; k < count; k++) {
    const y = low + 0.08 + step * k;
    // Each strip bulges: it looks up a little above its middle, and down below it.
    for (const [y0, y1, o0, o1] of [
      [y, y + step / 2, 0.004, 0.02],
      [y + step / 2, y + step, 0.02, 0.004],
    ] as const)
      to.quad(
        [
          face.at(l, y0, back + o0),
          face.at(r, y0, back + o0),
          face.at(r, y1, back + o1),
          face.at(l, y1, back + o1),
        ],
        paint,
      );
  }
}

/** A column whose edges wind around it, as on the porches of the mosques. */
export function twisted(
  to: Builder,
  [x, z]: Point,
  [low, high]: [number, number],
  radius: number,
  paint: Paint,
  detail: Detail,
) {
  if (detail) {
    const line: [number, number][] = [
      [radius, low],
      [radius, high],
    ];
    return turnedBody(to, [x, z], line, 5, paint);
  }
  const [edges, parts] = [4, 12];
  const rows = Math.max(3, Math.round((high - low) / 0.12));
  const first = to.corners;
  for (let j = 0; j <= rows; j++) {
    const y = low + ((high - low) * j) / rows;
    for (let i = 0; i <= parts; i++) {
      const t = (2 * Math.PI * i) / parts;
      const wave = edges * (t + (y - low) * 3.2);
      const r = radius * (0.88 + 0.16 * Math.abs(Math.sin(wave / 2)));
      const lean = 0.5 * Math.cos(wave / 2) * Math.sign(Math.sin(wave / 2));
      const way = t - lean;
      to.corner(
        [x + Math.cos(t) * r, y, z + Math.sin(t) * r],
        [Math.cos(way) * 0.96, -lean * 0.28, Math.sin(way) * 0.96],
        paint,
        t * radius,
        y - low,
        high - low,
      );
    }
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < parts; i++) {
      const k = first + j * (parts + 1) + i;
      to.triangle(k, k + parts + 1, k + parts + 2);
      to.triangle(k, k + parts + 2, k + 1);
    }
}

/** A square bar between two places, for rails and arms. Its ends stay open. */
export function bar(to: Builder, a: Place, b: Place, thick: number, paint: Paint) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const flat = Math.hypot(dx, dz);
  const long = Math.hypot(flat, dy) || 1;
  // Across the bar on the map, and across it upwards.
  const side: Place = flat > 1e-3 ? [-dz / flat, 0, dx / flat] : [1, 0, 0];
  const over: Place =
    flat > 1e-3
      ? [(-dx * dy) / flat / long, flat / long, (-dz * dy) / flat / long]
      : [0, 0, Math.sign(dy)];
  const corner = (p: Place, s: number, o: number) =>
    p.map((v, k) => v + ((side[k]! * s + over[k]! * o) * thick) / 2) as Place;
  for (const [[s0, o0], [s1, o1]] of [
    [
      [-1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, -1],
    ],
    [
      [1, -1],
      [-1, -1],
    ],
    [
      [-1, -1],
      [-1, 1],
    ],
  ] as const)
    to.quad([corner(a, s0, o0), corner(a, s1, o1), corner(b, s1, o1), corner(b, s0, o0)], paint);
}

/** A railing of round metal along a line of places on the ground: posts, a rail over them, and one half way up. */
export function railing(
  to: Builder,
  line: Place[],
  high: number,
  paint: Paint,
  detail: Detail,
  { every = 1.4, thick = 0.045, between = [0.5] as readonly number[] } = {},
) {
  if (detail === 2) return;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const up = (p: Place, y: number): Place => [p[0], p[1] + y, p[2]];
    for (const share of detail ? [1] : [...between, 1])
      bar(to, up(a, high * share), up(b, high * share), thick, paint);
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / every));
    const last = i + 2 === line.length ? count : count - 1;
    for (let k = 0; k <= last; k++) {
      const p = a.map((v, axis) => v + ((b[axis]! - v) * k) / count) as Place;
      bar(to, up(p, -0.1), up(p, high), thick, paint);
    }
  }
}

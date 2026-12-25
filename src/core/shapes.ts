// Calculations on the map. A point is [x, z] in metres.

export type Point = [x: number, z: number];

export const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export const lengthOf = (line: Point[]) =>
  line.reduce((sum, p, i) => sum + (i ? distance(line[i - 1]!, p) : 0), 0);

/** Positive when the corners go around clockwise on the map, with north up. */
export function signedArea(ring: Point[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[(i + 1) % ring.length]!;
    sum += ax * bz - bx * az;
  }
  return sum / 2;
}

export const areaOf = (ring: Point[]) => Math.abs(signedArea(ring));

export function centreOf(ring: Point[]): Point {
  const area = signedArea(ring);
  if (Math.abs(area) < 1e-6) {
    const sum = ring.reduce(([x, z], p) => [x + p[0], z + p[1]] as Point, [0, 0]);
    return [sum[0] / ring.length, sum[1] / ring.length];
  }
  let x = 0;
  let z = 0;
  // From the first corner, so large numbers do not cost precision.
  const [ox, oz] = ring[0]!;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[(i + 1) % ring.length]!;
    const cross = (ax - ox) * (bz - oz) - (bx - ox) * (az - oz);
    x += (ax + bx - 2 * ox) * cross;
    z += (az + bz - 2 * oz) * cross;
  }
  return [ox + x / (6 * area), oz + z / (6 * area)];
}

export function inside([x, z]: Point, ring: Point[]): boolean {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[j]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) within = !within;
  }
  return within;
}

export interface Box {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export function boxOf(points: Point[]): Box {
  const box = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const [x, z] of points) {
    box.x0 = Math.min(box.x0, x);
    box.z0 = Math.min(box.z0, z);
    box.x1 = Math.max(box.x1, x);
    box.z1 = Math.max(box.z1, z);
  }
  return box;
}

/** The place on a stretch that is nearest to a point, and how far along it lies, from 0 to 1. */
export function nearestOn(p: Point, a: Point, b: Point): { at: Point; t: number; far: number } {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const square = dx * dx + dz * dz;
  const along = square ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / square : 0;
  const t = Math.min(1, Math.max(0, along));
  const at: Point = [a[0] + dx * t, a[1] + dz * t];
  return { at, t, far: distance(p, at) };
}

/** Points on a line, at most `step` apart, with both ends and all corners. */
export function pointsOn(line: Point[], step: number): Point[] {
  const all: Point[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const parts = Math.max(1, Math.ceil(distance(a, b) / step));
    for (let k = 0; k < parts; k++)
      all.push([a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts]);
  }
  if (line.length) all.push(line.at(-1)!);
  return all;
}

/** How far along `from` in direction `way` the stretch from `a` to `b` is met, or nothing. */
export function meets(from: Point, way: Point, a: Point, b: Point): number | undefined {
  const [ex, ez] = [b[0] - a[0], b[1] - a[1]];
  const cross = way[0] * ez - way[1] * ex;
  if (Math.abs(cross) < 1e-9) return undefined;
  const [px, pz] = [a[0] - from[0], a[1] - from[1]];
  const t = (px * ez - pz * ex) / cross;
  const u = (px * way[1] - pz * way[0]) / cross;
  return t >= 0 && u >= 0 && u <= 1 ? t : undefined;
}

/** Leaves out corners that change a line by less than `least` metres. */
export function simplify(line: Point[], least: number): Point[] {
  if (line.length < 3) return line;
  const [a, b] = [line[0]!, line.at(-1)!];
  let far = 0;
  let at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const away = nearestOn(line[i]!, a, b).far;
    if (away > far) [far, at] = [away, i];
  }
  if (far <= least) return [a, b];
  return [
    ...simplify(line.slice(0, at + 1), least).slice(0, -1),
    ...simplify(line.slice(at), least),
  ];
}

/** The same for a closed outline. */
export function simplifyRing(ring: Point[], least: number): Point[] {
  if (ring.length < 5) return ring;
  // Two corners far apart stay, and the two halves are looked at on their own.
  let far = 0;
  let at = 0;
  ring.forEach((p, i) => {
    const away = distance(ring[0]!, p);
    if (away > far) [far, at] = [away, i];
  });
  const half = simplify(ring.slice(0, at + 1), least);
  const rest = simplify([...ring.slice(at), ring[0]!], least);
  const out = [...half.slice(0, -1), ...rest.slice(0, -1)];
  return out.length >= 3 ? out : ring;
}

/** Leaves out corners that lie on a straight line between their neighbours. */
export const cornersOf = (ring: Point[], least = 0.03): Point[] => {
  const kept = [...ring];
  for (let i = 0; i < kept.length && kept.length > 3;) {
    const [a, b] = [kept.at(i - 1)!, kept[(i + 1) % kept.length]!];
    if (nearestOn(kept[i]!, a, b).far < least) kept.splice(i, 1);
    else i++;
  }
  return kept;
};

/** The same outline, smaller by so many metres. Nothing if it would fold over. */
export function inset(ring: Point[], by: number): Point[] | undefined {
  const side = signedArea(ring) > 0 ? 1 : -1;
  const ways = ring.map((a, i): Point => {
    const b = ring[(i + 1) % ring.length]!;
    const long = distance(a, b);
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  });
  const small = ring.map((p, i): Point => {
    const [u, v] = [ways.at(i - 1)!, ways[i]!];
    const [nx, nz] = [-(u[1] + v[1]) * side, (u[0] + v[0]) * side];
    // The sharper the corner, the further its new place. Very sharp ones are cut off.
    const grow = Math.min(2.5, 2 / Math.max(0.1, nx * nx + nz * nz));
    return [p[0] + nx * grow * by, p[1] + nz * grow * by];
  });
  const folded = small.some((a, i) => {
    const b = small[(i + 1) % small.length]!;
    return (b[0] - a[0]) * ways[i]![0] + (b[1] - a[1]) * ways[i]![1] <= 0.02;
  });
  if (folded || signedArea(small) * side <= 0) return undefined;
  const clear = small.every(
    (p) =>
      inside(p, ring) &&
      ring.every((a, i) => nearestOn(p, a, ring[(i + 1) % ring.length]!).far > by * 0.8),
  );
  return clear && !crossesItself(small) ? small : undefined;
}

function crossesItself(ring: Point[]): boolean {
  const side = (a: Point, b: Point, p: Point) =>
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  return ring.some((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return ring.some((c, k) => {
      const d = ring[(k + 1) % ring.length]!;
      if (k <= i + 1 || (k + 1) % ring.length === i) return false;
      return side(a, b, c) > 0 !== side(a, b, d) > 0 && side(c, d, a) > 0 !== side(c, d, b) > 0;
    });
  });
}

const same = (a: Point, b: Point) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;

/** Makes one ring of a shape with holes, by cuts from its outline to each hole. */
export function joined(outline: Point[], holes: Point[][]): Point[] {
  const way = signedArea(outline) > 0;
  let ring = outline;
  // The hole nearest to one side first, so no cut has to cross a hole that is still to come.
  const left = holes
    .map((hole) => (signedArea(hole) > 0 === way ? hole.toReversed() : hole))
    .sort((a, b) => boxOf(b).x1 - boxOf(a).x1);
  while (left.length) {
    const hole = left.shift()!;
    const others = [ring, hole, ...left];
    const pairs = ring
      .flatMap((p, i) => hole.map((q, k) => ({ i, k, far: distance(p, q) })))
      .sort((a, b) => a.far - b.far);
    const cut =
      pairs.find(
        ({ i, k }) =>
          leadsIn(ring, i, hole[k]!, way) &&
          others.every((other) => isClear(ring[i]!, hole[k]!, other)),
      ) ?? pairs[0]!;
    ring = [
      ...ring.slice(0, cut.i + 1),
      ...hole.slice(cut.k),
      ...hole.slice(0, cut.k + 1),
      ...ring.slice(cut.i),
    ];
  }
  return ring;
}

/** Whether the way from a corner to a point starts inside the ring. Corners at the ends of cuts exist twice. */
function leadsIn(ring: Point[], i: number, to: Point, way: boolean): boolean {
  const [before, at, after] = [ring.at(i - 1)!, ring[i]!, ring[(i + 1) % ring.length]!];
  const turn = (a: Point, b: Point, c: Point) =>
    ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * (way ? 1 : -1);
  const [fromFirst, fromSecond] = [turn(before, at, to) > 0, turn(at, after, to) > 0];
  return turn(before, at, after) > 0 ? fromFirst && fromSecond : fromFirst || fromSecond;
}

/** Whether a stretch meets no side of a ring, apart from its own ends. */
function isClear(p: Point, q: Point, ring: Point[]): boolean {
  const side = (a: Point, b: Point, c: Point) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return ring.every((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    if ([a, b].some((end) => same(end, p) || same(end, q))) return true;
    return side(p, q, a) > 0 === side(p, q, b) > 0 || side(a, b, p) > 0 === side(a, b, q) > 0;
  });
}

/** Cuts a shape without holes into triangles, as numbers of its corners. They run the same way round as the ring. */
export function triangles(ring: Point[]): number[] {
  const side = signedArea(ring) > 0 ? 1 : -1;
  const left = ring.map((_, i) => i);
  const cross = (a: Point, b: Point, c: Point) =>
    ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * side;
  const out: number[] = [];
  while (left.length > 3) {
    let ear = -1;
    let best = -Infinity;
    for (let i = 0; i < left.length; i++) {
      const [h, k, l] = [left.at(i - 1)!, left[i]!, left[(i + 1) % left.length]!];
      const [a, b, c] = [ring[h]!, ring[k]!, ring[l]!];
      const size = cross(a, b, c);
      if (size <= 1e-9) continue;
      const free = left.every((m) => {
        if (m === h || m === k || m === l) return true;
        const p = ring[m]!;
        // Where a cut leads to a hole, two corners share a place.
        if (same(p, a) || same(p, b) || same(p, c)) return true;
        return !(cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0);
      });
      if (!free) continue;
      // Full triangles rather than long thin ones.
      const long = Math.max(distance(a, b), distance(b, c), distance(c, a));
      const good = size / (long * long);
      if (good > best) [best, ear] = [good, i];
    }
    if (ear < 0) {
      // Only corners on a line are left.
      left.splice(0, 1);
      continue;
    }
    out.push(left.at(ear - 1)!, left[ear]!, left[(ear + 1) % left.length]!);
    left.splice(ear, 1);
  }
  return out.concat(left);
}

import { distance, nearestOn, type Point } from "./shapes.ts";

export type StreetKind = "main" | "road" | "street" | "alley" | "track";

export interface Street {
  id: string;
  kind: StreetKind;
  /** Metres between the walls, or the edges of the road. */
  width: number;
  line: Point[];
  /** Whether the width was measured between the outlines of houses. */
  measured: boolean;
  /** Laid with squared stone. */
  paved?: boolean | undefined;
  /** "osm", or the source of a correction. */
  source: string;
  confidence: "sure" | "probable";
  name?: string;
}

export interface NearStreet {
  street: Street;
  at: Point;
  far: number;
  /** Metres along the street. */
  along: number;
}

/** Finds streets near a place quickly. */
export class StreetMap {
  readonly streets: Street[];
  private readonly cells = new Map<string, [street: number, part: number][]>();
  private readonly starts: number[][];
  private static readonly CELL = 32;

  constructor(streets: Street[]) {
    this.streets = streets;
    this.starts = streets.map(({ line }) => {
      let sum = 0;
      return line.map((p, i) => (sum += i ? distance(line[i - 1]!, p) : 0));
    });
    const { CELL } = StreetMap;
    streets.forEach(({ line }, s) => {
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        for (let x = Math.floor(Math.min(a[0], b[0]) / CELL); x <= Math.max(a[0], b[0]) / CELL; x++)
          for (
            let z = Math.floor(Math.min(a[1], b[1]) / CELL);
            z <= Math.max(a[1], b[1]) / CELL;
            z++
          ) {
            const key = `${x},${z}`;
            const cell = this.cells.get(key);
            if (cell) cell.push([s, i]);
            else this.cells.set(key, [[s, i]]);
          }
      }
    });
  }

  /** Every street within `reach` metres, each with its nearest place. */
  near(p: Point, reach: number): NearStreet[] {
    const { CELL } = StreetMap;
    const best = new Map<number, NearStreet>();
    for (let x = Math.floor((p[0] - reach) / CELL); x <= (p[0] + reach) / CELL; x++)
      for (let z = Math.floor((p[1] - reach) / CELL); z <= (p[1] + reach) / CELL; z++)
        for (const [s, i] of this.cells.get(`${x},${z}`) ?? []) {
          const street = this.streets[s]!;
          const [a, b] = [street.line[i - 1]!, street.line[i]!];
          const { at, t, far } = nearestOn(p, a, b);
          if (far > reach || far >= (best.get(s)?.far ?? Infinity)) continue;
          best.set(s, { street, at, far, along: this.starts[s]![i - 1]! + t * distance(a, b) });
        }
    return [...best.values()].sort((a, b) => a.far - b.far);
  }

  nearest(p: Point, reach: number): NearStreet | undefined {
    return this.near(p, reach)[0];
  }

  /** Metres from the edge of the nearest street. Negative on a street. */
  clear(p: Point, reach = 24): number {
    let least = Infinity;
    for (const { far, street } of this.near(p, reach))
      least = Math.min(least, far - street.width / 2);
    return least;
  }
}

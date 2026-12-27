import { boxOf, type Point } from "../../ui/src/core/shapes.ts";

/** A picture of the map with one number for each cell. Rows run from north to south. */
export class Raster {
  readonly x0: number;
  readonly z0: number;
  readonly step: number;
  readonly nx: number;
  readonly nz: number;
  readonly cells: Float32Array;

  constructor(x0: number, z0: number, x1: number, z1: number, step: number) {
    this.x0 = x0;
    this.z0 = z0;
    this.step = step;
    this.nx = Math.round((x1 - x0) / step);
    this.nz = Math.round((z1 - z0) / step);
    this.cells = new Float32Array(this.nx * this.nz);
  }

  index(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / this.step);
    const j = Math.floor((z - this.z0) / this.step);
    return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i;
  }

  at(x: number, z: number): number {
    const i = this.index(x, z);
    return i < 0 ? 0 : this.cells[i]!;
  }

  /** The middle of a cell. */
  place(index: number): Point {
    return [
      this.x0 + ((index % this.nx) + 0.5) * this.step,
      this.z0 + (Math.floor(index / this.nx) + 0.5) * this.step,
    ];
  }

  /** Calls `mark` for every cell whose middle lies in the outline. */
  inside(ring: Point[], mark: (index: number) => void) {
    const box = boxOf(ring);
    const from = Math.max(0, Math.floor((box.z0 - this.z0) / this.step));
    const to = Math.min(this.nz - 1, Math.ceil((box.z1 - this.z0) / this.step));
    for (let j = from; j <= to; j++) {
      const z = this.z0 + (j + 0.5) * this.step;
      const cuts: number[] = [];
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i]!;
        const [bx, bz] = ring[(i + 1) % ring.length]!;
        if (az > z !== bz > z) cuts.push(ax + ((z - az) * (bx - ax)) / (bz - az));
      }
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c += 2) {
        const first = Math.max(0, Math.ceil((cuts[c]! - this.x0) / this.step - 0.5));
        const last = Math.min(this.nx - 1, Math.floor((cuts[c + 1]! - this.x0) / this.step - 0.5));
        for (let i = first; i <= last; i++) mark(j * this.nx + i);
      }
    }
  }

  fill(ring: Point[], value: number) {
    this.inside(ring, (i) => (this.cells[i] = value));
  }

  /** Every cell becomes the mean of its surroundings, with a soft edge. `reach` is in metres. */
  smooth(reach: number): this {
    // Three plain means after another come close to a bell curve.
    const half = Math.max(1, Math.round((reach / this.step) * 0.85));
    for (let round = 0; round < 3; round++) {
      blur(this.cells, this.nx, this.nz, 1, this.nx, half);
      blur(this.cells, this.nz, this.nx, this.nx, 1, half);
    }
    return this;
  }
}

function blur(
  cells: Float32Array,
  long: number,
  lines: number,
  step: number,
  next: number,
  half: number,
) {
  const line = new Float32Array(long);
  for (let l = 0; l < lines; l++) {
    const start = l * next;
    for (let i = 0; i < long; i++) line[i] = cells[start + i * step]!;
    const at = (i: number) => line[Math.min(long - 1, Math.max(0, i))]!;
    let sum = 0;
    for (let i = -half; i <= half; i++) sum += at(i);
    for (let i = 0; i < long; i++) {
      cells[start + i * step] = sum / (2 * half + 1);
      sum += at(i + half + 1) - at(i - half);
    }
  }
}

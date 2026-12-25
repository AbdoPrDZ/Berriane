// Which pieces of ground are drawn, and how finely. Near the visitor the pieces are small, far away they are large.
// After F. Strugar, "Continuous Distance-Dependent Level of Detail for Rendering Heightmaps" (2010).

/** Squares along one side of a piece. */
export const SQUARES = 16;
/** The smallest piece, in metres. Its squares are as large as the cells of the finest heights. */
export const SMALLEST = 32;
const LEVELS = 11;
/** A piece is divided when the visitor is nearer than this many times its size. */
export const REACH = 3;

export interface Block {
  x: number;
  z: number;
  size: number;
  low: number;
  high: number;
}

export interface Eye {
  x: number;
  y: number;
  z: number;
}

export class Patches {
  private readonly heights = new Map<string, [number, number]>();
  private readonly ground: (x: number, z: number) => number;

  constructor(ground: (x: number, z: number) => number) {
    this.ground = ground;
  }

  /**
   * Fills `out` with four numbers for each piece: x, z, size, and 1 when it has to look like a piece of twice the size.
   * Returns how many pieces there are.
   */
  choose(eye: Eye, sees: (block: Block) => boolean, out: Float32Array): number {
    let count = 0;
    const add = (x: number, z: number, size: number, coarse: number) => {
      if (count * 4 + 4 > out.length) return;
      out.set([x, z, size, coarse], count++ * 4);
    };
    /** False when the piece above has to draw this area. */
    const walk = (x: number, z: number, level: number): boolean => {
      const size = SMALLEST * 2 ** level;
      const [low, high] = this.between(x, z, size);
      const block = { x, z, size, low, high };
      const far = Math.hypot(
        eye.x - Math.min(x + size, Math.max(x, eye.x)),
        eye.y - Math.min(high, Math.max(low, eye.y)),
        eye.z - Math.min(z + size, Math.max(z, eye.z)),
      );
      if (level < LEVELS - 1 && far > REACH * size) return false;
      if (!sees(block)) return true;
      if (level === 0 || far > (REACH * size) / 2) {
        add(x, z, size, 0);
        return true;
      }
      const half = size / 2;
      const [ax, bx] = eye.x < x + half ? [x, x + half] : [x + half, x];
      const [az, bz] = eye.z < z + half ? [z, z + half] : [z + half, z];
      for (const [cx, cz] of [
        [ax, az],
        [bx, az],
        [ax, bz],
        [bx, bz],
      ] as const) {
        if (walk(cx, cz, level - 1)) continue;
        const [low, high] = this.between(cx, cz, half);
        if (sees({ x: cx, z: cz, size: half, low, high })) add(cx, cz, half, 1);
      }
      return true;
    };
    // The quarter with the visitor comes first, so near ground hides what lies behind it before that is drawn.
    const whole = SMALLEST * 2 ** (LEVELS - 1);
    walk(-whole / 2, -whole / 2, LEVELS - 1);
    return count;
  }

  /** The lowest and highest ground of a piece, with something to spare. */
  private between(x: number, z: number, size: number): [number, number] {
    const key = `${x},${z},${size}`;
    let found = this.heights.get(key);
    if (!found) {
      let [low, high] = [Infinity, -Infinity];
      for (let i = 0; i <= 6; i++)
        for (let j = 0; j <= 6; j++) {
          const here = this.ground(x + (size * i) / 6, z + (size * j) / 6);
          low = Math.min(low, here);
          high = Math.max(high, here);
        }
      const spare = 1 + (high - low) * 0.2;
      found = [low - spare, high + spare];
      this.heights.set(key, found);
    }
    return found;
  }
}

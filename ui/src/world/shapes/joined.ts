import type { Solid } from "./builder.ts";

/** Several shapes as one, so they are one drawing. */
export function joined(shapes: readonly Solid[]): Solid {
  const sum = (count: (one: Solid) => number) => shapes.reduce((all, one) => all + count(one), 0);
  const corners = sum(({ position }) => position.length / 3);
  const all: Solid = {
    position: new Float32Array(corners * 3),
    normal: new Int8Array(corners * 4),
    look: new Uint8Array(corners * 4),
    wall: new Int16Array(corners * 4),
    index: new Uint32Array(sum(({ index }) => index.length)),
  };
  let [corner, at] = [0, 0];
  for (const { position, normal, look, wall, index } of shapes) {
    all.position.set(position, corner * 3);
    all.normal.set(normal, corner * 4);
    all.look.set(look, corner * 4);
    all.wall.set(wall, corner * 4);
    for (let i = 0; i < index.length; i++) all.index[at + i] = index[i]! + corner;
    corner += position.length / 3;
    at += index.length;
  }
  return all;
}

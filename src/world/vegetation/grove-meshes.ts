// The plants of the groves in three forms: every leaflet close by, simple leaves further away, pictures far off.

import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Sphere,
  Vector3,
  type ShaderMaterial,
} from "three";
import { BUSH, FRUIT, OLIVE, PALMS, type Plant } from "../../core/plants.ts";
import type { Extent } from "../../core/horizon.ts";
import { boxOf } from "../../core/shapes.ts";
import { THROWS } from "../../lighting/layers.ts";
import type { Level } from "../../store/settings.ts";
import { hidden } from "../hidden.ts";
import { ORDER } from "../order.ts";
import { crown, tree, trunk, REACH } from "./leaves.ts";
import { geometryOfLeaves, pictureOf } from "./picture.ts";
import { farMaterial, leafMaterial } from "./plant-program.ts";

/** Metres up to which a plant is drawn with every leaflet, and up to which it has leaves at all. */
const NEAR: Record<Level, number> = { base: 22, high: 55 };
const MIDDLE: Record<Level, number> = { base: 70, high: 220 };
/** Metres along the side of the cells in which plants near the visitor are looked up. */
const CELL = 40;
/** The camera may move so many metres and turn so far (in radians) before the plants near it are looked up again. */
const MOVED = 1.5;
const TURNED = 0.08;
/** The far plants are drawn in pieces, so those behind the visitor are left out. */
const PIECES = 6;

export interface Standing extends Plant {
  foot: number;
}

/** One form of a plant, drawn many times. */
class Copies {
  readonly mesh: InstancedMesh;
  private count = 0;

  constructor(shape: BufferGeometry, material: ShaderMaterial, most: number) {
    this.mesh = new InstancedMesh(shape, material, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Only what is seen is in it.
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = ORDER.plants;
  }

  start() {
    this.count = 0;
  }

  /** Puts one at a place, turned, `wide` times as wide and `tall` times as high. */
  add([x, z]: Plant["at"], y: number, turn: number, wide: number, tall: number) {
    if (this.count >= this.mesh.instanceMatrix.count) return;
    const [c, s] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
    this.mesh.instanceMatrix.array.set(
      [c, 0, -s, 0, 0, tall, 0, 0, s, 0, c, 0, x, y, z, 1],
      this.count++ * 16,
    );
  }

  finish() {
    const { mesh } = this;
    mesh.count = this.count;
    mesh.visible = this.count > 0;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, this.count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  }
}

export class GroveMeshes {
  readonly group = new Group();
  private readonly cells = new Map<string, Standing[]>();
  private readonly crowns = leafMaterial(REACH);
  private readonly stems = leafMaterial(1.2);
  private readonly trees = leafMaterial(2.4, true);
  private readonly from = { value: MIDDLE.base };
  private readonly near: Copies[];
  private readonly middle: Copies[];
  private readonly thrown: Copies[];
  private readonly far: Mesh[] = [];
  private readonly extents: Extent[] = [];
  private readonly last = { view: new Matrix4(), lens: new Matrix4(), level: "" };

  private readonly plants: readonly Standing[];

  constructor(plants: readonly Standing[]) {
    this.plants = plants;
    for (const one of plants) {
      const key = keyOf(one.at[0], one.at[1]);
      const list = this.cells.get(key);
      if (list) list.push(one);
      else this.cells.set(key, [one]);
    }
    const kinds = [FRUIT, OLIVE, BUSH] as const;
    const copies = (shape: BufferGeometry, material: ShaderMaterial, most: number) => {
      const one = new Copies(shape, material, most);
      this.group.add(one.mesh);
      return one;
    };
    const near = [...Array(PALMS).keys()].map((kind) => geometryOfLeaves(crown(kind, true)));
    const bushes = kinds.map((kind) => geometryOfLeaves(tree(kind, true)));
    this.near = [
      ...near.map((shape) => copies(shape, this.crowns, 90)),
      ...bushes.map((shape) => copies(shape, this.trees, 90)),
      copies(geometryOfLeaves(trunk(true)), this.stems, 400),
    ];
    // Two crowns are enough there, turned differently.
    const simple = [0, 2].map((kind) => geometryOfLeaves(crown(kind, false)));
    const simpleTrees = kinds.map((kind) => geometryOfLeaves(tree(kind, false)));
    const stem = geometryOfLeaves(trunk(false));
    this.middle = [
      ...simple.map((shape) => copies(shape, this.crowns, 2200)),
      ...simpleTrees.map((shape) => copies(shape, this.trees, 700)),
      copies(stem, this.stems, 4400),
    ];
    this.thrown = [
      ...simple.map((shape) => copies(shape, this.crowns, 1600)),
      ...simpleTrees.map((shape) => copies(shape, this.trees, 500)),
      copies(stem, this.stems, 3200),
    ];
    // These are only seen by the sun.
    for (const { mesh } of this.thrown) {
      mesh.layers.set(THROWS);
      mesh.count = 0;
    }
  }

  /** The far plants, once their picture is drawn. */
  paint(gl: Parameters<typeof pictureOf>[0]) {
    const picture = pictureOf(
      gl,
      this.near.slice(0, PALMS + 3).map(({ mesh }) => mesh.geometry),
    );
    const material = farMaterial(picture, this.from);
    // Along the band of the groves, so each piece is a compact part of it.
    const order = [...this.plants].sort((a, b) => a.at[0] - b.at[0]);
    const each = Math.ceil(order.length / PIECES);
    for (let i = 0; i < order.length; i += each) {
      const some = order.slice(i, i + each);
      const shape = farShape(some);
      const middle = new Vector3();
      for (const { at, foot, tall } of some) middle.add(new Vector3(at[0], foot + tall, at[1]));
      middle.divideScalar(some.length);
      const reach = Math.max(
        ...some.map(({ at, foot }) => middle.distanceTo(new Vector3(at[0], foot, at[1]))),
      );
      shape.boundingSphere = new Sphere(middle, reach + 20);
      const box = boxOf(some.map(({ at }) => at));
      const extent = {
        x0: box.x0 - REACH,
        z0: box.z0 - REACH,
        x1: box.x1 + REACH,
        z1: box.z1 + REACH,
        top: Math.max(...some.map(({ foot, tall }) => foot + tall)) + REACH,
      };
      const mesh = new Mesh(shape, material);
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = ORDER.farPlants;
      this.far.push(mesh);
      this.extents.push(extent);
      this.group.add(mesh);
    }
  }

  private *within(x: number, z: number, reach: number) {
    for (let i = Math.floor((x - reach) / CELL); i <= (x + reach) / CELL; i++)
      for (let j = Math.floor((z - reach) / CELL); j <= (z + reach) / CELL; j++)
        yield* this.cells.get(`${i},${j}`) ?? [];
  }

  /** Decides which plants near the visitor are drawn, and how. */
  choose(view: Matrix4, lens: Matrix4, level: Level) {
    this.far.forEach((mesh, i) => (mesh.visible = !hidden.hides(this.extents[i]!)));
    const { last } = this;
    // Sending the lists to the graphics card is slow, so they hold a little more than is seen, and serve for a while.
    if (last.level === level && last.lens.equals(lens) && isNear(last.view, view)) return;
    last.view.copy(view);
    last.lens.copy(lens);
    last.level = level;
    const middle = (this.from.value = MIDDLE[level]);
    const eye = new Vector3().setFromMatrixPosition(view);
    const seen = new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(lens, view.clone().invert()),
    );
    const ball = new Sphere();
    const found: { one: Standing; far: number }[] = [];
    for (const one of this.within(eye.x, eye.z, middle)) {
      const heart = one.foot + (one.kind < PALMS ? one.tall : one.tall / 2);
      const far = Math.hypot(one.at[0] - eye.x, heart - eye.y, one.at[1] - eye.z);
      if (far >= middle) continue;
      ball.center.set(one.at[0], one.foot + one.tall / 2, one.at[1]);
      ball.radius = one.tall / 2 + REACH + MOVED + far * TURNED;
      if (seen.intersectsSphere(ball)) found.push({ one, far });
    }
    // The nearest first: what they hide need not be drawn.
    found.sort((a, b) => a.far - b.far);
    for (const one of this.near) one.start();
    for (const one of this.middle) one.start();
    for (const { one, far } of found) {
      const fine = far < NEAR[level];
      const kind = fine ? one.kind : one.kind < PALMS ? one.kind % 2 : one.kind - PALMS + 2;
      put(fine ? this.near : this.middle, kind, one);
    }
    for (const one of this.near) one.finish();
    for (const one of this.middle) one.finish();
  }

  /** What the plants near the visitor cost at the moment. */
  cost() {
    const drawn = [...this.near, ...this.middle].filter(({ mesh }) => mesh.count);
    return {
      calls: drawn.length,
      triangles: drawn.reduce(
        (sum, { mesh }) =>
          sum +
          (mesh.count * (mesh.geometry.index ?? mesh.geometry.getAttribute("position")).count) / 3,
        0,
      ),
    };
  }

  /** The plants whose shade falls near the visitor. */
  throwFrom(x: number, z: number, reach: number) {
    for (const one of this.thrown) one.start();
    for (const one of this.within(x, z, Math.min(reach * 1.5, 150)))
      put(this.thrown, one.kind < PALMS ? one.kind % 2 : one.kind - PALMS + 2, one);
    for (const one of this.thrown) one.finish();
  }

  dispose() {
    for (const { mesh } of [...this.near, ...this.middle, ...this.thrown]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    for (const mesh of this.far) {
      mesh.geometry.dispose();
      (mesh.material as ShaderMaterial).dispose();
    }
    this.group.remove(...this.far);
    this.far.length = this.extents.length = 0;
    // Another start draws everything again.
    this.last.level = "";
  }
}

/**
 * Two pictures for each plant: the crown, and the trunk. All corners are written down one by one. Drawing one small form many
 * times would be shorter, but is several times slower on simple graphics chips.
 */
function farShape(plants: readonly Standing[]): BufferGeometry {
  const CORNERS = [0, 1].flatMap((part) => [
    [-1, -1, part],
    [1, -1, part],
    [1, 1, part],
    [-1, 1, part],
  ]);
  const count = plants.length * CORNERS.length;
  const place = new Float32Array(count * 4);
  const corner = new Int8Array(count * 4);
  const index = new Uint16Array(plants.length * 12);
  plants.forEach(({ at, foot, tall, kind }, i) => {
    const first = i * CORNERS.length;
    CORNERS.forEach((one, k) => {
      place.set([at[0], foot, at[1], tall], (first + k) * 4);
      corner.set([...one, kind], (first + k) * 4);
    });
    index.set(
      [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7].map((k) => first + k),
      i * 12,
    );
  });
  const shape = new BufferGeometry();
  shape.setAttribute("aCorner", new BufferAttribute(corner, 4));
  shape.setAttribute("aPlace", new BufferAttribute(place, 4));
  shape.setIndex(new BufferAttribute(index, 1));
  return shape;
}

/** Whether the camera is still nearly where it was, and looks nearly the same way. */
function isNear({ elements: a }: Matrix4, { elements: b }: Matrix4) {
  if (Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) > MOVED) return false;
  for (let i = 0; i < 11; i++) if (Math.abs(a[i]! - b[i]!) > TURNED) return false;
  return true;
}

const keyOf = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;

/** The last of the forms is the trunk of a palm. Trees have their own. */
function put(forms: Copies[], kind: number, { at, foot, tall, turn, kind: own }: Standing) {
  if (own < PALMS) {
    forms[kind]!.add(at, foot + tall, turn, 1, 1);
    forms.at(-1)!.add(at, foot, turn, 1, tall);
  } else forms[kind]!.add(at, foot, turn, tall, tall);
}

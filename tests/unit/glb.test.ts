import { describe, expect, test } from "vitest";
import { checkModel, SURFACES, surfaceOf } from "../../ui/src/data/glb.ts";
import { LAYERS } from "../../ui/src/world/materials/layers.ts";
import { block } from "../support/glb.ts";

const problemOf = (file: Uint8Array) => checkModel(file).problems.join(" ");

describe("the check of 3D models", () => {
  test("a good one is measured", () => {
    const { problems, warnings, model } = checkModel(block([10, 6, 8]));
    expect([problems, warnings]).toEqual([[], []]);
    expect(model).toEqual({
      triangles: 12,
      size: [10, 6, 8],
      low: [-5, 0, -4],
      surfaces: ["render-ochre"],
    });
  });

  test("parts that are moved, turned and grown are measured where they stand", () => {
    const half = Math.SQRT1_2;
    const file = block([10, 6, 8], (gltf) => {
      gltf.nodes = [
        { children: [1], translation: [1, 0, 0] },
        // A quarter turn around the upright axis, and twice as high.
        { mesh: 0, rotation: [0, half, 0, half], scale: [1, 2, 1] },
      ];
    });
    const { problems, model } = checkModel(file);
    expect(problems).toEqual([]);
    expect(model).toMatchObject({ size: [8, 12, 10], low: [-3, 0, -5] });
  });

  test("what cannot be used is refused, with words that help", () => {
    const wrong: [Uint8Array, string][] = [
      [Buffer.from("<html>hello, this is a page</html>"), "no GLB file"],
      [new Uint8Array(0), "no GLB file"],
      [block().subarray(0, 300), "not complete"],
      [block([10, 6, 8], (g) => (g.buffers = [{ uri: "other.bin" }])), "other files"],
      [block([10, 6, 8], (g) => (g.images = [{ bufferView: 0 }])), "textures"],
      [
        block([10, 6, 8], (g) => (g.extensionsRequired = ["KHR_draco_mesh_compression"])),
        "extensions",
      ],
      [block([10, 6, 8], (g) => (g.animations = [{}])), "moves"],
      [block([10, 6, 8], (g) => (g.nodes = [{ children: [0] }])), "wrong"],
      [block([10, 6, 8], (g) => (g.accessors = "many")), "wrong"],
      [block([10, 6, 8], (g) => (g.meshes = [])), "empty"],
      [block([10, 6, 8], (g) => (g.accessors = [{ count: 1e9 }])), "too many corners"],
      [block([1000, 600, 800]), "one metre"],
      [block([10, 0.01, 8]), "one metre"],
      [block([10, 6, 8], (g) => (g.nodes = [{ mesh: 0, translation: [500, 0, 0] }])), "origin"],
      [block([10, 6, 8], (g) => (g.nodes = [{ mesh: 0, translation: [0, 9, 0] }])), "ground"],
    ];
    for (const [file, why] of wrong) expect(problemOf(file)).toContain(why);
  });

  test("a material without a known name is only mentioned", () => {
    const { problems, warnings } = checkModel(block([10, 6, 8], undefined, "Material.001"));
    expect(problems).toEqual([]);
    expect(warnings[0]).toContain("Material.001");
  });

  test("its surfaces are those of the town", () => {
    const known: string[] = [...LAYERS.map(({ name }) => name), "glass"];
    expect(SURFACES.filter((one) => !known.includes(one))).toEqual([]);
    expect(["render", "Stone-dark", "wood.001", "wooden", "rendering"].map(surfaceOf)).toEqual([
      "render",
      "stone",
      "wood",
      undefined,
      undefined,
    ]);
  });
});

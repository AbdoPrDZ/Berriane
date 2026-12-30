// Brings the models that people gave (`data/given.json`) into the town, and gives their houses the height of the model:
//   npm run given
// A house keeps its outline. `npm run geo` ends with this, because it makes the houses again.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { Color, Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { packGiven, type Given, type GivenSurface } from "../ui/src/core/given.ts";
import { Ground } from "../ui/src/core/ground.ts";
import { packHouses, readHouses } from "../ui/src/core/houses.ts";
import { inside } from "../ui/src/core/shapes.ts";
import { checkModel, SURFACES } from "../ui/src/data/glb.ts";
import { givenModels, type GivenModel } from "../ui/src/data/schemas.ts";
import { CREDITS, FROM, publish, readJson, root, squeeze } from "./lib/files.ts";

async function convert({ id, at, file, near }: GivenModel): Promise<Given> {
  const bytes = readFileSync(join(root, "data/given", file));
  const { problems } = checkModel(bytes);
  if (problems.length > 0) throw new Error(`${file}: ${problems.join(" ")}`);
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, "");
  scene.updateMatrixWorld(true);

  const surfaces: GivenSurface[] = [];
  const known = new Map<string, number>();
  const surfaceOf = ({ name, color }: MeshStandardMaterial) => {
    const layer = SURFACES.find((one) => name.toLowerCase().startsWith(one)) ?? "render";
    // The file holds light, the town wants colours as on the screen.
    const { r, g, b } = new Color(color).convertLinearToSRGB();
    const colour = [r, g, b].map((v) => Math.round(v * 255) / 255) as GivenSurface["colour"];
    const key = `${layer} ${colour.join()}`;
    if (!known.has(key)) known.set(key, surfaces.push({ layer, colour }) - 1);
    return known.get(key)!;
  };

  const corners = new Map<string, number>();
  const [places, normals, surface]: number[][] = [[], [], []];
  const lists: { always: number[]; near: number[] } = { always: [], near: [] };
  const unused = new Set(near);
  const isNear = (one: Object3D | null): boolean => {
    if (!one) return false;
    if (near.includes(one.name)) {
      unused.delete(one.name);
      return true;
    }
    return isNear(one.parent);
  };
  scene.traverse((one) => {
    if (!(one instanceof Mesh)) return;
    const mesh = one as Mesh;
    const shape = (
      mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    ).applyMatrix4(mesh.matrixWorld);
    if (!shape.attributes.normal) shape.computeVertexNormals();
    const { position, normal } = shape.attributes;
    const paint = surfaceOf(mesh.material as MeshStandardMaterial);
    const list = isNear(mesh) ? lists.near : lists.always;
    // A model that is mirrored has its triangles the wrong way round.
    const order = mesh.matrixWorld.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < position!.count; i += 3) {
      const three = order.map((k) => {
        const at = [position!.getX(i + k), position!.getY(i + k), position!.getZ(i + k)];
        const to = [normal!.getX(i + k), normal!.getY(i + k), normal!.getZ(i + k)];
        const place = at.map((v) => Math.round(v * 1000));
        if (place.some((v) => Math.abs(v) > 32767))
          throw new Error(`${file} reaches more than 32 m from its middle`);
        const way = to.map((v) => Math.round(v * 127));
        const key = [...place, ...way, paint].join();
        const same = corners.get(key);
        if (same !== undefined) return same;
        places!.push(...place);
        normals!.push(...way);
        corners.set(key, surface!.push(paint) - 1);
        return corners.get(key)!;
      });
      // What is thinner than a millimetre has become a line.
      if (new Set(three).size === 3) list.push(...three);
    }
  });
  if (unused.size > 0) throw new Error(`${file} has no part ${[...unused].join(", ")}`);
  if (corners.size > 65535) throw new Error(`${file} has too many corners`);
  return {
    id,
    at,
    surfaces,
    places: Int16Array.from(places!),
    normals: Int8Array.from(normals!),
    surface: Uint8Array.from(surface!),
    index: Uint16Array.from([...lists.always, ...lists.near]),
    always: lists.always.length,
  };
}

const read = (name: string) => gunzipSync(readFileSync(join(root, "ui/public/assets", name)));
const ground = Ground.from(read("terrain.bin"));
const houses = readHouses(read("buildings.bin"));

const { models } = givenModels.parse(readJson("data/given.json"));
const made: Given[] = [];
for (const model of models) {
  const one = await convert(model);
  const house = houses.find(({ ring }) => inside(model.at, ring));
  if (!house) throw new Error(`No house of the ksar stands at ${model.at.join(", ")}`);
  let high = 0;
  for (let i = 1; i < one.places.length; i += 3) high = Math.max(high, one.places[i]! / 1000);
  const parapet = house.top - house.roof;
  house.top = ground.at(...model.at) + high;
  house.roof = house.top - parapet;
  house.levels = model.levels;
  made.push(one);
  console.log(`  ${model.id}: ${one.index.length / 3} triangles, ${high.toFixed(2)} m high`);
}
publish("given.bin", squeeze(packGiven(made)), {
  title: "Buildings that people gave",
  credits: [CREDITS.project],
  // The files of `data/given/`, which are no downloads.
  from: [],
  changes:
    "Models given on the page Contribute, turned into the surfaces of the town, small things are only drawn from close by",
});
publish("buildings.bin", squeeze(packHouses(houses)), {
  title: "Houses of the ksar",
  credits: [CREDITS.osm, CREDITS.microsoft, CREDITS.copernicus],
  from: [FROM.osm, FROM.microsoft, FROM.copernicus],
  changes:
    "The ground between the streets was divided along the outlines of real houses, and by rule where there are none. Heights follow a rule. A house whose model was given has the height of that model",
});

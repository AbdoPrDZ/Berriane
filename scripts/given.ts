// Brings the models that people gave (`data/given.json`) into the town, and gives their houses the height of the model:
//   npm run given
// A house keeps its outline. `npm run geo` ends with this, because it makes the houses again.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { heightOf, packGiven, type Given } from "../ui/src/core/given.ts";
import { Ground } from "../ui/src/core/ground.ts";
import { packHouses, readHouses } from "../ui/src/core/houses.ts";
import { inside } from "../ui/src/core/shapes.ts";
import { checkModel } from "../ui/src/data/glb.ts";
import { givenModels, type GivenModel } from "../ui/src/data/schemas.ts";
import { readShape } from "../ui/src/data/shape.ts";
import { CREDITS, FROM, publish, readJson, root, squeeze } from "./lib/files.ts";

function convert({ id, at, file, near }: GivenModel): Given {
  const bytes = readFileSync(join(root, "data/given", file));
  const { problems } = checkModel(bytes);
  if (problems.length > 0) throw new Error(`${file}: ${problems.join(" ")}`);
  return { id, at, ...readShape(bytes, near) };
}

const read = (name: string) => gunzipSync(readFileSync(join(root, "ui/public/assets", name)));
const ground = Ground.from(read("terrain.bin"));
const houses = readHouses(read("buildings.bin"));

const { models } = givenModels.parse(readJson("data/given.json"));
const made: Given[] = [];
for (const model of models) {
  const one = convert(model);
  const house = houses.find(({ ring }) => inside(model.at, ring));
  if (!house) throw new Error(`No house of the ksar stands at ${model.at.join(", ")}`);
  const high = heightOf(one);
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

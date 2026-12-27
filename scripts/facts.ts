// Makes what the panels of the page show, from the landmark database and the records of sources:
//   npm run facts

import { assetRecords, landmarkDatabase, pictureList, viewList } from "../ui/src/data/schemas.ts";
import { makeLandmarks } from "./geo/landmarks.ts";
import { makeViews } from "./geo/views.ts";
import { makeCredits } from "./lib/credits.ts";
import { CREDITS, publish, readJson } from "./lib/files.ts";
import { islands, ksar, outside, streets, town } from "./lib/town.ts";
import { Paths } from "../ui/src/core/walk.ts";
import { Walls } from "../ui/src/core/walls.ts";
import { obstaclesOf } from "../ui/src/world/obstacles.ts";

const { barriers, floors } = obstaclesOf(town, outside, { streets, ring: ksar, islands });
const paths = new Paths(town.ground, new Walls(barriers), floors);
const about = { credits: [CREDITS.osm], from: ["maps/osm_berriane_2026-12-23.json"] };
publish(
  "landmarks.json",
  JSON.stringify(
    makeLandmarks(
      landmarkDatabase.parse(readJson("data/landmarks.json")),
      pictureList.parse(readJson("data/pictures.json")),
      town,
      (at) => paths.isFree(at),
    ),
  ),
  {
    title: "Names and places of the landmarks",
    ...about,
    changes:
      "Places were corrected with the official plan of OPVM, photographs and views from above",
  },
);
publish(
  "views.json",
  JSON.stringify(makeViews(viewList.parse(readJson("data/views.json")), town.ground)),
  { title: "Opening flight and best views", credits: [CREDITS.project], from: [] },
);
publish(
  "credits.json",
  JSON.stringify(makeCredits(assetRecords.parse(readJson("data/assets.json")))),
  { title: "Credits", credits: [CREDITS.project], from: [] },
);

// The models of the landmarks, by their names in the database.

import { barboraMosque } from "./barbora-mosque.ts";
import { benZeaker } from "./ben-zeaker-cemetery.ts";
import { daira } from "./daira.ts";
import { kafHamouda } from "./kaf-hamouda-mosque.ts";
import { lallaSahla } from "./lalla-sahla.ts";
import { boukhari } from "./boukhari-mosque.ts";
import { emirAbdelkader } from "./emir-abdelkader-school.ts";
import { mouloudKacem } from "./mouloud-kacem-school.ts";
import { sheikhAmerCentral } from "./sheikh-amer-central-mosque.ts";
import { townHall } from "./town-hall.ts";
import { weddingHall } from "./wedding-hall.ts";
import type { Make } from "./landmark.ts";
import { marketStreet } from "./market-street.ts";
import { oldCemetery } from "./old-cemetery.ts";
import { newElFeth } from "./el-feth-new.ts";
import { oldElFeth } from "./el-feth-old.ts";
import { oldMinaret } from "./old-minaret.ts";
import { oldSouk } from "./old-souk.ts";
import { rampartHouses } from "./rampart-houses.ts";
import { sidiSmahi } from "./sidi-smahi-mosque.ts";
import { taqeblit } from "./taqeblit-mosque.ts";

export const MODELS: Record<string, Make> = {
  "old-minaret": oldMinaret,
  "barbora-mosque": barboraMosque,
  "old-souk": oldSouk,
  "market-street": marketStreet,
  "el-feth-old": oldElFeth,
  "el-feth-new": newElFeth,
  "lalla-sahla": lallaSahla,
  "old-cemetery": oldCemetery,
  "ben-zeaker-cemetery": benZeaker,
  "rampart-houses": rampartHouses,
  "sidi-smahi-mosque": sidiSmahi,
  daira,
  "kaf-hamouda-mosque": kafHamouda,
  "taqeblit-mosque": taqeblit,
  "boukhari-mosque": boukhari,
  "sheikh-amer-central-mosque": sheikhAmerCentral,
  "mouloud-kacem-school": mouloudKacem,
  "emir-abdelkader-school": emirAbdelkader,
  "town-hall": townHall,
  "wedding-hall": weddingHall,
};

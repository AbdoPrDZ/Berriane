import { useEffect, useMemo } from "react";
import type { Ground } from "../../core/ground.ts";
import { flightsOf } from "../../core/stairs.ts";
import type { StreetFile } from "../../data/schemas.ts";
import { solid } from "../materials/solid.ts";
import { geometryOf } from "../shapes/geometry.ts";
import { drawSteps } from "./steps.ts";

/** The steps in the steep alleys. */
export function Steps({ ground, streets }: { ground: Ground; streets: StreetFile }) {
  const shape = useMemo(() => {
    const flights = flightsOf(streets.streets, ground, streets.ring);
    return geometryOf(drawSteps(flights));
  }, [ground, streets]);
  useEffect(() => () => shape.dispose(), [shape]);
  return <mesh geometry={shape} material={solid()} matrixAutoUpdate={false} />;
}

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { NoToneMapping } from "three";
import { WIDE } from "../camera/orbit.ts";
import { Rig } from "../camera/Rig.tsx";
import type { Ground } from "../core/ground.ts";
import { loadGround, loadStreets } from "../data/load.ts";
import type { StreetFile } from "../data/schemas.ts";
import { NearShade } from "../lighting/NearShade.tsx";
import { Lighting } from "../lighting/Lighting.tsx";
import { useSettings } from "../store/settings.ts";
import { usePage } from "../store/page.ts";
import { useView } from "../store/view.ts";
import { Houses } from "./architecture/Houses.tsx";
import { Quarters } from "./architecture/Quarters.tsx";
import { setDetail } from "./detail.ts";
import { GivenBuildings } from "./given/GivenBuildings.tsx";
import { Landmarks } from "./landmarks/Landmarks.tsx";
import { loadGrain } from "./materials/grain.ts";
import { evidence } from "./materials/solid.ts";
import { Finish } from "./finish/Finish.tsx";
import { Pace, pace } from "./Pace.tsx";
import { Pins } from "./Pins.tsx";
import { Sky } from "./Sky.tsx";
import { Skyline } from "./Skyline.tsx";
import { Road } from "./streets/Road.tsx";
import { Steps } from "./streets/Steps.tsx";
import { Land } from "./terrain/Land.tsx";
import { Signs } from "./signs/Signs.tsx";
import { Rocks } from "./terrain/Rocks.tsx";
import { Grove } from "./vegetation/Grove.tsx";

// Only who walks and does not look through their own eyes needs a body.
const Visitor = lazy(() =>
  import("./visitor/Visitor.tsx").then((file) => ({ default: file.Visitor })),
);

/** The name of a landmark to show alone, for `/dev/landmark`. */
const ONLY = (import.meta.env.DEV && new URLSearchParams(location.search).get("only")) || undefined;

interface Loaded {
  ground: Ground;
  streets: StreetFile;
}

/** The 3D picture. One unit is one metre: x points east, y up and z south. */
export default function World({ onDrawn }: { onDrawn: () => void }) {
  const [data, setData] = useState<Loaded>();
  const [failed, setFailed] = useState<Error>();
  const [drawn, setDrawn] = useState(false);
  const level = useSettings((settings) => settings.level);
  const isSeen = useView(({ mode, ownEyes }) => mode === "fly" && !ownEyes);
  const [hasBody, setHasBody] = useState(false);
  if (isSeen && !hasBody) setHasBody(true);

  useEffect(() => {
    Promise.all([loadGround(), loadStreets()]).then(
      ([ground, streets]) => {
        setData({ ground, streets });
        usePage.setState({ land: { ground, streets } });
      },
      (error: unknown) => setFailed(error instanceof Error ? error : new Error(String(error))),
    );
  }, []);
  useEffect(() => {
    setDetail(level);
    // Without the pictures of the surfaces everything still has its colour.
    loadGrain(level).catch((error: unknown) => console.warn(error));
  }, [level]);

  if (failed) throw failed;
  if (!data) return null;
  return (
    <Canvas
      frameloop="demand"
      camera={{ fov: WIDE, near: 1, far: 24_000 }}
      gl={{ antialias: false, powerPreference: "high-performance", toneMapping: NoToneMapping }}
      flat
    >
      <Lighting />
      <Rig {...data} />
      <Skyline />
      {hasBody && (
        <Suspense>
          <Visitor ground={data.ground} />
        </Suspense>
      )}
      <NearShade ground={data.ground} />
      <Land {...data} />
      <Rocks {...data} />
      {!ONLY && <Grove ground={data.ground} />}
      {!ONLY && <Houses />}
      {!ONLY && <Quarters />}
      {!ONLY && <GivenBuildings />}
      <Steps {...data} />
      {!ONLY && <Road />}
      <Landmarks only={ONLY} />
      {!ONLY && <Signs ground={data.ground} />}
      <Sky />
      <Pins />
      <Evidence />
      <Pace ready={drawn} />
      <Finish />
      <FirstPicture
        onDrawn={() => {
          setDrawn(true);
          onDrawn();
        }}
      />
    </Canvas>
  );
}

/** Colours the town by where its shapes come from. */
function Evidence() {
  const coloured = usePage((page) => page.coloured);
  const redraw = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    evidence.uProof.value = Number(coloured);
    redraw();
  }, [coloured, redraw]);
  return null;
}

/** Tells once that a picture is on the screen, with the light of the chosen time. */
function FirstPicture({ onDrawn }: { onDrawn: () => void }) {
  const begun = useRef(0);
  useFrame(({ invalidate }) => {
    if (begun.current > 2) return;
    // This runs before a picture is drawn, so the first one is there when it runs for the second time.
    if (!pace.ready) return;
    if (document.documentElement.dataset.light && ++begun.current === 2) onDrawn();
    invalidate();
  });
  return null;
}

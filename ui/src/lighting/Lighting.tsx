import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Vector3 } from "three";
import type { Preset } from "../core/sun.ts";
import { inBackground } from "../data/background.ts";
import { progress } from "../store/progress.ts";
import { useSettings } from "../store/settings.ts";
import { useView } from "../store/view.ts";
import { FILES } from "../data/load.ts";
import { givenModels } from "../data/given.ts";
import { light, setLight, skyTexture } from "../world/materials/light.ts";
import { adapted, brightness } from "./eye.ts";
import { ZONES, type Zone } from "./frames.ts";

/** How bright the picture is, and how thick the haze: per metre, and its height. */
const LOOKS: Record<Preset, { exposure: number; haze: [number, number, number] }> = {
  golden: { exposure: 1.12, haze: [0.00005, 300, 520] },
  midday: { exposure: 0.35, haze: [0.00003, 420, 520] },
  sunset: { exposure: 4.6, haze: [0.00006, 240, 520] },
  blue: { exposure: 255, haze: [0.00006, 240, 520] },
};

/** Seconds in which the shade of a zone comes, when somebody already looks at it. */
const COMES = 2;

/** Works out the light of the chosen time of day and gives it to all materials. */
export function Lighting() {
  const preset = useSettings((settings) => settings.preset);
  const redraw = useThree(({ invalidate }) => invalidate);
  /** How bright the picture is now, compared with one in the open, and where the visitor was. */
  const eye = useRef({ open: 1, factor: 1, at: new Vector3(Infinity), way: new Vector3() });
  useFrame(({ camera }, time) => {
    const { current } = eye;
    for (const [i, share] of light.uKnown.value.entries()) {
      if (!known.current[i] || share === 1) continue;
      const isWatched = useView.getState().opening;
      light.uKnown.value[i] = isWatched ? Math.min(1, share + Math.min(time, 0.1) / COMES) : 1;
      redraw();
    }
    camera.getWorldDirection(current.way);
    const { x, z } = current.way;
    const long = Math.hypot(x, z) || 1;
    const wanted = adapted(
      brightness([camera.position.x, camera.position.y, camera.position.z], [x / long, z / long], {
        shade: light.uShade.value.image.data as Uint16Array,
        around: light.uAround.value.image.data as Uint8Array,
      }),
    );
    // Who jumps to another place sees it at once as it is.
    const jumped = !(current.at.distanceTo(camera.position) < 8);
    current.at.copy(camera.position);
    const part = jumped ? 1 : 1 - Math.exp(-Math.min(time, 0.1) * 2.4);
    current.factor += (wanted - current.factor) * part;
    light.uExposure.value = current.open * current.factor;
    if (Math.abs(wanted - current.factor) > 0.005) redraw();
  });
  /** The zones whose shade has been worked out. */
  const known = useRef<boolean[]>([]);
  useEffect(() => {
    let gone = false;
    void inBackground("sky", preset, { gone: () => gone }).then(
      ({ way, sun, round, back, picture }) => {
        if (gone) return;
        light.uSun.value.set(...way);
        light.uSunLight.value.set(...sun);
        light.uRound.value.forEach((one, i) => {
          const [r, g, b] = [round[i * 3]!, round[i * 3 + 1]!, round[i * 3 + 2]!];
          // Light that goes back and forth between ochre walls loses a part of its blue.
          const grey = (0.3 * r + 0.6 * g + 0.1 * b) * 0.35;
          one
            .set(r * 0.65 + grey * 1.1, g * 0.65 + grey, b * 0.65 + grey * 0.85)
            .multiplyScalar(1.15);
        });
        light.uBack.value.set(...back);
        light.uSkyPicture.value.dispose();
        light.uSkyPicture.value = skyTexture(picture);
        eye.current.open = LOOKS[preset].exposure;
        light.uHaze.value.set(...LOOKS[preset].haze);
        document.documentElement.dataset.light = preset;
        redraw();
      },
    );
    const zones = (Object.keys(ZONES) as Zone[]).map((zone, i) =>
      givenModels
        .then((models) =>
          inBackground(
            "light",
            { zone, preset, files: FILES, models },
            { lane: i, gone: () => gone },
          ),
        )
        .then(
          ({ shade, around }) => {
            if (gone) return;
            setLight(i, shade, around);
            known.current[i] = true;
            if (!useView.getState().opening) eye.current.at.setScalar(Infinity);
            redraw();
          },
          // Without it everything is drawn as if it stood in the open.
          (error: unknown) => console.warn(error),
        ),
    );
    void Promise.all(zones).then(() => (progress.isLit = true));
    return () => {
      gone = true;
    };
  }, [preset, redraw]);
  return null;
}

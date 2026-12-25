import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { Group, WebGLRenderTarget, type SkinnedMesh } from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Ground } from "../../core/ground.ts";
import type { Vec3 } from "../../core/space.ts";
import { fileAddress } from "../../data/load.ts";
import { person } from "../../lighting/NearShade.tsx";
import type { Motion } from "../../player/player.ts";
import { walker } from "../../player/visit.ts";
import { createFigure } from "./body/figure.ts";
import { figureShade, figureSurface } from "./body/surface.ts";
import { createBurst } from "./effects/burst.ts";
import { createLegs } from "./effects/legs.ts";
import { createOwnTrail } from "./effects/trail.ts";
import { createUnder } from "./effects/under.ts";
import { createGait } from "./gait.ts";
import { createMemory } from "./pose/bones.ts";
import { createDash } from "./pose/dash.ts";
import { createFlip } from "./pose/flip.ts";
import { createLimbs } from "./pose/limbs.ts";
import { createManner } from "./pose/manner.ts";
import { createSkid } from "./pose/skid.ts";
import { SIZE } from "./size.ts";

/** So near to the camera they would only hide the picture, in metres. */
const NEAR = 0.75;
/** Somebody who stands still breathes for so long. Then the picture rests, and the graphics card with it. In seconds. */
const BREATHES = 12;

const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Everything that belongs to the visitor: their body, how it moves, and the light around it. */
function createAll({ scene, animations }: GLTF) {
  const surface = figureSurface();
  const body = createFigure(scene, surface);
  const shade = figureShade();
  const place = new Group();
  place.scale.setScalar(SIZE);
  place.add(body.root);
  const memory = createMemory();
  const limbs = createLimbs(body.root, memory);
  const [trail, burst, under] = [createOwnTrail(body.root), createBurst(), createUnder()];
  const all = new Group();
  all.add(place, trail.mesh, burst.mesh, under.mesh);
  return {
    all,
    place,
    skin: body.skin,
    shade,
    memory,
    gait: createGait(body.root, animations),
    manner: createManner(body.root, memory),
    dash: createDash(body.root, limbs),
    skid: createSkid(body.root, limbs),
    flip: createFlip(body.root, limbs),
    legs: createLegs(),
    trail,
    burst,
    under,
    dispose() {
      for (const one of [body, surface, shade, trail, burst, under]) one.dispose();
    },
  };
}
type All = ReturnType<typeof createAll>;

/** The visitor as others would see them, moved by `src/player/` and animated by what they do. */
export function Visitor({ ground }: { ground: Ground }) {
  const { gl, scene, camera, invalidate } = useThree();
  const [all, setAll] = useState<All>();

  useEffect(() => {
    let gone = false;
    let made: All | undefined;
    const load = async () => {
      const file = await new GLTFLoader().loadAsync(fileAddress("figure.glb"));
      if (gone) return;
      made = createAll(file);
      // The programs are translated before the figure is drawn for the first time, so the picture does not stop.
      const picture = new WebGLRenderTarget(1, 1);
      gl.setRenderTarget(picture);
      const ready = gl.compileAsync(made.all, camera, scene);
      gl.setRenderTarget(null);
      await ready;
      picture.dispose();
      if (gone) return;
      setAll(made);
      invalidate();
    };
    // Without the figure the visitor still walks, and sees the town.
    load().catch((error: unknown) => console.warn(error));
    return () => {
      gone = true;
      person.now = undefined;
      made?.dispose();
    };
  }, [gl, scene, camera, invalidate]);

  // After the camera, and before the shade around it is drawn.
  useFrame((state, time) => {
    if (!all) return;
    const visit = walker.now;
    all.all.visible = visit !== undefined;
    person.now = undefined;
    if (!visit) return;
    if (animate(all, visit, ground, state.camera.position, Math.min(time, 0.1))) invalidate();
  }, -1.2);

  return all ? <primitive object={all.all} /> : null;
}

const rest = { since: 0 };
/** Shows one moment. Says whether something goes on moving. */
function animate(
  all: All,
  { player, follow, between }: NonNullable<(typeof walker)["now"]>,
  ground: Ground,
  eye: SkinnedMesh["position"],
  seconds: number,
): boolean {
  const { place, legs, burst, trail, under } = all;
  const { at, heading } = player.view(between);
  const { motion, speed, velocity, drift, foot, grounded } = player;
  const isCalm = calm.matches;
  place.position.set(at.x, at.y, at.z);
  place.rotation.set(0, heading, 0);
  const seen = follow.reach > NEAR;
  place.visible = under.mesh.visible = seen;

  const landed = falling(motion, at.y, seconds);
  all.memory.undo();
  all.gait.frame(motion, speed, seconds);
  const up = slopeAt(ground, at.x, at.z, foot);
  const floor = grounded ? up : null;
  const view = { heading: follow.heading, tilt: follow.tilt };
  all.manner.frame(
    place,
    { motion, heading, velocity, view, ground: floor, landed, isCalm },
    seconds,
  );
  const flash = motion === "run" ? player.flash : 0;
  all.dash.frame(place, { flash, drift, heading, ground: floor }, seconds);
  all.skid.frame(place, { slides: motion === "slide", velocity, ground: floor }, seconds);
  all.flip.frame(place, { flips: motion === "flip", heading, isCalm }, seconds);
  place.updateWorldMatrix(true, true);

  const shines = legs.frame(player, seconds, isCalm);
  trail.frame(at, heading, legs, (x, z) => (Math.abs(foot - at.y) < 6 ? foot : ground.at(x, z)));
  const bursts = burst.frame(player, at, eye, follow.first, seconds) && !isCalm;
  burst.mesh.visible = bursts;
  under.frame(at, foot, up);
  if (seen) person.now = { skin: all.skin, shade: all.shade, x: at.x, y: at.y + 0.9, z: at.z };

  rest.since = motion === "idle" ? rest.since + seconds : 0;
  return shines || bursts || (seen && !isCalm && rest.since < BREATHES) || rest.since < 1;
}

const fall = { from: 0, speed: 0 };
/** How fast they came down, in the picture in which they land. Otherwise 0. */
function falling(motion: Motion, y: number, seconds: number) {
  const isUp = ["jump", "leap", "flip", "fall"].includes(motion);
  const landed = isUp ? 0 : fall.speed;
  // The last picture may show only a part of a step, so the fastest one counts.
  fall.speed = isUp && seconds > 0 ? Math.max(fall.speed, (fall.from - y) / seconds) : 0;
  fall.from = y;
  return landed;
}

const LEVEL: Vec3 = { x: 0, y: 1, z: 0 };
/** Where the ground looks at a place. Steps and terraces are level. */
function slopeAt(ground: Ground, x: number, z: number, foot: number): Vec3 {
  if (Math.abs(ground.at(x, z) - foot) > 0.04) return LEVEL;
  const by = 0.4;
  const east = (ground.at(x + by, z) - ground.at(x - by, z)) / (2 * by);
  const south = (ground.at(x, z + by) - ground.at(x, z - by)) / (2 * by);
  const size = Math.hypot(east, 1, south);
  return { x: -east / size, y: 1 / size, z: -south / size };
}

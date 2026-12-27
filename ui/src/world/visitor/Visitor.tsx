import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { Group, Mesh, WebGLRenderTarget, type Vector3 } from "three";
import type { Ground } from "../../core/ground.ts";
import type { Vec3 } from "../../core/space.ts";
import { person } from "../../lighting/NearShade.tsx";
import { walker } from "../../player/visit.ts";
import { isCalm } from "../../store/settings.ts";
import { ORDER } from "../order.ts";
import { bladesShape, droneShape, HUBS } from "./body/drone.ts";
import { droneShade, droneSurface, veilShape, veilSurface } from "./body/surface.ts";
import { createBurst } from "./effects/burst.ts";
import { createGlow } from "./effects/glow.ts";
import { createOwnTrail } from "./effects/trail.ts";
import { createUnder } from "./effects/under.ts";
import { createFlight } from "./flight.ts";

/** Its shape is 0.9 metres wide. The alleys are narrow, so it is drawn a little smaller. */
const SIZE = 0.82;
/** So near to the camera it would only hide the picture, in metres. */
const NEAR = 0.75;
/** While nobody moves, it hangs in the air for so long. Then the picture rests, and the graphics card with it. In seconds. */
const HANGS = 12;
/** Radians a second of a propeller. On a screen a faster one seems to stand still: from this power on only its veil is seen. */
const SPINS = 34;
const VEILED = 0.8;

/** Everything that belongs to the drone: its body, its propellers, and the light around it. */
function createAll() {
  const [surface, shade, power] = [droneSurface(), droneShade(), { value: 0 }];
  const body = new Mesh(droneShape(), surface);
  const one = bladesShape();
  const blades = HUBS.map(({ x, y, z }) => {
    const blade = new Mesh(one, surface);
    blade.position.set(x, y, z);
    return blade;
  });
  const veil = new Mesh(veilShape(), veilSurface(power));
  veil.renderOrder = ORDER.lights - 1;
  const place = new Group();
  // First the direction, then the nose, then the sides.
  place.rotation.order = "YXZ";
  place.scale.setScalar(SIZE);
  place.add(body, ...blades, veil);
  const [trail, burst, under] = [createOwnTrail(place), createBurst(), createUnder()];
  const all = new Group();
  all.add(place, trail.mesh, burst.mesh, under.mesh);
  return {
    all,
    place,
    body,
    blades,
    power,
    shade,
    flight: createFlight(),
    glow: createGlow(),
    trail,
    burst,
    under,
    dispose() {
      for (const gone of [body.geometry, one, veil.geometry, surface, veil.material, shade])
        gone.dispose();
      for (const gone of [trail, burst, under]) gone.dispose();
    },
  };
}
type All = ReturnType<typeof createAll>;

/** The drone that goes through the streets for the visitor. `src/player/` moves it. */
export function Visitor({ ground }: { ground: Ground }) {
  const { gl, scene, camera, invalidate } = useThree();
  const [all, setAll] = useState<All>();

  useEffect(() => {
    let gone = false;
    const made = createAll();
    const prepare = async () => {
      // The programs are translated before it is drawn for the first time, so the picture does not stop.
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
    // Without the drone the visitor still goes through the town, and sees it.
    prepare().catch((error: unknown) => console.warn(error));
    return () => {
      gone = true;
      person.now = undefined;
      made.dispose();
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
  eye: Vector3,
  seconds: number,
): boolean {
  const { place, flight, glow, burst, trail, under } = all;
  const { at, heading } = player.view(between);
  const { motion, velocity, foot, grounded } = player;
  const calm = isCalm();
  flight.frame({ at, heading, velocity, motion, grounded, calm }, seconds);
  place.position.set(flight.at.x, flight.at.y, flight.at.z);
  place.rotation.set(flight.nose, heading, flight.side);
  const seen = follow.reach > NEAR;
  place.visible = under.mesh.visible = seen;
  all.power.value = flight.power;
  for (const [i, blade] of all.blades.entries()) {
    blade.visible = flight.power < VEILED;
    blade.rotation.y += HUBS[i]!.way * flight.power * SPINS * seconds;
  }
  place.updateWorldMatrix(true, true);

  const shines = glow.frame(player, seconds, calm);
  trail.frame(at, glow, (x, z) => (Math.abs(foot - at.y) < 6 ? foot : ground.at(x, z)));
  const bursts = burst.frame(player, at, eye, follow.first, seconds) && !calm;
  burst.mesh.visible = bursts;
  under.frame(flight.at, foot, slopeAt(ground, at.x, at.z, foot));
  if (seen) person.now = { body: all.body, shade: all.shade, ...flight.at };

  rest.since = motion === "idle" ? rest.since + seconds : 0;
  const hangs = seen && !calm && rest.since < HANGS;
  return shines || bursts || flight.power < 1 || hangs || rest.since < 1;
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

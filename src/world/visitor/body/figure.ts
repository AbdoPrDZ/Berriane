import {
  Matrix4,
  Skeleton,
  SkinnedMesh,
  Vector3,
  type Bone,
  type Material,
  type Object3D,
} from "three";
import { createMaker, type Stuff } from "./maker.ts";
import { personBody, type Hold, type Tone } from "./person.ts";

/** What the surface calls the four numbers of each piece. */
export const MADE = "made";

/** White, black and blue: chosen by the owner for Pr's Land. */
const COLOURS: Record<Tone, string> = {
  shell: "#eceef0",
  second: "#b4c1ce",
  dark: "#1b1d22",
  metal: "#5a6069",
  face: "#04060a",
  light: "#46a8ff",
};
/** How metallic, how rough, how much it shines by itself, and how much it sees of its surroundings. */
const MADE_OF: Record<Tone, Stuff["part"]> = {
  shell: [0, 0.2, 0, 1],
  second: [0.1, 0.3, 0, 1],
  dark: [0.7, 0.3, 0, 0.9],
  metal: [0.9, 0.26, 0, 1],
  face: [0, 0.02, 0, 1],
  light: [0, 0.3, 1, 1],
};

/** Gives the skeleton of the file its body: one shape on all bones. */
export function createFigure(root: Object3D, surface: Material) {
  root.updateMatrixWorld(true);
  const bones = new Map<string, Object3D>();
  root.traverse((part) => {
    if (part.name.startsWith("DEF-")) bones.set(part.name.slice(4).replaceAll(".", ""), part);
  });
  const names = [...bones.keys()];
  const place = (name: string) => {
    const i = names.indexOf(name);
    if (i < 0) throw new Error(`The figure has no bone "${name}"`);
    return i;
  };
  const maker = createMaker();
  const held = (hold: Hold) => {
    if (typeof hold === "string") return place(hold);
    return (at: Vector3) => {
      const [one, other, share] = hold(at);
      return [place(one), place(other), share] as const;
    };
  };
  personBody(
    "bright",
    (name) => bones.get(name)!.getWorldPosition(new Vector3()),
    "full",
    (hold, tone, piece, at = null) =>
      maker.add(piece, at, { colour: COLOURS[tone], part: MADE_OF[tone] }, held(hold)),
  );
  const all = [...bones.values()];
  const skeleton = new Skeleton(
    all as Bone[],
    all.map((one) => new Matrix4().copy(one.matrixWorld).invert()),
  );
  const skin = new SkinnedMesh(maker.build(MADE, true), surface);
  skin.bind(skeleton, new Matrix4());
  // The bones move the figure away from the box that Three.js uses to hide what is out of sight.
  skin.frustumCulled = false;
  root.add(skin);
  return {
    root,
    skin,
    dispose() {
      skin.geometry.dispose();
      skeleton.dispose();
    },
  };
}

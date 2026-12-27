import { Matrix4, Vector3 } from "three";
import {
  createMaker,
  loft,
  patch,
  toward,
  tube,
  turned,
  type Maker,
  type Ring,
  type Stuff,
} from "./maker.ts";

// The drone that goes through the streets for the visitor, made in code. It is the one of Pr's Land, which has the same owner. Its
// front looks along +z, and one unit is one metre.

/** What the surface calls the four numbers of each piece. */
export const MADE = "made";

/** The middle of each propeller, and which way it turns. */
export const HUBS = [
  { x: 0.25, z: 0.215, way: 1 },
  { x: -0.25, z: 0.215, way: -1 },
  { x: 0.25, z: -0.215, way: -1 },
  { x: -0.25, z: -0.215, way: 1 },
].map((one) => ({ ...one, y: 0.034 }));

type Tone = "shell" | "dark" | "matte" | "metal" | "brass" | "lens" | "lamp" | "tail";
/** Their colours, and how metallic and rough they are, how much they shine by themselves, and see of their surroundings. */
const tone: Record<Tone, Stuff> = {
  shell: { colour: "#a9adb4", part: [0.1, 0.24, 0, 1] },
  dark: { colour: "#17181b", part: [0.4, 0.3, 0, 0.9] },
  matte: { colour: "#222428", part: [0, 0.8, 0, 0.9] },
  metal: { colour: "#8f959d", part: [0.9, 0.24, 0, 1] },
  brass: { colour: "#b98b46", part: [0.9, 0.3, 0, 1] },
  lens: { colour: "#04080c", part: [0, 0.02, 0, 1] },
  lamp: { colour: "#e8f3ff", part: [0, 0.3, 1, 1] },
  tail: { colour: "#ff2413", part: [0, 0.3, 1, 1] },
};

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/** A body along z, of which each ring says how far it reaches: to the sides, down and up. */
const alongZ = (
  rings: [z: number, half: number, low: number, high: number, round: number][],
): Ring[] =>
  rings.map(([z, half, low, high, round]) => ({
    at: v(0, (low + high) / 2, z),
    across: v(half, 0, 0),
    along: v(0, (high - low) / 2, 0),
    round,
  }));

function drone(make: Maker) {
  // The long body with its battery, a little higher at the front.
  make.add(
    loft(
      alongZ([
        [-0.318, 0.05, 0.005, 0.052, 0.7],
        [-0.31, 0.074, -0.014, 0.068, 0.62],
        [-0.24, 0.088, -0.03, 0.084, 0.6],
        [-0.05, 0.095, -0.038, 0.1, 0.62],
        [0.12, 0.09, -0.04, 0.108, 0.64],
        [0.205, 0.078, -0.036, 0.104, 0.68],
        [0.232, 0.055, -0.016, 0.084, 0.7],
      ]),
      24,
    ),
    null,
    tone.shell,
  );
  // The camera: a black housing that hangs at the front, with one large lens.
  make.add(
    loft(
      alongZ([
        [0.19, 0.05, -0.052, 0.086, 0.6],
        [0.25, 0.058, -0.066, 0.092, 0.56],
        [0.29, 0.056, -0.064, 0.084, 0.56],
        [0.302, 0.044, -0.054, 0.068, 0.6],
      ]),
      20,
    ),
    null,
    tone.dark,
  );
  const front = toward(v(0, -0.008, 0.296), v(0, -0.008, 1));
  make.add(turned([0.044, 0, 0.046, 0.014, 0.04, 0.02, 0.035, 0.014], 22), front, tone.metal);
  make.add(
    turned([0.036, 0.008, 0.034, 0.014, 0.024, 0.021, 0.012, 0.025, 0, 0.026], 22),
    front,
    tone.lens,
  );

  for (const { x, z } of HUBS) {
    // A guard goes around each propeller: thick, with a soft edge.
    make.add(
      turned(
        [
          ...[0.182, -0.03, 0.194, -0.032, 0.202, -0.02, 0.204, 0.006, 0.2, 0.028],
          ...[0.191, 0.036, 0.182, 0.032, 0.178, 0.01, 0.182, -0.03],
        ],
        40,
      ),
      at(x, 0, z),
      tone.shell,
    );
    make.add(
      turned([0.03, -0.028, 0.032, -0.006, 0.026, 0.006, 0, 0.008], 16),
      at(x, 0, z),
      tone.dark,
    );
    make.add(
      turned([0.02, 0.004, 0.021, 0.02, 0.012, 0.024, 0, 0.025], 14),
      at(x, 0, z),
      tone.brass,
    );
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + (x > 0 ? 0.5 : -0.5) + (z > 0 ? 0 : Math.PI);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      make.add(
        loft(
          [0.02, 0.184].map((far, k) => ({
            at: v(0, far, 0),
            across: v(k ? 0.007 : 0.011, 0, 0),
            along: v(0, 0, -0.0055),
            round: 0.8,
          })),
          6,
        ),
        toward(v(x, -0.018, z), v(x + cos, -0.018, z + sin)),
        tone.shell,
      );
    }
    // Its feet, with a soft end.
    make.add(
      turned([0, -0.085, 0.01, -0.084, 0.013, -0.076, 0.016, -0.028], 9),
      at(x + Math.sign(x) * 0.13, 0, z + Math.sign(z) * 0.13),
      tone.matte,
    );
  }
  // What joins the guards of one side.
  for (const side of [1, -1]) {
    make.add(
      loft(
        alongZ(
          [-0.05, -0.02, 0.02, 0.05].map((z) => [
            z,
            Math.abs(z) > 0.03 ? 0.05 : 0.036,
            -0.024,
            0.026,
            0.6,
          ]),
        ),
        10,
      ),
      at(side * 0.25, 0, 0),
      tone.shell,
    );
    // Two eyes that look where it flies, and two under it.
    make.add(
      turned([0.017, 0, 0.018, 0.006, 0.012, 0.009, 0, 0.01], 12),
      toward(v(side * 0.092, 0.012, 0.196), v(side * 0.2, 0.012, 0.6)),
      tone.lens,
    );
    make.add(
      turned([0.02, 0, 0.019, 0.006, 0, 0.008], 10),
      toward(v(side * 0.04, -0.036, 0.02), v(side * 0.04, -1, 0.02)),
      tone.lens,
    );
    // The slots through which the body breathes.
    for (let i = 0; i < 4; i++) {
      make.add(
        tube(
          [v(side * 0.05, 0.0905, -0.2 + i * 0.022), v(side * 0.022, 0.093, -0.2 + i * 0.022)],
          0.003,
          {
            pieces: 1,
            sides: 4,
          },
        ),
        null,
        tone.matte,
      );
    }
  }
  // The seam of the battery goes around the body.
  make.add(
    loft(
      alongZ([
        [-0.132, 0.0935, -0.0355, 0.0945, 0.61],
        [-0.127, 0.094, -0.036, 0.095, 0.61],
      ]),
      24,
      "open",
    ),
    null,
    tone.matte,
  );
  make.add(
    tube([v(-0.02, 0.1085, 0.1), v(0, 0.1095, 0.115), v(0.02, 0.1085, 0.1)], 0.0035, {
      pieces: 4,
      sides: 5,
    }),
    null,
    tone.lamp,
  );
  // White lights at the front and red ones behind, so everybody sees at night where it goes.
  for (const side of [1, -1]) {
    const lamp = (z: number, tall: number) =>
      loft(
        alongZ([
          [z - 0.004, 0.016, -tall, tall, 0.7],
          [z + 0.004, 0.013, -tall * 0.8, tall * 0.8, 0.7],
        ]),
        8,
      );
    make.add(lamp(0, 0.006), at(side * 0.25, 0.002, 0.42), tone.lamp);
    make.add(lamp(0, 0.007), at(side * 0.25, 0.002, -0.419), tone.tail);
  }
}

/** One propeller with three blades, around its own middle. */
function blades(make: Maker) {
  make.add(turned([0.017, -0.006, 0.018, 0.004, 0.01, 0.012, 0, 0.013], 12), null, tone.dark);
  for (let i = 0; i < 3; i++) {
    const turn = new Matrix4().makeRotationY((i / 3) * Math.PI * 2);
    for (const under of [0, 1]) {
      make.add(
        patch(
          (a, b) => {
            const far = 0.012 + a * 0.158;
            const wide = 0.011 + 0.02 * Math.sin(Math.min(1, a * 1.15 + 0.12) * Math.PI) ** 0.8;
            const tilt = 0.55 - a * 0.38;
            const across = (under ? b - 0.5 : 0.5 - b) * 2 * wide;
            return v(far, across * Math.sin(tilt) + 0.002, across * Math.cos(tilt) + a * a * 0.012);
          },
          7,
          2,
        ),
        turn,
        tone.dark,
      );
    }
  }
}

const made = (build: (make: Maker) => void) => {
  const make = createMaker();
  build(make);
  return make.build(MADE);
};
export const droneShape = () => made(drone);
export const bladesShape = () => made(blades);

import {
  AnimationMixer,
  LoopOnce,
  type AnimationAction,
  type AnimationClip,
  type Object3D,
} from "three";
import { clamp, ease, mix } from "../../core/space.ts";
import type { Motion } from "../../player/player.ts";
import { SIZE } from "./size.ts";

// Which movement of the file is shown, and at which moment of it. Taken over from Pr's Land.

/**
 * The clips for moving, from slow to fast. `pace` is the speed at which one looks right by itself, and
 * `stride` the metres that two steps cover: together they keep the feet from sliding.
 */
const GAITS = [
  { name: "walk", pace: 1.4 * SIZE, stride: 1.4 * SIZE },
  { name: "jog", pace: 5.5 * SIZE, stride: 5.5 * SIZE },
  { name: "sprint", pace: 9 * SIZE, stride: 5.9 * SIZE },
] as const;
const ONCE = ["jump", "land"];
/** How fast the clips are shown. The jump itself does not wait for them, and nobody breathes as fast as in the library. */
const TEMPO: Partial<Record<string, number>> = { idle: 0.6, jump: 2.2, land: 2.4 };
/** From this speed on the steps get longer than in the clips, in metres per second. */
const LONGER = 10.6;
/** Where one foot stands under the hips and the other one passes it: from here somebody who stood still sets off. */
const SETS_OFF = [0.25, 0.75];
/** Seconds in which they get up again after a landing, and how deep they go: 1 is as deep as in the library. */
const LANDS = { lasts: 0.46, deep: 0.74 };
/** Here a sprint has its legs furthest from each other. */
const WIDEST = 0.96;
/** The shorter way from one part of a round to another, from -0.5 to 0.5. */
const turnPart = (from: number, to: number) => ((to - from + 1.5) % 1) - 0.5;

type Clip = (typeof GAITS)[number]["name"] | "idle" | "jump" | "fall" | "land";
/** A jump that began in the air: the second one, and the somersault. */
const isLong = (motion: Motion) => motion === "leap" || motion === "flip";

export function createGait(root: Object3D, clips: readonly AnimationClip[]) {
  const mixer = new AnimationMixer(root);
  const actions = {} as Record<Clip, AnimationAction>;
  for (const clip of clips) {
    const action = mixer.clipAction(clip);
    action.setEffectiveWeight(clip.name === "idle" ? 1 : 0).play();
    action.setEffectiveTimeScale(TEMPO[clip.name] ?? 1);
    if (ONCE.includes(clip.name)) {
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[clip.name as Clip] = action;
  }
  let phase = 0;
  let last: Motion = "idle";
  /** Seconds since the last landing. */
  let since = Infinity;

  /** The simulation lets them go at once, and whoever stays has time to stand up. */
  function shownFor(motion: Motion, seconds: number): Motion {
    since = motion === "land" && since > LANDS.lasts ? 0 : since + seconds;
    if (motion === "idle" && since < LANDS.lasts) return "land";
    // Who slides is moved by `skid.ts`.
    return motion === "slide" ? "idle" : motion;
  }

  return {
    frame(now: Motion, speed: number, seconds: number) {
      const motion = shownFor(now, seconds);
      const moving = motion === "walk" || motion === "run";
      if (motion !== last && (motion === "jump" || motion === "land"))
        actions[motion].reset().setEffectiveTimeScale(TEMPO[motion]!).play();
      if (moving && last === "idle") phase = SETS_OFF[Number(phase > 0.5)]!;
      last = motion;

      // Between two paces both clips are shown together, in step with each other.
      const faster = Math.max(
        1,
        GAITS.findIndex(({ pace }) => pace >= speed),
      );
      const [slow, fast] =
        speed >= GAITS[2].pace ? [GAITS[1], GAITS[2]] : [GAITS[faster - 1]!, GAITS[faster]!];
      const share = clamp((speed - slow.pace) / (fast.pace - slow.pace), 0, 1);
      if (moving) {
        // At the second speed their steps get longer too: nobody can move their legs so fast.
        const stride = mix(slow.stride, fast.stride, share) * Math.max(1, speed / LONGER) ** 0.6;
        phase = (phase + (speed * seconds) / stride) % 1;
      }
      // In a long jump the legs stay as far from each other as in the longest step.
      if (isLong(motion)) {
        const wide = phase > 0.25 && phase < 0.75 ? WIDEST + 0.5 : WIDEST;
        phase = (phase + turnPart(phase, wide) * ease(9, seconds) + 1) % 1;
      }

      // Who stops takes a moment to find their stand.
      const change = ease(moving ? 13 : motion === "idle" ? 8.5 : 16, seconds);
      const wants = (name: Clip) => {
        if (moving) return name === fast.name ? share : name === slow.name ? 1 - share : 0;
        if (isLong(motion)) return Number(name === "sprint");
        if (motion !== "land") return Number(name === motion);
        return name === "land" ? LANDS.deep : name === "idle" ? 1 - LANDS.deep : 0;
      };
      let total = 0;
      for (const [name, action] of Object.entries(actions) as [Clip, AnimationAction][]) {
        action.setEffectiveWeight(mix(action.getEffectiveWeight(), wants(name), change));
        total += action.getEffectiveWeight();
        if (GAITS.some((other) => other.name === name)) {
          action.setEffectiveTimeScale(0);
          action.time = phase * action.getClip().duration;
        }
      }
      // Without this the figure would lean towards its first pose, with the arms out.
      if (total > 0)
        for (const action of Object.values(actions))
          action.setEffectiveWeight(action.getEffectiveWeight() / total);
      mixer.update(seconds);
    },
  };
}

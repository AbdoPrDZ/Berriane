import { clamp, ease, mix } from "../../../core/space.ts";
import { SPEED, type Player } from "../../../player/player.ts";

// The light in the legs of the visitor, and how much of it stays behind them. Taken over from Pr's Land.

/** The part of the light that they have at a run. All of it comes with the second speed. */
const AT_RUN = 0.4;
/** Radians for each metre: the light runs up in the legs as fast as they run. */
const RUNS = 1.5;

/** How much the legs shine, from 0 to 1, how far the light has run up in them, and how orange it is, from 0 to 1. */
export const legs = { shine: { value: 0 }, runs: { value: 0 }, hot: { value: 0 } };

export function createLegs() {
  let [shine, trail, hot] = [0, 0, 0];
  return {
    /** How much light stays behind them, from 0 to 1. Nobody at a run is so fast. */
    get trail() {
      return trail;
    },
    /** From 0, when that light is blue, to 1, when it is orange: at the third speed and in the third jump. */
    get hot() {
      return hot;
    },
    frame(player: Player, seconds: number, calm: boolean) {
      const { motion } = player;
      const runs = clamp((player.speed - SPEED.walk) / (SPEED.run - SPEED.walk), 0, 1);
      const isLit = motion === "leap" || motion === "flip" || motion === "slide";
      const goal = mix(runs * AT_RUN, 1, isLit ? 1 : player.rush);
      const streaks = calm ? 0 : clamp(isLit ? 1 : player.rush * 1.6 - 0.35, 0, 1);
      trail = mix(trail, streaks, ease(streaks > trail ? 9 : 5, seconds));
      shine = mix(shine, goal, ease(goal > shine ? 7 : 3.2, seconds));
      if (shine < 0.004) shine = 0;
      const top = motion === "flip" ? 1 : player.flash;
      hot = mix(hot, top, ease(top > hot ? 10 : 4, seconds));
      legs.shine.value = shine;
      legs.hot.value = hot;
      if (!calm) legs.runs.value += player.speed * RUNS * seconds;
      return shine > 0 || trail > 0.01;
    },
  };
}

import { clamp, ease, mix } from "../../../core/space.ts";
import { SPEED, type Player } from "../../../player/player.ts";

// The light of the drone, which grows with its speed, and how much of it stays behind. Taken over from Pr's Land.

/** The part of the light that it has at a run. All of it comes with the second speed. */
const AT_RUN = 0.4;

/** How much light it has, from 0 to 1, and how orange that is, from 0 to 1. */
export const glow = { shine: { value: 0 }, hot: { value: 0 } };

export function createGlow() {
  let [shine, trail, hot] = [0, 0, 0];
  return {
    /** How much light stays behind, from 0 to 1. At a run there is none. */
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
      glow.shine.value = shine;
      glow.hot.value = hot;
      return shine > 0 || trail > 0.01;
    },
  };
}

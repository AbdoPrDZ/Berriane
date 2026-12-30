import { clamp, ease, mix } from "../../../core/space.ts";
import { FLIES, type Player } from "../../../player/player.ts";

// The light of the drone, which grows with its speed, and how much of it stays behind. Taken over from Pr's Land.

/** Metres per second at which the light begins, and that which stays behind. This part of both is there at the fast speed. All of it
 * comes with the turbo. */
const FROM = { light: 6, trail: 11 };
const FAST = 0.55;

/** How much light it has, from 0 to 1, and how orange that is, from 0 to 1. */
export const glow = { shine: { value: 0 }, hot: { value: 0 } };

export function createGlow() {
  let [shine, trail, hot] = [0, 0, 0];
  return {
    /** How much light stays behind, from 0 to 1. As usual there is none. */
    get trail() {
      return trail;
    },
    /** From 0, when that light is blue, to 1, when it is orange: with the turbo. */
    get hot() {
      return hot;
    },
    frame(player: Player, seconds: number, calm: boolean) {
      const { speed, rush } = player;
      const since = (from: number) => {
        const fast = clamp((speed - from) / (FLIES.ahead[1] - from), 0, 1);
        return mix(fast * FAST, 1, rush);
      };
      const goal = since(FROM.light);
      const streaks = calm ? 0 : since(FROM.trail);
      trail = mix(trail, streaks, ease(streaks > trail ? 9 : 5, seconds));
      shine = mix(shine, goal, ease(goal > shine ? 7 : 3.2, seconds));
      if (shine < 0.004) shine = 0;
      hot = mix(hot, rush, ease(rush > hot ? 10 : 4, seconds));
      glow.shine.value = shine;
      glow.hot.value = hot;
      return shine > 0 || trail > 0.01;
    },
  };
}

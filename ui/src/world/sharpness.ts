// How many points a slow computer draws while something moves.

/** Milliseconds a picture may take: 60 of them in a second, with a little left for the page. */
const AIM = 16;
/** Above this it is too much. Most screens show a picture every 16.7 milliseconds, however fast it was drawn. */
const HARD = 16.7;
/** Below this there is certainly time left. */
const SPARE = 15;
const LEAST = 0.55;

/** What a picture usually costs. The slowest few are left out: something else kept the computer busy. */
export function usualTime(times: readonly number[]): number {
  const kept = [...times].sort((a, b) => a - b).slice(0, Math.ceil(times.length * 0.85));
  return kept.reduce((sum, one) => sum + one, 0) / kept.length;
}

/** So much more is tried when a picture may just be waiting for the screen. */
const TRY = 1.05;
/** After so many calm steps, and at the most after so many when the last tries were too much. */
const PATIENCE = { least: 2, most: 64 };

export type Sharpness = ReturnType<typeof createSharpness>;

/**
 * Finds the share of the points that a computer can draw in time. A screen shows a picture every 16.7 milliseconds, however
 * fast it was drawn, so the time alone never says that more would be possible. That is why a little more is tried now and then:
 * soon at first, and more and more seldom when it was too much.
 */
export function createSharpness() {
  let share = 1;
  let patience = PATIENCE.least;
  let calm = 0;
  /** The share before a try that has not proved itself yet. */
  let before: number | undefined;
  return {
    get share() {
      return share;
    },
    /** Begins with what one picture with all points cost. */
    begin(time: number) {
      share = clamp(Math.sqrt(AIM / time), LEAST, 1);
    },
    /** The last pictures took `time` milliseconds each. */
    next(time: number): number {
      if (time > HARD) {
        calm = 0;
        if (before === undefined) {
          // Not too much at once: a screen that waits for its next moment makes a small delay look like a large one.
          const most = time > 1.5 * HARD ? 0.8 : 0.95;
          share = Math.max(LEAST, share * clamp(Math.sqrt(AIM / time), most, 1));
        } else {
          share = before;
          patience = Math.min(PATIENCE.most, patience * 2);
        }
        before = undefined;
        return share;
      }
      if (before !== undefined) {
        // It was not too much, so the next step may follow at once.
        patience = Math.max(PATIENCE.least, patience / 2);
        calm = patience;
      }
      before = undefined;
      if (share === 1) return share;
      if (time < SPARE) share = Math.min(1, share * clamp(Math.sqrt(AIM / time), 1, 1.08));
      else if (++calm >= patience) {
        calm = 0;
        before = share;
        share = Math.min(1, share * TRY);
      }
      return share;
    },
    /** After a pause. Perhaps the computer was only busy the last time. */
    rested() {
      patience = PATIENCE.least;
      before = undefined;
    },
  };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

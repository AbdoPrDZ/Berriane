// What has been worked out since the page was opened. Nothing is drawn from it, so React need not know.

/** Something that happens once. */
function once() {
  let happens = () => {};
  const happened = new Promise<void>((done) => (happens = done));
  return { happened, happens: () => happens() };
}

export const progress = {
  /** All houses stand. */
  town: once(),
  /** It is known how fast the computer draws. */
  speed: once(),
  /** The light of the town is there, or will never be. */
  isLit: false,
};

/** Milliseconds after which nobody waits any longer. */
const LONGEST = 10_000;
/** Waits for something, but never for ever. */
export const soon = (what: Promise<unknown>) =>
  Promise.race([what, new Promise((done) => setTimeout(done, LONGEST))]);

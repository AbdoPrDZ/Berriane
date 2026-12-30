import { progress } from "../store/progress.ts";
import type { Answer, Jobs, Order } from "./worker.ts";

type Input<Job extends keyof Jobs> = Parameters<Jobs[Job]>[0];
type Result<Job extends keyof Jobs> = Awaited<ReturnType<Jobs[Job]>>[0];

interface Waiting {
  order: Order;
  /** Only this worker may do it, because it still has what it worked out before. */
  lane: number | undefined;
  gone: (() => boolean) | undefined;
  done: (result: unknown) => void;
  failed: (error: Error) => void;
}

/** What is done first: the first picture, then what lets somebody walk, then what they stand before, then the rest. */
const TURNS: (keyof Jobs)[][] = [
  ["sky", "layers", "cover", "kinds"],
  ["ksar", "landmarks", "obstacles"],
  ["tile", "fronts", "places", "given"],
  ["quarters", "roofs", "gardens", "road"],
  ["light"],
];
const turnOf = ({ order }: Waiting) => TURNS.findIndex((jobs) => jobs.includes(order.job));

/** Jobs that no worker has begun yet. */
const queue: Waiting[] = [];
let workers: Worker[] | undefined;
/** What each worker does now. */
const doing: (Waiting | undefined)[] = [];
let next = 0;
/** What the page waits for before it can give out more work. */
let awaited = 0;

/** Lets the page count as busy until this has come. */
export function awaitWith<Made>(coming: Promise<Made>): Promise<Made> {
  awaited++;
  tell();
  return coming.finally(() => {
    awaited--;
    // Whoever waited for it gives out work first.
    setTimeout(tell, 0);
  });
}

/** Says on the page whether work is still going on. Tests and measurements wait for it. */
function tell() {
  const all = [...queue, ...doing].filter((one) => one !== undefined);
  document.documentElement.dataset.quiet = all.length || awaited ? "no" : "yes";
  // The light takes longest, and the town can be seen without it.
  if (all.every(({ order }) => order.job === "light")) progress.town.happens();
}

function start(): Worker[] {
  // One core stays free for the page, one for the browser.
  const count = Math.min(4, Math.max(1, navigator.hardwareConcurrency - 2));
  return Array.from({ length: count }, (_, i) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const one = doing[i];
      doing[i] = undefined;
      if ("failed" in data) one?.failed(new Error(data.failed));
      else one?.done(data.done);
      handOut();
    };
    // The program of the workers could not be loaded. Who asks again gets new ones.
    worker.onerror = ({ message }) => {
      const left = [...doing.splice(0), ...queue.splice(0)];
      workers?.forEach((one) => one.terminate());
      workers = undefined;
      for (const one of left) one?.failed(new Error(message));
      tell();
    };
    return worker;
  });
}

/** Gives every free worker the most urgent job it may do. */
function handOut() {
  if (!workers) return;
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i]!.gone?.()) queue.splice(i, 1);
  // What a result leads to happens first.
  setTimeout(tell, 50);
  // Jobs with a lane take long. They never get the last worker, so that something short can always be done.
  const lanes = Math.max(1, workers.length - 1);
  for (let i = workers.length - 1; i >= 0; i--) {
    if (doing[i]) continue;
    const mine = queue.filter(({ lane }) => lane === undefined || lane % lanes === i);
    if (mine.length === 0) continue;
    const first = mine.reduce((a, b) => (turnOf(b) < turnOf(a) ? b : a));
    queue.splice(queue.indexOf(first), 1);
    doing[i] = first;
    workers[i]!.postMessage(first.order);
  }
}

/**
 * Lets a worker do a job. Each worker does one at a time, and what is urgent comes first. Jobs with the same `lane` always go to
 * the same worker. If `gone` says yes before a job was begun, it is left out and never answered.
 */
export function inBackground<Job extends keyof Jobs>(
  job: Job,
  input: Input<Job>,
  { lane, gone }: { lane?: number; gone?: () => boolean } = {},
): Promise<Result<Job>> {
  workers ??= start();
  const order: Order = { id: next++, job, with: input };
  return new Promise<Result<Job>>((done, failed) => {
    queue.push({ order, lane, gone, done: done as Waiting["done"], failed });
    // Everything that is asked for in the same moment is put in order first.
    queueMicrotask(handOut);
    tell();
  });
}

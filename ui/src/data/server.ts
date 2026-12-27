import type { Refusal } from "./account.ts";
import { fromRoot } from "./root.ts";

/** What can go wrong: what the server says, or that it, or the window of Google, did not come. */
export type Problem = Refusal["error"] | "offline" | "popup";

export class Failed extends Error {
  readonly problem: Problem;
  readonly seconds: number | undefined;
  constructor(problem: Problem, seconds?: number) {
    super(problem);
    this.problem = problem;
    this.seconds = seconds;
  }
}

export const asFailed = (error: unknown) =>
  error instanceof Failed ? error : new Failed("failed");

const addressOf = (path: string) => fromRoot(`api/${path}`);

/** A model is mostly numbers, so it gets much smaller. A photograph already is. Older browsers send it as it is. */
async function zipped(file: Blob): Promise<Blob | undefined> {
  if (typeof CompressionStream === "undefined") return undefined;
  return new Response(file.stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

/** Sends one file. A slow line may need minutes for it. */
export async function give(kind: "photo" | "model", file: Blob): Promise<string> {
  const small = kind === "model" ? await zipped(file) : undefined;
  const answer = await fetch(addressOf(`files/${kind}`), {
    method: "POST",
    signal: AbortSignal.timeout(5 * 60_000),
    headers: {
      "content-type": "application/octet-stream",
      ...(small && { "content-encoding": "gzip" }),
    },
    body: small ?? file,
  }).catch(() => {
    throw new Failed("offline");
  });
  // Also said by a web server before ours, with a page of its own.
  if (answer.status === 413) throw new Failed("large");
  const said = (await answer.json().catch(() => {
    throw new Failed("offline");
  })) as { secret: string } & Partial<Refusal>;
  if (!answer.ok) throw new Failed(said.error ?? "offline", said.seconds);
  return said.secret;
}

/** Where a file of a contribution can be loaded, by those who may see it. Photographs also have a small one for lists. */
export const givenFile = (id: string, size: "whole" | "small" = "whole") =>
  addressOf(`files/${id}${size === "small" ? "/small" : ""}`).href;

/** Asks the server. Only the pages beside the town do, and they stand one folder below it. */
export async function ask<Answer>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: object,
): Promise<Answer> {
  const answer = await fetch(addressOf(path), {
    method,
    signal: AbortSignal.timeout(20_000),
    ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  }).catch(() => {
    throw new Failed("offline");
  });
  if (answer.status === 204) return undefined as Answer;
  // A web server without the server behind it answers with a page of its own.
  const said = (await answer.json().catch(() => {
    throw new Failed("offline");
  })) as Answer & Partial<Refusal>;
  if (!answer.ok) throw new Failed(said.error ?? "offline", said.seconds);
  return said;
}

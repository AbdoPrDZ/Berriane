import type { Refusal } from "./account.ts";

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

/** Asks the server. Only the pages beside the town do, and they stand one folder below it. */
export async function ask<Answer>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: object,
): Promise<Answer> {
  const answer = await fetch(new URL(`../api/${path}`, document.baseURI), {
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

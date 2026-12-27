// What everybody may see about the project, and messages to it.

import { z } from "zod";
import type { Role } from "./account.ts";
import { words } from "./contribution.ts";

/** What the home page tells. */
export interface PublicNumbers {
  /** Once for each browser and day. */
  visits: number;
  /** People with an account who sent something that was not refused. */
  contributors: number;
  auditors: number;
  developers: number;
  /** Contributions that arrived and were not refused, and those that stand in the town. */
  received: number;
  built: number;
  /** Only who wants to be seen. */
  people: { name: string; role: Role; accepted: number }[];
}

export const sendMessage = z.strictObject({
  words: words(3000).pipe(z.string().min(1)),
  reach: words(200),
  /** Nobody sees this field, so only robots fill it in. */
  website: z.string().max(200),
});
export const findMessages = z.strictObject({
  done: z.enum(["yes", "no"]).default("no"),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
});
export const changeMessage = z.strictObject({ done: z.boolean() });
export const MESSAGES_AT_ONCE = 30;

export interface Message {
  id: string;
  words: string;
  reach: string;
  /** The name of the account, if there is one. */
  person: string | null;
  created: string;
  done: boolean;
}

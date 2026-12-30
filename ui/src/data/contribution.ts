// What the page and the server say to each other about photographs and 3D models from people.

import { z } from "zod";
import { isAdmin, secret, type Role } from "./account.ts";
import { MODEL_LIMITS, type Checked } from "./glb.ts";

export const KINDS = ["photos", "model"] as const;
export type Kind = (typeof KINDS)[number];
export const STATUSES = ["received", "accepted", "rejected", "built"] as const;
export type Status = (typeof STATUSES)[number];
/** What it is good for: the town itself, only to look at, or its past. */
export const SORTS = ["town", "reference", "history"] as const;
export type Sort = (typeof SORTS)[number];

export const PHOTO_LIMITS = { bytes: 6 * 1024 * 1024, points: 2560, count: 8 };
/** The longest side of the small photograph for lists, in points. Sharp enough for a narrow screen with fine points. */
export const SMALL_PHOTO = 480;

/** Several buildings in one contribution. They have to share walls, and one model has to hold them all. */
export const BUILDINGS_LIMITS = { count: 6, long: MODEL_LIMITS.long };

/** Text of several lines, without signs that cannot be seen or that turn its direction. */
export const words = (most: number) =>
  z
    .string()
    .max(most * 2)
    .transform((text) =>
      text
        .replace(/\r\n?/g, "\n")
        .replace(/[^\P{C}\n‌‍]/gu, "")
        .trim(),
    )
    .pipe(z.string().max(most));
/** The town lies within this many metres of the origin. */
const metres = z.number().min(-4000).max(4000);

const landmark = z
  .string()
  .regex(/^[a-z0-9-]{1,60}$/)
  .nullable();
const point = z.tuple([metres, metres]);

export const sendContribution = z
  .strictObject({
    kind: z.enum(KINDS),
    landmark,
    /** For a model its origin. For several buildings the middle of them all. */
    at: point.nullable(),
    /** Every building, when there are several. Pages that were opened before this existed do not send it. */
    buildings: z
      .array(z.strictObject({ landmark, at: point }))
      .max(BUILDINGS_LIMITS.count)
      .default([]),
    words: words(2000),
    /** When a photograph was taken, in own words: "about 1980". */
    taken: words(60),
    /** The name to thank. */
    credit: words(80),
    files: z.array(secret).min(1).max(PHOTO_LIMITS.count),
    agreed: z.literal(true),
    /** Nobody sees this field, so only robots fill it in. */
    website: z.string().max(200),
  })
  .refine(({ landmark, at }) => landmark !== null || at !== null, { path: ["at"] })
  // The page looks at the walls, because only it knows the outlines. Here it is only sure that they stand close together.
  .refine(
    ({ landmark, at, buildings }) =>
      buildings.length === 0 ||
      (buildings.length > 1 &&
        landmark === null &&
        at !== null &&
        new Set(buildings.map((one) => JSON.stringify(one))).size === buildings.length &&
        buildings.every(({ at: [x, z] }) =>
          [x - at[0], z - at[1]].every((off) => Math.abs(off) <= BUILDINGS_LIMITS.long / 2 + 1),
        )),
    { path: ["buildings"] },
  )
  .refine(({ kind, files }) => kind === "photos" || files.length === 1, { path: ["files"] })
  .refine(({ files }) => new Set(files).size === files.length, { path: ["files"] });

export const changeContribution = z
  .strictObject({
    /** What the page showed. Somebody else may have changed it since. */
    from: z.enum(STATUSES),
    to: z.enum(STATUSES),
    sort: z.enum(SORTS).optional(),
    note: words(1000),
  })
  .refine(({ to, sort }) => to !== "accepted" || sort !== undefined, { path: ["sort"] });

export const findContributions = z.strictObject({
  status: z.enum(STATUSES).default("received"),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
});
export const CONTRIBUTIONS_AT_ONCE = 20;

/** A short link of a map. */
export const askPosition = z.strictObject({ link: z.string().max(2000) });

export const isTeam = (role: Role) => role === "auditor" || role === "developer" || isAdmin(role);
/** An auditor decides, a developer builds it in, and an administrator may do both. */
export function mayChange(role: Role, from: Status, to: Status): boolean {
  const deciding = from !== "built" && to !== "built" && to !== "received";
  const building =
    (from === "accepted" && to === "built") || (from === "built" && to === "accepted");
  return (
    (deciding && (role === "auditor" || isAdmin(role))) ||
    (building && (role === "developer" || isAdmin(role)))
  );
}

/** Whether somebody may put the model of an ordinary building into the town, and take it out again. */
export const mayPublish = (role: Role) => role === "auditor" || isAdmin(role);
/** What the page showed when the button was pressed. */
export const publishContribution = z.strictObject({ from: z.enum(STATUSES) });

export interface NewFile {
  /** Whoever has it may put the file into a contribution. */
  secret: string;
}
export interface FileOf {
  id: string;
  kind: "photo" | "model";
  bytes: number;
  about: { size: [number, number] } | Pick<Checked, "warnings" | "model">;
}
export interface Building {
  landmark: string | null;
  at: [number, number];
}
/** What the sender sees of their own. */
export interface Contribution {
  id: string;
  kind: Kind;
  landmark: string | null;
  at: [number, number] | null;
  /** Every building, when there are several that share walls. Otherwise empty. */
  buildings: Building[];
  words: string;
  taken: string;
  credit: string;
  status: Status;
  sort: Sort | null;
  note: string;
  created: string;
  /** Empty when an administrator removed them. */
  files: FileOf[];
}
/** What the team sees. */
export interface ForTeam extends Contribution {
  /** Empty without an account. */
  person: string | null;
  /** Its model stands in the town, put there without a developer. */
  published: boolean;
}

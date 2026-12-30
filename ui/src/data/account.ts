// What the page and the server say to each other about accounts.

import { z } from "zod";

/** From the one who may do least to the one who may do most. */
export const ROLES = ["contributor", "auditor", "developer", "admin", "super-admin"] as const;
export const role = z.enum(ROLES);
export type Role = z.infer<typeof role>;
/** A super administrator may do everything an administrator may. */
export const isAdmin = (role: Role) => role === "admin" || role === "super-admin";
/** Only super administrators make others, and change their accounts. */
export const mayManage = (by: Role, role: Role) =>
  by === "super-admin" || (by === "admin" && role !== "super-admin");

/** Letters, numbers and signs, but nothing that cannot be seen or that turns the direction of the text. */
export const personName = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\p{C}\p{Zl}\p{Zp}]+$/u);

/** Latin or Arabic letters. There is no difference between large and small ones. */
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9ء-غف-ي._-]{3,30}$/);

/** The same letter can be written in two ways, depending on the keyboard. */
const written = z.string().max(200).normalize("NFKC");
export const newPassword = written.min(10);

/** The secret of a link or a session: 32 random bytes. */
export const secret = z.string().regex(/^[\w-]{43}$/);
const id = z.uuid();

export const googleSignIn = z.strictObject({ proof: z.string().min(1).max(8192) });
/** A wrong user name is no mistake in the form: the answer must be the same as for a wrong password. */
export const localSignIn = z.strictObject({
  username: z.string().trim().toLowerCase().max(200),
  password: written.min(1),
});

export const checkLink = z.strictObject({ secret });
export const useLink = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("invitation"),
    secret,
    name: personName,
    username,
    password: newPassword,
  }),
  z.strictObject({ kind: z.literal("password"), secret, password: newPassword }),
]);
export const makeLink = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("invitation"), name: personName, role }),
  z.strictObject({ kind: z.literal("password"), person: id }),
]);

export const changeMe = z
  .strictObject({ name: personName.optional(), public: z.boolean().optional() })
  .refine((change) => change.name !== undefined || change.public !== undefined);
export const changePerson = z
  .strictObject({ role: role.optional(), archived: z.boolean().optional() })
  .refine((change) => change.role !== undefined || change.archived !== undefined);
export const findPeople = z.strictObject({
  text: z.string().trim().max(80).default(""),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
});
export const byId = z.strictObject({ id });

/** The picture beside a name: a square with this many points on each side. Until it arrives it may have a few more bytes. */
export const FACE = { points: 256, bytes: 512 * 1024 };

/** How many accounts an administrator sees at a time. */
export const PEOPLE_AT_ONCE = 50;

/** What somebody sees of their own account. */
export interface Me {
  id: string;
  name: string;
  role: Role;
  kind: "google" | "local";
  /** The Google address or the user name. */
  known: string;
  /** Whether everybody may see the name on the public pages. */
  public: boolean;
  /** The id of the picture beside the name, if there is one. */
  face: string | null;
}
/** What the page asks for first. Without `google` nobody can sign in that way. */
export interface Session {
  me: Me | null;
  google: { project: string; key: string } | null;
}
/** What an administrator sees of an account. */
export interface Person extends Me {
  created: string;
  archived: string | null;
}
export interface OpenLink {
  id: string;
  kind: "invitation" | "password";
  /** For whom it is. */
  name: string;
  /** What the new account may do. Empty for a new password. */
  role: Role | null;
  created: string;
  expires: string;
}
/** The secret is shown once and never again. */
export interface NewLink {
  id: string;
  secret: string;
  expires: string;
}
/** Something an administrator did. `who` is empty for what was done on the server itself. */
export interface Happened {
  id: string;
  at: string;
  what: string;
  who: string | null;
  person: string | null;
}
/** What administrators see first. */
export interface Numbers {
  /** Accounts in use. */
  roles: Record<Role, number>;
  archived: number;
  links: number;
  happened: Happened[];
}
/** What somebody with a link sees before they use it. */
export type LinkFor =
  { kind: "invitation"; name: string; role: Role } | { kind: "password"; username: string };

export type Trouble =
  /** The form is wrong. `fields` says where. */
  | "invalid"
  /** Nobody is signed in, or name, password or proof are wrong. */
  | "sign-in"
  /** The account was archived. */
  | "archived"
  /** This role may not do that. */
  | "forbidden"
  /** Something changed that did not come from our page. */
  | "foreign"
  | "missing"
  /** The link was used, taken back, or is too old. */
  | "link"
  /** Somebody else has this user name. */
  | "taken"
  /** Too easy to guess. */
  | "weak"
  /** There would be no super administrator left. */
  | "last-super-admin"
  /** Too many tries. `seconds` says how long to wait. */
  | "wait"
  /** A file of a kind or form that cannot be used. */
  | "file"
  | "large"
  /** No position was found in a link, or the browser gives none. */
  | "position"
  /** There is no room for more files. */
  | "full"
  /** Somebody else changed it in the meantime. */
  | "changed"
  /** Another model stands in the town for one of these buildings. */
  | "occupied"
  /** A landmark is built in by a developer. */
  | "landmark"
  /** The model has too many triangles for the town. */
  | "heavy"
  /** Google sign-in is not set up, or Google cannot be reached. */
  | "google"
  | "failed";

export interface Refusal {
  error: Trouble;
  fields?: string[];
  seconds?: number;
}

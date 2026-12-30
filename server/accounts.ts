// Everything that is done with accounts in the database.

import type { z } from "zod";
import {
  isAdmin,
  mayManage,
  newPassword,
  PEOPLE_AT_ONCE,
  ROLES,
  username as usernameForm,
  type changeMe,
  type changePerson,
  type findPeople,
  type LinkFor,
  type makeLink,
  type Me,
  type Numbers,
  type OpenLink,
  type Person,
  type Role,
  type useLink,
} from "../ui/src/data/account.ts";
import { LOCKS, type Database, type Transaction } from "./database.ts";
import type { GooglePerson } from "./google.ts";
import { Refused } from "./refusal.ts";
import { hashPassword, hashSecret, isPassword, isWeak, makeSecret } from "./secrets.ts";
import type { Settings } from "./settings.ts";

export const SESSION_DAYS = 30;
export const LINK_DAYS = 7;

interface Row {
  id: string;
  name: string;
  role: Role;
  email: string | null;
  username: string | null;
  public: boolean;
  face: string | null;
  created_at: Date;
  archived_at: Date | null;
}

const asMe = ({ id, name, role, email, username, ...row }: Row): Me => ({
  id,
  name,
  role,
  kind: email === null ? "local" : "google",
  known: email ?? username!,
  public: row.public,
  face: row.face,
});
const asPerson = (row: Row): Person => ({
  ...asMe(row),
  created: row.created_at.toISOString(),
  archived: row.archived_at?.toISOString() ?? null,
});

export async function note(
  sql: Transaction,
  who: string | null,
  what: string,
  about: { person?: string; link?: string },
) {
  await sql`insert into events (who, what, person, link)
    values (${who}, ${what}, ${about.person ?? null}, ${about.link ?? null})`;
}

// Sessions

async function startSession(sql: Database | Transaction, person: string): Promise<string> {
  const secret = makeSecret();
  await sql`insert into sessions (secret, person, expires_at)
    values (${hashSecret(secret)}, ${person}, now() + ${SESSION_DAYS} * interval '1 day')`;
  return secret;
}

export async function whoIs(sql: Database, secret: string): Promise<Me | undefined> {
  const [row] = await sql<
    Row[]
  >`select people.* from sessions join people on people.id = sessions.person
    where sessions.secret = ${hashSecret(secret)} and sessions.expires_at > now() and people.archived_at is null`;
  return row && asMe(row);
}

export async function endSession(sql: Database, secret: string) {
  await sql`delete from sessions where secret = ${hashSecret(secret)}`;
}

/** Sessions and links that ran out are of no use to anybody. */
export async function clean(sql: Database) {
  await sql`delete from sessions where expires_at < now()`;
  await sql`delete from links where expires_at < now() and used_at is null`;
}

// Signing in

export interface SignedIn {
  me: Me;
  session: string;
}

export async function signInLocal(
  sql: Database,
  { username, password }: { username: string; password: string },
): Promise<SignedIn> {
  const [row] = await sql<
    (Row & { password: string })[]
  >`select * from people where username = ${username}`;
  if (!(await isPassword(password, row?.password))) throw new Refused("sign-in");
  return enter(sql, row!.id);
}

export async function signInGoogle(sql: Database, google: GooglePerson): Promise<SignedIn> {
  // The address can change at Google. The name belongs to the person, who may have changed it here.
  const [row] = await sql<Row[]>`insert into people (google_id, email, name, role)
    values (${google.id}, ${google.email}, ${google.name}, 'contributor')
    on conflict (google_id) do update set email = excluded.email returning *`;
  return enter(sql, row!.id);
}

/** The row stays locked, so nobody gets in while the account is being archived. */
const enter = (sql: Database, id: string) =>
  sql.begin(async (tx): Promise<SignedIn> => {
    const [row] = await tx<Row[]>`select * from people where id = ${id} for update`;
    if (row!.archived_at) throw new Refused("archived");
    return { me: asMe(row!), session: await startSession(tx, id) };
  });

// The first account

/**
 * Makes the super administrator of the settings when there is none, and says whether it did.
 * The messages never hold the password.
 */
export const ensureSuperAdmin = (
  sql: Database,
  given: Pick<Settings, "SUPER_ADMIN_USERNAME" | "SUPER_ADMIN_PASSWORD">,
) =>
  sql.begin(async (tx) => {
    // Two servers that start together make only one.
    await tx`select pg_advisory_xact_lock(${LOCKS.admins})`;
    const [there] = await tx`select id from people
      where role = 'super-admin' and archived_at is null limit 1`;
    if (there) return false;
    const stop = (why: string) => new Error(`There is no super administrator yet. ${why}`);
    const missing = (["SUPER_ADMIN_USERNAME", "SUPER_ADMIN_PASSWORD"] as const).filter(
      (name) => !given[name].trim(),
    );
    if (missing.length > 0) throw stop(`Set ${missing.join(" and ")} and start again.`);
    const username = usernameForm.safeParse(given.SUPER_ADMIN_USERNAME).data;
    if (!username)
      throw stop("SUPER_ADMIN_USERNAME needs 3 to 30 Latin or Arabic letters or numbers, or . _ -");
    const password = newPassword.safeParse(given.SUPER_ADMIN_PASSWORD).data;
    if (!password) throw stop("SUPER_ADMIN_PASSWORD needs 10 to 200 characters.");
    if (isWeak(password, username)) throw stop("SUPER_ADMIN_PASSWORD is easy to guess.");
    const [row] = await tx<Row[]>`insert into people (name, role, username, password)
      values (${username}, 'super-admin', ${username}, ${await hashPassword(password)})
      on conflict (username) do nothing returning *`;
    // An account that is there already belongs to somebody, so it gets neither the role nor the password.
    if (!row) throw stop("Another account has the name in SUPER_ADMIN_USERNAME. Choose another.");
    await note(tx, null, "role-super-admin", { person: row.id });
    return true;
  });

// Links

/** The secret is returned once and never stored. `by` is empty for the command on the server. */
export function createLink(sql: Database, by: string | null, wanted: z.infer<typeof makeLink>) {
  return sql.begin(async (tx) => {
    const mine = by ? await stillAdmin(tx, by) : "super-admin";
    const secret = makeSecret();
    const person = wanted.kind === "password" ? wanted.person : null;
    if (person) {
      const [row] = await tx<Row[]>`select * from people where id = ${person} for update`;
      if (!row || row.username === null || row.archived_at) throw new Refused("missing");
      if (!mayManage(mine, row.role)) throw new Refused("forbidden");
      await tx`delete from links where person = ${person} and used_at is null`;
    }
    const { name, role } = wanted.kind === "invitation" ? wanted : { name: null, role: null };
    if (role && !mayManage(mine, role)) throw new Refused("forbidden");
    const [link] = await tx<{ id: string; expires_at: Date }[]>`
      insert into links (secret, kind, name, role, person, made_by, expires_at)
      values (${hashSecret(secret)}, ${wanted.kind}, ${name}, ${role}, ${person}, ${by},
        now() + ${LINK_DAYS} * interval '1 day')
      returning id, expires_at`;
    await note(tx, by, `link-${wanted.kind}`, { link: link!.id, ...(person && { person }) });
    return { id: link!.id, secret, expires: link!.expires_at.toISOString() };
  });
}

interface LinkRow {
  id: string;
  kind: "invitation" | "password";
  name: string | null;
  role: Role | null;
  person: string | null;
  username: string | null;
}

export async function readLink(sql: Database, secret: string): Promise<LinkFor> {
  const [link] = await sql<LinkRow[]>`
    select links.*, people.username from links left join people on people.id = links.person
    where links.secret = ${hashSecret(secret)} and links.used_at is null and links.expires_at > now()`;
  if (!link) throw new Refused("link");
  return link.kind === "invitation"
    ? { kind: "invitation", name: link.name!, role: link.role! }
    : { kind: "password", username: link.username! };
}

export async function redeemLink(sql: Database, given: z.infer<typeof useLink>): Promise<SignedIn> {
  // Hashing is slow. It happens only for links that work, and before anything is locked.
  const known = await readLink(sql, given.secret);
  if (known.kind !== given.kind) throw new Refused("link");
  const username =
    given.kind === "invitation" ? given.username : (known as { username: string }).username;
  if (isWeak(given.password, username)) throw new Refused("weak");
  const password = await hashPassword(given.password);
  return sql.begin(async (tx) => {
    const [link] = await tx<LinkRow[]>`update links set used_at = now()
      where secret = ${hashSecret(given.secret)} and used_at is null and expires_at > now() returning *`;
    if (!link) throw new Refused("link");
    if (given.kind === "password") {
      const [row] = await tx<Row[]>`update people set password = ${password}
        where id = ${link.person} and archived_at is null returning *`;
      if (!row) throw new Refused("link");
      await tx`delete from sessions where person = ${row.id}`;
      return { me: asMe(row), session: await startSession(tx, row.id) };
    }
    // If the name is taken, everything is undone and the link still works.
    const [row] = await tx<Row[]>`insert into people (name, role, username, password)
      values (${given.name}, ${link.role}, ${username}, ${password})
      on conflict (username) do nothing returning *`;
    if (!row) throw new Refused("taken");
    await note(tx, row.id, "joined", { person: row.id, link: link.id });
    return { me: asMe(row), session: await startSession(tx, row.id) };
  });
}

export async function openLinks(sql: Database): Promise<OpenLink[]> {
  const rows = await sql<(LinkRow & { created_at: Date; expires_at: Date; person_name: string })[]>`
    select links.*, people.name as person_name from links left join people on people.id = links.person
    where links.used_at is null and links.expires_at > now() order by links.created_at desc limit 500`;
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    name: row.name ?? row.person_name,
    role: row.role,
    created: row.created_at.toISOString(),
    expires: row.expires_at.toISOString(),
  }));
}

export const takeBackLink = (sql: Database, by: string, id: string) =>
  sql.begin(async (tx) => {
    const [link] = await tx`delete from links where id = ${id} and used_at is null returning id`;
    if (!link) throw new Refused("missing");
    await note(tx, by, "link-back", { link: id });
  });

// People

export async function changeOwn(
  sql: Database,
  id: string,
  { name, public: seen }: z.infer<typeof changeMe>,
): Promise<Me> {
  const [row] = await sql<Row[]>`update people set name = coalesce(${name ?? null}, name),
    public = coalesce(${seen ?? null}, public) where id = ${id} returning *`;
  return asMe(row!);
}

/** Another picture beside the name, or none. The old one is gone for good. */
async function setFace(tx: Transaction, id: string, picture: Buffer | null): Promise<Row> {
  const [old] = await tx<Row[]>`select * from people where id = ${id} for update`;
  const [made] = picture
    ? await tx<{ id: string }[]>`insert into faces (picture) values (${picture}) returning id`
    : [];
  const [row] = await tx<Row[]>`update people set face = ${made?.id ?? null}
    where id = ${id} returning *`;
  if (old!.face) await tx`delete from faces where id = ${old!.face}`;
  return row!;
}
export const changeFace = (sql: Database, id: string, picture: Buffer | null) =>
  sql.begin(async (tx): Promise<Me> => asMe(await setFace(tx, id, picture)));

/** An administrator takes away a picture that should not be there. */
export const removeFace = (sql: Database, by: string, id: string) =>
  sql.begin(async (tx): Promise<Person> => {
    const mine = await stillAdmin(tx, by);
    const [old] = await tx<Row[]>`select * from people where id = ${id} for update`;
    if (!old?.face) throw new Refused("missing");
    if (!mayManage(mine, old.role)) throw new Refused("forbidden");
    await note(tx, by, "face-removed", { person: id });
    return asPerson(await setFace(tx, id, null));
  });

export async function listPeople(sql: Database, { text, page }: z.infer<typeof findPeople>) {
  const like = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await sql<(Row & { total: number })[]>`
    select *, count(*) over ()::int as total from people
    where name ilike ${like} or email ilike ${like} or username ilike ${like}
    order by created_at desc, id limit ${PEOPLE_AT_ONCE} offset ${page * PEOPLE_AT_ONCE}`;
  return { people: rows.map(asPerson), total: rows[0]?.total ?? 0 };
}

export async function overview(sql: Database): Promise<Numbers> {
  const [counted, [archived], [links], happened] = await Promise.all([
    sql<{ role: Role; n: number }[]>`select role, count(*)::int as n from people
      where archived_at is null group by role`,
    sql<{ n: number }[]>`select count(*)::int as n from people where archived_at is not null`,
    sql<{ n: number }[]>`select count(*)::int as n from links
      where used_at is null and expires_at > now()`,
    sql<{ id: string; at: Date; what: string; who: string | null; person: string | null }[]>`
      select events.id, events.at, events.what, doer.name as who, person.name as person from events
      left join people doer on doer.id = events.who
      left join people person on person.id = events.person
      order by events.id desc limit 15`,
  ]);
  const of = (role: Role) => counted.find((one) => one.role === role)?.n ?? 0;
  return {
    roles: Object.fromEntries(ROLES.map((role) => [role, of(role)])) as Record<Role, number>,
    archived: archived!.n,
    links: links!.n,
    happened: happened.map((one) => ({ ...one, at: one.at.toISOString() })),
  };
}

/** One at a time, so two administrators cannot remove each other at the same moment. */
async function stillAdmin(tx: Transaction, id: string): Promise<Role> {
  await tx`select pg_advisory_xact_lock(${LOCKS.admins})`;
  const [row] = await tx<Row[]>`select * from people where id = ${id} and archived_at is null`;
  if (!row || !isAdmin(row.role)) throw new Refused("forbidden");
  return row.role;
}

export const changeAccount = (
  sql: Database,
  by: string,
  id: string,
  change: z.infer<typeof changePerson>,
) =>
  sql.begin(async (tx): Promise<Person> => {
    // Everybody may archive themselves. The rest is for administrators.
    const leaving = by === id && change.role === undefined && change.archived;
    if (leaving) await tx`select pg_advisory_xact_lock(${LOCKS.admins})`;
    const mine = leaving ? undefined : await stillAdmin(tx, by);
    const [old] = await tx<Row[]>`select * from people where id = ${id} for update`;
    if (!old) throw new Refused("missing");
    const role = change.role ?? old.role;
    const archived = change.archived ?? old.archived_at !== null;
    if (mine && !(mayManage(mine, old.role) && mayManage(mine, role)))
      throw new Refused("forbidden");
    const wasSuper = old.role === "super-admin" && old.archived_at === null;
    if (wasSuper && (role !== "super-admin" || archived)) {
      const [other] = await tx`select id from people
        where role = 'super-admin' and archived_at is null and id <> ${id} limit 1`;
      if (!other) throw new Refused("last-super-admin");
    }
    // Otherwise they could come back with their own invitation.
    if (archived || ROLES.indexOf(role) < ROLES.indexOf(old.role))
      await tx`delete from links where made_by = ${id} and used_at is null`;
    const [row] = await tx<Row[]>`update people set role = ${role},
      archived_at = case when ${archived} then coalesce(archived_at, now()) end
      where id = ${id} returning *`;
    if (archived) await tx`delete from sessions where person = ${id}`;
    // An administrator may hold a link for the password of somebody who becomes a super administrator.
    if (archived || role !== old.role)
      await tx`delete from links where person = ${id} and used_at is null`;
    if (role !== old.role) await note(tx, by, `role-${role}`, { person: id });
    if (archived !== (old.archived_at !== null))
      await note(tx, by, archived ? "archived" : "brought-back", { person: id });
    return asPerson(row!);
  });

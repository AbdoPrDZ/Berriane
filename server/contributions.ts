// What people send: photographs and models of a place, and what the team makes of them.

import type { z } from "zod";
import type { Me } from "../ui/src/data/account.ts";
import {
  CONTRIBUTIONS_AT_ONCE,
  type Building,
  isTeam,
  mayChange,
  type changeContribution,
  type Contribution,
  type FileOf,
  type findContributions,
  type ForTeam,
  type Kind,
  type sendContribution,
  type Sort,
  type Status,
} from "../ui/src/data/contribution.ts";
import type { Database, Transaction } from "./database.ts";
import { removeFiles, type Store } from "./files.ts";
import { takeOut } from "./published.ts";
import { Refused } from "./refusal.ts";
import { hashSecret } from "./secrets.ts";

interface Row {
  id: string;
  kind: Kind;
  landmark: string | null;
  x: number | null;
  z: number | null;
  buildings: Building[];
  words: string;
  taken: string;
  credit: string;
  person: string | null;
  person_name: string | null;
  status: Status;
  sort: Sort | null;
  note: string;
  created_at: Date;
  files: FileOf[];
  published: boolean;
}

const asContribution = (row: Row): Contribution => ({
  id: row.id,
  kind: row.kind,
  landmark: row.landmark,
  at: row.x === null ? null : [row.x, row.z!],
  buildings: row.buildings,
  words: row.words,
  taken: row.taken,
  credit: row.credit,
  status: row.status,
  sort: row.sort,
  note: row.note,
  created: row.created_at.toISOString(),
  files: row.files,
});
const forTeam = (row: Row): ForTeam => ({
  ...asContribution(row),
  person: row.person_name,
  published: row.published,
});

const columns = (sql: Database | Transaction) => sql`contributions.*, people.name as person_name,
  coalesce((select json_agg(json_build_object('id', files.id, 'kind', files.kind, 'bytes', files.bytes,
    'about', files.about) order by files.place) from files where files.contribution = contributions.id), '[]') as files,
  exists (select 1 from published where published.contribution = contributions.id) as published`;
const from = (sql: Database | Transaction) =>
  sql`from contributions left join people on people.id = contributions.person`;

export async function send(
  sql: Database,
  person: string | null,
  given: z.infer<typeof sendContribution>,
): Promise<{ id: string }> {
  return sql.begin(async (tx) => {
    const [x, z] = given.at ?? [null, null];
    const [made] = await tx<{ id: string }[]>`
      insert into contributions (kind, landmark, x, z, buildings, words, taken, credit, person)
      values (${given.kind}, ${given.landmark}, ${x}, ${z}, ${tx.json(given.buildings)}, ${given.words}, ${given.taken}, ${given.credit}, ${person})
      returning id`;
    const kind = given.kind === "model" ? "model" : "photo";
    for (const [place, secret] of given.files.entries()) {
      // Each secret works once. If one of them does not, nothing is made, and the others still work.
      const [file] =
        await tx`update files set secret = null, contribution = ${made!.id}, place = ${place}
        where secret = ${hashSecret(secret)} and kind = ${kind} returning id`;
      if (!file) throw new Refused("missing");
    }
    return made!;
  });
}

export async function mine(sql: Database, person: string): Promise<Contribution[]> {
  const rows = await sql<Row[]>`select ${columns(sql)} ${from(sql)}
    where contributions.person = ${person} order by contributions.created_at desc limit 200`;
  return rows.map(asContribution);
}

/** What waits comes in the order in which it arrived. Of the rest, the newest comes first. */
export async function list(
  sql: Database,
  { status, page }: z.infer<typeof findContributions>,
): Promise<{ contributions: ForTeam[]; total: number }> {
  const order = status === "received" ? sql`asc` : sql`desc`;
  const rows = await sql<(Row & { total: number })[]>`
    select ${columns(sql)}, count(*) over ()::int as total ${from(sql)}
    where contributions.status = ${status} order by contributions.created_at ${order}, contributions.id
    limit ${CONTRIBUTIONS_AT_ONCE} offset ${page * CONTRIBUTIONS_AT_ONCE}`;
  return { contributions: rows.map(forTeam), total: rows[0]?.total ?? 0 };
}

export const change = (
  sql: Database,
  by: Me,
  id: string,
  { from: before, to, sort, note }: z.infer<typeof changeContribution>,
): Promise<ForTeam> => {
  if (!mayChange(by.role, before, to)) throw new Refused("forbidden");
  return sql.begin(async (tx) => {
    const [row] = await tx<Row[]>`select * from contributions where id = ${id} for update`;
    if (!row) throw new Refused("missing");
    if (row.status !== before) throw new Refused("changed");
    // What was published is taken out by those who may publish, and not beside them.
    if ((await tx`select 1 from published where contribution = ${id}`).length > 0)
      throw new Refused("forbidden");
    // Building it in does not sort it anew.
    const deciding = before !== "built" && to !== "built";
    await tx`update contributions set status = ${to}, note = ${note},
      sort = ${deciding ? (to === "accepted" ? sort! : null) : row.sort} where id = ${id}`;
    if (to !== before)
      await tx`insert into events (who, what, contribution)
        values (${by.id}, ${`contribution-${to}`}, ${id})`;
    return oneForTeam(tx, id);
  });
};

export async function oneForTeam(tx: Transaction, id: string): Promise<ForTeam> {
  const [row] = await tx<Row[]>`select ${columns(tx)} ${from(tx)} where contributions.id = ${id}`;
  return forTeam(row!);
}

/** For pictures that may not be here at all. What was said about them stays. */
export async function clear(sql: Database, store: Store, by: string, id: string) {
  const gone = await sql.begin(async (tx) => {
    const [row] =
      await tx`update contributions set cleared_at = now() where id = ${id} returning id`;
    if (!row) throw new Refused("missing");
    await takeOut(tx, by, id);
    await tx`insert into events (who, what, contribution) values (${by}, 'contribution-cleared', ${id})`;
    return tx<{ id: string }[]>`delete from files where contribution = ${id} returning id`;
  });
  await removeFiles(store, gone);
}

/** Only the team and the sender may see a file. Everybody else learns no more than that it is not there. */
export async function visibleFile(sql: Database, me: Me, id: string) {
  const [row] = await sql<
    { id: string; kind: FileOf["kind"]; packed: boolean; person: string | null }[]
  >`select files.id, files.kind, files.packed, contributions.person from files
    join contributions on contributions.id = files.contribution where files.id = ${id}`;
  if (!row || !(isTeam(me.role) || row.person === me.id)) throw new Refused("missing");
  return row;
}

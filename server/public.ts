// What everybody may see: numbers, how the server is, and the names of those who want to be seen. And the messages that people write to the project.

import type { z } from "zod";
import { isAdmin, type Me } from "../ui/src/data/account.ts";
import {
  MESSAGES_AT_ONCE,
  type changeServer,
  type findMessages,
  type Message,
  type PublicNumbers,
  type sendMessage,
  type ServerState,
} from "../ui/src/data/public.ts";
import { note } from "./accounts.ts";
import type { Database } from "./database.ts";
import { diskOf, hasRoom, type Store } from "./files.ts";
import { Refused } from "./refusal.ts";

export async function countVisit(sql: Database) {
  await sql`insert into visits (day, count) values (current_date, 1)
    on conflict (day) do update set count = visits.count + 1`;
}

async function serverState(sql: Database, store: Store): Promise<ServerState> {
  const [{ total, used, percent }, takesFiles, [paid]] = await Promise.all([
    diskOf(store),
    hasRoom(sql, store),
    // As text, because a day is no moment, and would move with the clock of the machine.
    sql<Pick<ServerState, "paidUntil" | "daysLeft">[]>`
      select paid_until::text as "paidUntil", paid_until - current_date as "daysLeft" from server`,
  ]);
  return { total, used, percent, takesFiles, ...paid! };
}
export async function payServer(
  sql: Database,
  who: string,
  { paidUntil }: z.infer<typeof changeServer>,
) {
  await sql.begin(async (tx) => {
    await tx`update server set paid_until = ${paidUntil}::text::date`;
    await note(tx, who, "server-paid", {});
  });
}

/**
 * Who is named on the home page. Somebody without a task and without an accepted contribution could write anything into their name, or
 * show any picture, so nobody would check it.
 */
const isNamed = (sql: Database) => sql`people.public and people.archived_at is null
  and (people.role <> 'contributor' or exists (select 1 from contributions
    where contributions.person = people.id and contributions.status in ('accepted', 'built')))`;

/** The picture beside a name, for its owner, administrators, and everybody else if the person is named on the home page. */
export async function readFace(sql: Database, me: Me | undefined, id: string): Promise<Buffer> {
  const [row] = await sql<{ picture: Buffer }[]>`
    select faces.picture from faces join people on people.face = faces.id
    where faces.id = ${id} and (people.id = ${me?.id ?? null}::uuid
      or ${me !== undefined && isAdmin(me.role)} or (${isNamed(sql)}))`;
  if (!row) throw new Refused("missing");
  return row.picture;
}

export async function publicNumbers(sql: Database, store: Store): Promise<PublicNumbers> {
  const [[numbers], people, server] = await Promise.all([
    sql<Omit<PublicNumbers, "people" | "server">[]>`select
      (select coalesce(sum(count), 0)::int from visits) as visits,
      (select count(distinct person)::int from contributions where status <> 'rejected') as contributors,
      (select count(*)::int from people where role = 'auditor' and archived_at is null) as auditors,
      (select count(*)::int from people where role = 'developer' and archived_at is null) as developers,
      (select count(*)::int from contributions where status <> 'rejected') as received,
      (select count(*)::int from contributions where status = 'built') as built`,
    sql<PublicNumbers["people"]>`
      select people.name, people.role, people.face, count(contributions.id)::int as accepted from people
      left join contributions on contributions.person = people.id and contributions.status in ('accepted', 'built')
      where ${isNamed(sql)} group by people.id
      order by count(contributions.id) desc, people.created_at limit 500`,
    serverState(sql, store),
  ]);
  return { ...numbers!, people: [...people], server };
}

interface Row {
  id: string;
  words: string;
  reach: string;
  person_name: string | null;
  created_at: Date;
  done_at: Date | null;
}

export async function takeMessage(
  sql: Database,
  person: string | null,
  { words, reach }: z.infer<typeof sendMessage>,
) {
  await sql`insert into messages (words, reach, person) values (${words}, ${reach}, ${person})`;
}

export async function listMessages(
  sql: Database,
  { done, page }: z.infer<typeof findMessages>,
): Promise<{ messages: Message[]; total: number }> {
  const rows = await sql<(Row & { total: number })[]>`
    select messages.*, people.name as person_name, count(*) over ()::int as total from messages
    left join people on people.id = messages.person
    where (messages.done_at is not null) = ${done === "yes"}
    order by messages.created_at desc, messages.id
    limit ${MESSAGES_AT_ONCE} offset ${page * MESSAGES_AT_ONCE}`;
  return {
    messages: rows.map((row) => ({
      id: row.id,
      words: row.words,
      reach: row.reach,
      person: row.person_name,
      created: row.created_at.toISOString(),
      done: row.done_at !== null,
    })),
    total: rows[0]?.total ?? 0,
  };
}

export async function markMessage(sql: Database, id: string, done: boolean) {
  const [row] = await sql`update messages set done_at = case when ${done} then now() end
    where id = ${id} returning id`;
  if (!row) throw new Refused("missing");
}

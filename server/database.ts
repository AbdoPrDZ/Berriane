import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

export type Database = postgres.Sql;
export type Transaction = postgres.TransactionSql;

/** Numbers of the locks, so two servers or two administrators do not get in each other's way. */
export const LOCKS = { migrations: 1, admins: 2 } as const;

export const connect = (url: string): Database =>
  postgres(url, { max: 10, connect_timeout: 5, onnotice: () => {} });

const FOLDER = join(import.meta.dirname, "migrations");

/** Brings the tables up to date. Each file runs once, in the order of the numbers. */
export async function migrate(sql: Database): Promise<string[]> {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(${LOCKS.migrations})`;
    await tx`create table if not exists migrations (name text primary key, at timestamptz not null default now())`;
    const done = new Set(
      (await tx<{ name: string }[]>`select name from migrations`).map((one) => one.name),
    );
    const open = readdirSync(FOLDER)
      .filter((name) => name.endsWith(".sql") && !done.has(name))
      .sort();
    for (const name of open) {
      await tx.unsafe(readFileSync(join(FOLDER, name), "utf8"));
      await tx`insert into migrations (name) values (${name})`;
    }
    return open;
  });
}

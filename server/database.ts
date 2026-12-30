import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import type { Settings } from "./settings.ts";

export type Database = postgres.Sql;
export type Transaction = postgres.TransactionSql;

/** Numbers of the locks, so two servers or two administrators do not get in each other's way. */
export const LOCKS = { migrations: 1, admins: 2, published: 3 } as const;

export type Place = Pick<Settings, "DB_HOST" | "DB_PORT" | "DB_NAME" | "DB_USER" | "DB_PASSWORD">;

/** In parts and not as one address, so a password may hold any sign. */
export const connect = (at: Place): Database =>
  postgres({
    host: at.DB_HOST,
    port: at.DB_PORT,
    database: at.DB_NAME,
    user: at.DB_USER,
    password: at.DB_PASSWORD,
    max: 10,
    connect_timeout: 5,
    onnotice: () => {},
  });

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

// The server for accounts:
//   npm run server

import { clean, ensureSuperAdmin } from "./accounts.ts";
import { buildApp } from "./app.ts";
import { connect, migrate } from "./database.ts";
import { googleReader } from "./google.ts";
import { readSettings } from "./settings.ts";

const settings = readSettings(process.env);
const sql = connect(settings);
const app = buildApp({
  sql,
  readGoogle: googleReader(settings.FIREBASE_PROJECT),
  settings,
  logger: true,
});

const made = await migrate(sql);
if (made.length > 0) app.log.info({ made }, "tables changed");
// Without one nobody could give roles, so the server does not start.
if (await ensureSuperAdmin(sql, settings)) app.log.info("the first super administrator was made");

const tidy = () => clean(sql).catch(() => app.log.error("old sessions could not be removed"));
await tidy();
setInterval(() => void tidy(), 24 * 60 * 60 * 1000).unref();

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => void app.close().then(() => sql.end({ timeout: 5 })));

await app.listen({ host: settings.HOST, port: settings.PORT });

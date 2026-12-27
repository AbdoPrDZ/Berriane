// The server for accounts:
//   npm run server

import { clean, ensureSuperAdmin } from "./accounts.ts";
import { buildApp } from "./app.ts";
import { connect, migrate } from "./database.ts";
import { forgetFiles, packOld, prepare } from "./files.ts";
import { googleReader } from "./google.ts";
import { readSettings } from "./settings.ts";

const settings = readSettings(process.env);
const sql = connect(settings);
const store = { folder: settings.FILES, limitGB: settings.FILES_LIMIT_GB };
const app = buildApp({
  sql,
  store,
  readGoogle: googleReader(settings.FIREBASE_PROJECT),
  settings,
  logger: true,
});

const made = await migrate(sql);
if (made.length > 0) app.log.info({ made }, "tables changed");
// Without one nobody could give roles, so the server does not start.
if (await ensureSuperAdmin(sql, settings)) app.log.info("the first super administrator was made");

await prepare(store);
const tidy = () =>
  Promise.all([clean(sql), forgetFiles(sql, store)]).catch(() =>
    app.log.error("old sessions, links or files could not be removed"),
  );
await tidy();
setInterval(() => void tidy(), 24 * 60 * 60 * 1000).unref();

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => void app.close().then(() => sql.end({ timeout: 5 })));

await app.listen({ host: settings.HOST, port: settings.PORT });

// Beside the work, because it can take minutes after the first start of this version.
packOld(sql, store).then(
  (packed) => packed.done + packed.left > 0 && app.log.info(packed, "older files made small"),
  () => app.log.error("older files could not be made small"),
);

// Makes an invitation link without an administrator. This is how the first one gets in:
//   npm run invite -- --admin

import { parseArgs } from "node:util";
import { createLink, LINK_DAYS } from "./accounts.ts";
import { connect, migrate } from "./database.ts";
import { linkAddress } from "./link.ts";
import { readSettings } from "./settings.ts";

const { values } = parseArgs({ options: { admin: { type: "boolean", default: false } } });
if (!values.admin) {
  console.error("Say what the new account may do: npm run invite -- --admin");
  process.exit(1);
}

const { DATABASE_URL, SITE } = readSettings(process.env);
const sql = connect(DATABASE_URL);
await migrate(sql);
const link = await createLink(sql, null, { kind: "invitation", name: "Admin", role: "admin" });
await sql.end();

console.log(`This link makes one administrator. It works once, for ${LINK_DAYS} days. Keep it secret:

  ${linkAddress(SITE, link.secret)}
`);

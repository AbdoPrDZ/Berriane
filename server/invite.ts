// Makes an invitation link on the server itself, for when no super administrator can sign in any more:
//   npm run invite -- --super-admin
// The first one is made by the server, from SUPER_ADMIN_USERNAME and SUPER_ADMIN_PASSWORD.

import { parseArgs } from "node:util";
import { createLink, LINK_DAYS } from "./accounts.ts";
import { connect, migrate } from "./database.ts";
import { linkAddress } from "./link.ts";
import { readSettings } from "./settings.ts";

const { values } = parseArgs({ options: { "super-admin": { type: "boolean", default: false } } });
if (!values["super-admin"]) {
  console.error("Say what the new account may do: npm run invite -- --super-admin");
  process.exit(1);
}

const settings = readSettings(process.env);
const sql = connect(settings);
await migrate(sql);
const link = await createLink(sql, null, {
  kind: "invitation",
  name: "Super admin",
  role: "super-admin",
});
await sql.end();

console.log(`This link makes one super administrator. It works once, for ${LINK_DAYS} days. Keep it secret:

  ${linkAddress(settings.SITE, link.secret)}
`);

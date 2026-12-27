import { z } from "zod";

const form = z.object({
  DB_HOST: z.string().min(1).default("127.0.0.1"),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  SITE: z.url({ protocol: /^https?$/ }).transform((address) => new URL(address).origin),
  FIREBASE_PROJECT: z
    .string()
    .regex(/^[a-z0-9-]*$/)
    .default(""),
  FIREBASE_KEY: z
    .string()
    .regex(/^[\w-]*$/)
    .default(""),
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  PROXIES: z.string().trim().default(""),
  /** Where the photographs and models of people lie, and how many gigabytes they may have. */
  FILES: z.string().trim().min(1).default("files"),
  FILES_LIMIT_GB: z.coerce.number().positive().default(5),
  // Only needed while there is no super administrator, so they are looked at then.
  SUPER_ADMIN_USERNAME: z.string().default(""),
  SUPER_ADMIN_PASSWORD: z.string().default(""),
});

export type Settings = z.infer<typeof form>;

export function readSettings(from: NodeJS.ProcessEnv): Settings {
  const { data, error } = form.safeParse(from);
  if (data) return data;
  // Only the names: a value may hold the password of the database.
  const names = [...new Set(error.issues.map((issue) => String(issue.path[0])))].join(", ");
  throw new Error(`These settings are missing or wrong: ${names}. See .env.local.example`);
}

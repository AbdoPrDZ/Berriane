import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** For links and sessions. It is so long that nobody can guess it, so a quick hash is enough. */
export const makeSecret = () => randomBytes(32).toString("base64url");
export const hashSecret = (secret: string) =>
  createHash("sha256").update(secret).digest("base64url");

/** One password takes 32 MB and about a tenth of a second. That is slow for whoever tries millions. */
const COST = { N: 2 ** 15, r: 8, p: 3 };
const LENGTH = 32;

const derive = (password: string, salt: Buffer, { N, r, p }: typeof COST) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, LENGTH, { N, r, p, maxmem: 256 * N * r }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });

/** The cost is stored too, so it can be raised later without breaking old passwords. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64"), key.toString("base64")].join(
    "$",
  );
}

const nobody = hashPassword(makeSecret());

/** Without a stored password it takes just as long, so the time does not tell which user names exist. */
export async function isPassword(password: string, stored: string | undefined): Promise<boolean> {
  const [, N, r, p, salt, key] = (stored ?? (await nobody)).split("$");
  const cost = { N: Number(N), r: Number(r), p: Number(p) };
  const found = await derive(password, Buffer.from(salt!, "base64"), cost);
  return timingSafeEqual(found, Buffer.from(key!, "base64")) && stored !== undefined;
}

const COMMON = [
  "password",
  "passwort",
  "motdepasse",
  "azertyuiop",
  "qwertyuiop",
  "qwerty",
  "azerty",
  "123456",
  "abcdef",
  "iloveyou",
  "administrator",
  "berriane",
  "ghardaia",
  "algerie",
  "algeria",
  "welcome",
  "بريان",
  "غرداية",
  "الجزائر",
];

/** Easy to guess: hardly any different letters, or little more than a common word, a number or the user name. */
export function isWeak(password: string, username: string): boolean {
  const small = password.toLowerCase();
  if (new Set(small).size < 5) return true;
  const rest = [username, ...COMMON]
    .reduce((left, word) => left.replaceAll(word, ""), small)
    .replace(/[\d\s!@#$%^&*._-]/g, "");
  return rest.length < 4;
}

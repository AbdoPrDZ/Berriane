import { positionIn, shortLink, type Position } from "../ui/src/data/position.ts";
import { Refused } from "./refusal.ts";

export type Ask = typeof fetch;

const isGoogle = ({ protocol, hostname }: URL) =>
  protocol === "https:" &&
  (hostname === "maps.app.goo.gl" ||
    hostname === "goo.gl" ||
    /^(?:[a-z]+\.)?google\.(?:com|dz|fr)$/.test(hostname));

/**
 * Where a short link of Google Maps leads. The browser may not look there itself. Only Google is ever asked, only the address it leads to
 * is read and never a page, and it stops after a few steps.
 */
export async function followLink(link: string, ask: Ask = fetch): Promise<Position> {
  let next = shortLink(link);
  for (let step = 0; next && step < 4; step++) {
    if (!isGoogle(next)) break;
    const answer = await ask(next, {
      redirect: "manual",
      signal: AbortSignal.timeout(6_000),
      headers: { "user-agent": "curl/8" },
    }).catch(() => {
      throw new Refused("position");
    });
    void answer.body?.cancel();
    const to = answer.headers.get("location");
    if (!to) break;
    const found = positionIn(to);
    if (found) return found;
    next = URL.parse(to, next) ?? undefined;
  }
  throw new Refused("position");
}

// Loads the files of the town. The browser keeps them for the next visit: works in the page and in the background.
// Their addresses hold a version made from their content (`fileAddress`), so an old file never meets a new page.

const SHELF = "berriane";
const isKept = (address: string) => new URL(address).searchParams.has("v");

/** The place where the browser keeps files. A private window or a page without a safe connection may have none. */
async function shelf(): Promise<Cache | undefined> {
  try {
    return await caches.open(SHELF);
  } catch {
    return undefined;
  }
}

export async function load(address: string): Promise<Response> {
  const kept = isKept(address) ? await shelf() : undefined;
  const known = await kept?.match(address).catch(() => undefined);
  if (known) return known;
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`${address} could not be loaded (${answer.status})`);
  // When there is no room for it, it is loaded again the next time.
  kept?.put(address, answer.clone()).catch(() => {});
  return answer;
}

/** Forgets the files of older versions. */
export async function tidy(addresses: ReadonlySet<string>) {
  const kept = await shelf();
  for (const { url } of (await kept?.keys()) ?? [])
    if (!addresses.has(url)) await kept!.delete(url);
}

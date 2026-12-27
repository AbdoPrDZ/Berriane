import { load } from "./kept.ts";

/** Loads a packed file of numbers. Works in the page and in the background. */
export async function loadBytes(address: string): Promise<Uint8Array> {
  const answer = await load(address);
  const packed = answer.body!.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(packed).arrayBuffer());
}

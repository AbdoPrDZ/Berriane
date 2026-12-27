/** Whether this browser can draw the town at all. */
export function hasWebGL2(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2");
  // A page may only have a few of these, so this one is given back at once.
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return gl !== null;
}

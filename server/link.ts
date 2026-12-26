/** Browsers do not send what stands behind the #, so the secret gets into no log. */
export const linkAddress = (site: string, secret: string) => `${site}/account/#link=${secret}`;

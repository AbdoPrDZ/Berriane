/** An address of this site. It stands at the top of its server, so every page can be opened by its address: see docker/nginx.conf. */
export const fromRoot = (path: string) => new URL(import.meta.env.BASE_URL + path, location.origin);

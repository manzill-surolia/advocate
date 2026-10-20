// Internal links must include the site's base path: "/" on a custom domain
// or locally, "/advocate/" on manzill-surolia.github.io. The deploy workflow
// passes the right base to `astro build`.
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export function href(path: string): string {
  return `${base}${path}`;
}

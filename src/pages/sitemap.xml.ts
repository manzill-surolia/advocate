import type { APIRoute } from 'astro';
import { actList, formPath, overviewPath, readingOrder, schedulePath, sectionPath } from '../lib/data';
import { href } from '../lib/url';

// One sitemap with every public page: each act's overview ("/" for BNSS) followed by its sections,
// its First Schedule and its forms (for the Acts that have them), then /about/.
// /bnss/ is left out because it duplicates "/", its canonical URL. robots.txt points here.
export const GET: APIRoute = ({ site }) => {
  const paths = [
    ...actList.flatMap((act) => [
      overviewPath(act.id),
      ...readingOrder(act.id).map((n) => sectionPath(act.id, n)),
      ...(act.schedule ? [schedulePath(act.id)] : []),
      ...act.forms.map((form) => formPath(act.id, form.number)),
    ]),
    '/about/',
  ];
  const urls = paths.map((path) => `  <url><loc>${new URL(href(path), site).href}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};

import type { APIRoute } from 'astro';
import { actList, overviewPath, readingOrder, sectionPath } from '../lib/data';
import { href } from '../lib/url';

// One sitemap with every public page: each act's overview ("/" for BNSS) followed by its sections,
// then /about/.
// /bnss/ is left out because it duplicates "/", its canonical URL. robots.txt points here.
export const GET: APIRoute = ({ site }) => {
  const paths = [
    ...actList.flatMap((act) => [overviewPath(act.id), ...readingOrder(act.id).map((n) => sectionPath(act.id, n))]),
    '/about/',
  ];
  const urls = paths.map((path) => `  <url><loc>${new URL(href(path), site).href}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};

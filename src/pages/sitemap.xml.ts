import type { APIRoute } from 'astro';
import {
  actList,
  annexPath,
  appendixPath,
  formPath,
  orderPath,
  overviewPath,
  readingOrder,
  rulePath,
  rulesOf,
  schedulePath,
  sectionPath,
} from '../lib/data';
import * as special from '../lib/special/data';
import { href } from '../lib/url';

// One sitemap with every public page: each act's overview ("/" for BNSS) followed by its sections,
// its First Schedule and its forms (for the Acts that have them), the CPC's Orders and rules, its
// Appendices and the उपाबंध; then the special Acts' catalogue (/acts/), overviews and sections; then /about/, /connector/ (the MCP connector) and /privacy/.
// /bnss/ is left out because it duplicates "/", its canonical URL. robots.txt points here.
export const GET: APIRoute = ({ site }) => {
  const paths = [
    ...actList.flatMap((act) => [
      overviewPath(act.id),
      ...readingOrder(act.id).map((n) => sectionPath(act.id, n)),
      ...(act.schedule ? [schedulePath(act.id)] : []),
      ...(act.appendices.length ? [] : act.forms.map((form) => formPath(act.id, form.number))),
      ...act.orders.flatMap((order) => [
        orderPath(act.id, order.number),
        ...rulesOf(act, order).map((rule) => rulePath(act.id, order.number, rule.rule)),
      ]),
      ...act.appendices.flatMap((appendix) => [
        appendixPath(act.id, appendix.number),
        ...appendix.forms.map((n) => formPath(act.id, n)),
      ]),
      ...(act.annex ? [annexPath(act.id)] : []),
    ]),
    // The special Acts (acts/*.json): their catalogue, each overview, then its sections.
    '/acts/',
    ...special.actList.flatMap((act) => [special.overviewPath(act.id), ...special.readingOrder(act.id).map((n) => special.sectionPath(act.id, n))]),
    '/about/',
    '/connector/',
    '/privacy/',
  ];
  const urls = paths.map((path) => `  <url><loc>${new URL(href(path), site).href}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};

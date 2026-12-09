// Checks the built site's links inside the law text: every word linked to its definition
// (class "term-ref", src/lib/terms.ts) and every "धारा N" link of the special Acts ("law-ref") must
// lead to a page that exists, and a link to a clause ("#clause-l") to an id on that page.
// Run after `npm run build`, from the repo root:
//   node scripts/check_term_links.mjs [dist]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const base = (process.env.BASE_PATH ?? '/').replace(/\/?$/, '/');
const pages = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name === 'index.html') pages.push(path);
  }
};
walk(dist);

const ids = new Map();
const idsOf = (file) => {
  if (!ids.has(file)) ids.set(file, new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  return ids.get(file);
};

const errors = [];
let links = 0;
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  for (const m of html.matchAll(/<a class="(term-ref|law-ref)" href="([^"]+)"/g)) {
    links++;
    const [path, fragment] = m[2].split('#');
    if (!path.startsWith(base)) {
      errors.push(`${page}: ${m[2]} is outside the site`);
      continue;
    }
    const file = join(dist, path.slice(base.length), 'index.html');
    if (!existsSync(file)) errors.push(`${page}: ${m[2]}: no such page`);
    else if (fragment && !idsOf(file).has(fragment)) errors.push(`${page}: ${m[2]}: no id "${fragment}" there`);
  }
}

console.log(`${links} links in the text of ${pages.length} pages checked; ${errors.length} broken.`);
if (errors.length) {
  console.error(errors.slice(0, 50).join('\n'));
  process.exit(1);
}

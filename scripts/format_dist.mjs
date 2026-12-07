// Formats every page of a built site as the build does (src/lib/format-html.mjs), in place:
//   node scripts/format_dist.mjs ../base/dist
// so that a build from before the formatting can be compared with scripts/dist_diff.py.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { formatPage } from '../src/lib/format-html.mjs';

const root = process.argv[2];
const pages = (await readdir(root, { recursive: true })).filter((file) => file.endsWith('.html'));
for (const page of pages) {
  const file = path.join(root, page);
  await writeFile(file, formatPage(await readFile(file, 'utf8')));
}
console.log(`formatted ${pages.length} pages in ${root}`);

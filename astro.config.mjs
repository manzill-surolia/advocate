import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { formatPage } from './src/lib/format-html.mjs';

/**
 * Every built page, formatted line by line (src/lib/format-html.mjs), as advocate1's pages are: the
 * page source reads one element per line. Runs after every `astro build`, however it is started
 * (npm run build, or the workflows' `npx astro build`). `npm run check:html` then validates the pages.
 */
const formatHtml = {
  name: 'format-html',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const root = fileURLToPath(dir);
      const pages = (await readdir(root, { recursive: true })).filter((file) => file.endsWith('.html'));
      for (const page of pages) {
        const file = path.join(root, page);
        await writeFile(file, formatPage(await readFile(file, 'utf8')));
      }
      logger.info(`formatted ${pages.length} pages`);
    },
  },
};

// The deploy workflow passes the real address with --site/--base (actions/configure-pages);
// this default keeps canonical URLs and the sitemap absolute in local builds.
export default defineConfig({
  site: 'https://advocate.manzill.com',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  // Readable output, as advocate1's: the HTML is formatted above and JS left unminified; CSS is
  // minified (Vite's cssMinify follows minify unless it is set).
  vite: { build: { minify: false, cssMinify: true } },
  integrations: [formatHtml],
});

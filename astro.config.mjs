import { defineConfig } from 'astro/config';

// The deploy workflow passes the real address with --site/--base (actions/configure-pages);
// this default keeps canonical URLs and the sitemap absolute in local builds.
export default defineConfig({
  site: 'https://advocate.manzill.com',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});

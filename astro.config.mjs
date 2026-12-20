import { defineConfig } from 'astro/config';
import { siteOrigin } from './scripts/site.mjs';
export default defineConfig({
  site: siteOrigin,
  output: 'static',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});

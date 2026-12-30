// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Workers Builds sets WORKERS_CI=1 and Pages sets CF_PAGES=1. A runtime
// "Variables & Secrets" SITE_URL never reaches `astro build`.
const PRODUCTION_ORIGIN = 'https://andrewchincea.com';
const onCloudflareBuild = Boolean(process.env.WORKERS_CI || process.env.CF_PAGES);
const site =
  process.env.SITE_URL?.trim().replace(/\/+$/, '') ||
  (onCloudflareBuild ? PRODUCTION_ORIGIN : 'http://localhost:4321');

// Cloudflare serves from the domain root (base '/'). GitHub Pages served this
// project repo under a sub-path, so BASE_PATH=/Personal-Portfolio/ is still supported.
const rawBase = process.env.BASE_PATH || '/';
const base = `/${rawBase.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap()],
});

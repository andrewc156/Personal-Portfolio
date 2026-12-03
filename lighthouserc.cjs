// Lighthouse CI against the static build. Uses Playwright's Chromium unless
// CHROME_PATH is set. Routes, runs and budgets (spec §7) live in
// scripts/lighthouse-budgets.cjs; see there for the median-of-three noise rule.
const path = require('node:path');
const { chromium } = require('playwright-core');
const { RUNS, resolveRoutes, buildAssert } = require('./scripts/lighthouse-budgets.cjs');

const chromePath = process.env.CHROME_PATH || chromium.executablePath();
const distDir = path.resolve(process.cwd(), 'dist');

module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      chromePath,
      numberOfRuns: RUNS,
      url: resolveRoutes(distDir, process.env.LHCI_URLS).map((p) => `http://localhost${p}`),
      settings: { chromeFlags: '--headless=new --no-sandbox' },
    },
    assert: buildAssert(),
    upload: { target: 'filesystem', outputDir: './.lighthouseci' },
  },
};

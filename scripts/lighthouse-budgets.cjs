// LHCI_URLS (comma-separated paths) narrows the set for a quick local run only.
// Lighthouse runs RUNS times per route and every assertion is judged
// on the median of those runs (LHCI's default would take the best run).
const fs = require('node:fs');
const path = require('node:path');

const RUNS = 3;

const PERFORMANCE_FLOORS = [{ pattern: '/rising-water/', minScore: 0.8 }];
const DEFAULT_PERFORMANCE = 0.9;

const KB = 1024;
const MEDIAN = { aggregationMethod: 'median' };

const COMMON = {
  'categories:accessibility': ['error', { minScore: 0.95, ...MEDIAN }],
  'categories:best-practices': ['error', { minScore: 0.95, ...MEDIAN }],
  'categories:seo': ['error', { minScore: 0.95, ...MEDIAN }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.05, ...MEDIAN }],
  // Page JavaScript ≤ 120 KB gzip (transfer size; data is fetched, not script).
  'resource-summary:script:size': ['error', { maxNumericValue: 120 * KB, ...MEDIAN }],
  'resource-summary:third-party:count': ['error', { maxNumericValue: 0, ...MEDIAN }],
};

const ROUTE_EXTRAS = [
  {
    pattern: '/rising-water/',
    assertions: {
      'resource-summary:total:size': ['error', { maxNumericValue: 3 * KB * KB, ...MEDIAN }],
    },
  },
];

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function listRoutes(distDir) {
  const routes = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) {
        const rel = path.relative(distDir, full).split(path.sep).join('/');
        routes.push(rel === 'index.html' ? '/' : '/' + rel.replace(/(^|\/)index\.html$/, '$1'));
      }
    }
  };
  if (!fs.existsSync(distDir)) {
    throw new Error(`Lighthouse: ${distDir} does not exist. Run npm run build first.`);
  }
  walk(distDir);
  if (!routes.length) throw new Error(`Lighthouse: no HTML pages found in ${distDir}.`);
  return routes.sort();
}

function resolveRoutes(distDir, envUrls) {
  if (envUrls && envUrls.trim()) {
    return envUrls
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
  }
  return listRoutes(distDir);
}

function buildAssert() {
  // Match the entire pathname so the Colorado exception cannot extend to generated terrain.
  const floored = PERFORMANCE_FLOORS.map(
    ({ pattern }) => `https?://[^/?#]+${escapeRegExp(pattern)}(?:[?#].*)?$`,
  );
  const performance = (minScore) => ({
    'categories:performance': ['error', { minScore, ...MEDIAN }],
  });
  return {
    assertMatrix: [
      { matchingUrlPattern: '.*', assertions: COMMON },
      ...PERFORMANCE_FLOORS.map((f, i) => ({
        matchingUrlPattern: `^${floored[i]}`,
        assertions: performance(f.minScore),
      })),
      {
        matchingUrlPattern: `^${floored.map((p) => `(?!${p})`).join('')}`,
        assertions: performance(DEFAULT_PERFORMANCE),
      },
      ...ROUTE_EXTRAS.map((r) => ({
        matchingUrlPattern: escapeRegExp(r.pattern),
        assertions: r.assertions,
      })),
    ],
  };
}

module.exports = {
  RUNS,
  PERFORMANCE_FLOORS,
  DEFAULT_PERFORMANCE,
  listRoutes,
  resolveRoutes,
  buildAssert,
};

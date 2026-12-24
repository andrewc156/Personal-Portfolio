// Spec §7 Lighthouse budgets, as LHCI collect and assert options (Issue #54).
//
// Route set: every HTML page in the built dist/ (each index.html plus 404.html),
// so a new research page is measured without editing this file. LHCI_URLS
// (comma-separated paths) narrows the set for a quick local run only; CI never
// sets it.
//
// Noise rule: Lighthouse runs RUNS times per route and every assertion is judged
// on the median of those runs (LHCI's default would take the best run). One slow
// outlier can't fail a route, and one lucky run can't pass it: a route fails
// when two of its three runs miss the budget. This matches the checker protocol
// in DECISIONS #50 (judge on the median of at least three runs).
const fs = require('node:fs');
const path = require('node:path');

const RUNS = 3;

// Performance exceptions apply to exact paths in the final URL.
const PERFORMANCE_FLOORS = [{ pattern: '/rising-water/', minScore: 0.8 }];
const DEFAULT_PERFORMANCE = 0.9;

const KB = 1024;
const MEDIAN = { aggregationMethod: 'median' };

// Budgets every route must meet.
const COMMON = {
  'categories:accessibility': ['error', { minScore: 0.95, ...MEDIAN }],
  'categories:best-practices': ['error', { minScore: 0.95, ...MEDIAN }],
  'categories:seo': ['error', { minScore: 0.95, ...MEDIAN }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.05, ...MEDIAN }],
  // Page JavaScript ≤ 120 KB gzip (transfer size; data is fetched, not script).
  'resource-summary:script:size': ['error', { maxNumericValue: 120 * KB, ...MEDIAN }],
  // No runtime requests to third-party origins.
  'resource-summary:third-party:count': ['error', { maxNumericValue: 0, ...MEDIAN }],
};

// Extra budgets for one route.
const ROUTE_EXTRAS = [
  {
    pattern: '/rising-water/',
    // Explorer: ≤ 3 MB transferred, including the Colorado data.
    assertions: {
      'resource-summary:total:size': ['error', { maxNumericValue: 3 * KB * KB, ...MEDIAN }],
    },
  },
];

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Public paths for every HTML file under distDir, sorted. */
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

/** Paths to audit: LHCI_URLS when set, otherwise every page in distDir. */
function resolveRoutes(distDir, envUrls) {
  if (envUrls && envUrls.trim()) {
    return envUrls
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
  }
  return listRoutes(distDir);
}

/** LHCI assert options: one matrix entry per budget group, each judged on the median run value. */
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
      // Every route no floor pattern matches.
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

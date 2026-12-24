import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const runs = {};
for (const f of readdirSync('.lighthouseci')
  .filter((f) => /^lhr-.*\.json$/.test(f))
  .sort()) {
  const r = JSON.parse(readFileSync('.lighthouseci/' + f, 'utf8'));
  const route = new URL(r.finalUrl).pathname;
  const cats = r.categories;
  const a = r.audits;
  const rows = a['resource-summary'].details.items;
  const val = (k, x) => rows.find((i) => i.resourceType === k)?.[x] || 0;
  (runs[route] ??= []).push([
    ...[cats.performance, cats.accessibility, cats['best-practices'], cats.seo].map((x) =>
      Math.round(x.score * 100),
    ),
    a['cumulative-layout-shift'].numericValue,
    val('script', 'transferSize'),
    val('third-party', 'requestCount'),
    val('total', 'transferSize'),
    a['largest-contentful-paint'].numericValue,
    a['total-blocking-time'].numericValue,
  ]);
}
const summary = {};
for (const route in runs) {
  const m = runs[route][0].map((_, col) => runs[route].map((x) => x[col]).sort((a, b) => a - b)[1]);
  if (runs[route].length < 3) continue;
  summary[route] = m;
  const failed =
    m[0] < (route === '/rising-water/' ? 80 : 90) ||
    m.slice(1, 4).some((x) => x < 95) ||
    m[4] >= 0.05 ||
    m[5] > 122880 ||
    m[6] !== 0 ||
    (route === '/rising-water/' && m[7] > 3145728);
  console.log(
    route,
    runs[route].map((x) => x[0]).join(','),
    m.slice(0, 4).join('/'),
    'cls',
    m[4].toFixed(6),
    'script',
    m[5],
    'third',
    m[6],
    'transfer',
    m[7],
    failed ? 'FAIL' : 'ok',
  );
}
if (Object.keys(summary).length === 11)
  writeFileSync(
    'docs/checks/F31/attempt-' + (process.env.F31_ATTEMPT || '1') + '/lighthouse.report.json',
    JSON.stringify({ runs, summary }, null, 2),
  );

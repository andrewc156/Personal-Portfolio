// Issue #54 checker: independent per-route median summary of LHRs in a directory.
// Usage: node issue54-summary.mjs <dir-with-lhr-*.json>
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter((f) => /^lhr-.*\.json$/.test(f));
const byUrl = new Map();
for (const f of files) {
  const lhr = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const u = new URL(lhr.finalDisplayedUrl || lhr.finalUrl).pathname;
  const rs = Object.fromEntries(lhr.audits['resource-summary'].details.items.map((i) => [i.resourceType, i]));
  // Independent third-party count: requests whose origin differs from the page origin.
  const origin = new URL(lhr.finalDisplayedUrl || lhr.finalUrl).origin;
  const reqs = lhr.audits['network-requests'].details.items;
  const offOrigin = reqs.filter((r) => !r.url.startsWith('data:') && !r.url.startsWith('blob:') && new URL(r.url).origin !== origin);
  const scriptReqs = reqs.filter((r) => r.resourceType === 'Script');
  const row = {
    perf: lhr.categories.performance.score,
    a11y: lhr.categories.accessibility.score,
    bp: lhr.categories['best-practices'].score,
    seo: lhr.categories.seo.score,
    cls: lhr.audits['cumulative-layout-shift'].numericValue,
    scriptKB: rs.script.transferSize / 1024,
    scriptRawKB: scriptReqs.reduce((s, r) => s + (r.resourceSize || 0), 0) / 1024,
    scriptEncoded: scriptReqs.map((r) => r.transferSize < (r.resourceSize || 0)).every(Boolean) || scriptReqs.length === 0,
    totalKB: rs.total.transferSize / 1024,
    thirdParty: rs['third-party'] ? rs['third-party'].requestCount : 'MISSING',
    offOrigin: offOrigin.length,
    types: [...new Set(reqs.map((r) => r.resourceType))].join('/'),
    workerOrOther: reqs.filter((r) => /\.m?js(\?|$)/.test(r.url) && r.resourceType !== 'Script').map((r) => `${path.basename(new URL(r.url).pathname)}:${r.resourceType}:${(r.transferSize / 1024).toFixed(1)}KB`).join(','),
  };
  if (!byUrl.has(u)) byUrl.set(u, []);
  byUrl.get(u).push(row);
}
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };
const out = [];
for (const [u, rows] of [...byUrl].sort()) {
  const m = (k) => med(rows.map((r) => r[k]));
  out.push({
    route: u, runs: rows.length,
    perfRuns: rows.map((r) => Math.round(r.perf * 100)).join(','),
    perf: Math.round(m('perf') * 100), a11y: Math.round(m('a11y') * 100), bp: Math.round(m('bp') * 100), seo: Math.round(m('seo') * 100),
    cls: m('cls').toFixed(4), scriptKB: m('scriptKB').toFixed(1), scriptRawKB: m('scriptRawKB').toFixed(1),
    allScriptsCompressed: rows.every((r) => r.scriptEncoded), totalKB: m('totalKB').toFixed(1),
    thirdParty: rows.map((r) => r.thirdParty).join(','), offOrigin: rows.map((r) => r.offOrigin).join(','),
    jsNotScript: rows[0].workerOrOther || '-',
  });
}
console.table(out);

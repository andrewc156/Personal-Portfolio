// Issue #54 checker: replay the real config's assertions over real LHRs with
// includePassedAssertions, listing each route's assertions, actual median values and pass state.
// Usage (from repo root): node docs/checks/tools/issue54-assert-count.cjs <lhr-dir>
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const { getAllAssertionResults } = require(path.join(root, 'node_modules/@lhci/utils/src/assertions.js'));
const cfg = require(path.join(root, 'lighthouserc.cjs'));
const dir = process.argv[2];
const lhrs = fs.readdirSync(dir).filter((f) => /^lhr-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
const res = getAllAssertionResults({ ...cfg.ci.assert, includePassedAssertions: true }, lhrs);
const by = {};
for (const r of res) {
  const u = new URL(r.url).pathname;
  (by[u] ||= []).push(`${r.auditId}${r.auditProperty ? ':' + r.auditProperty : ''} ${r.name} ${r.operator}${r.expected} actual=${Number(r.actual).toFixed(3)} ${r.passed ? 'ok' : 'FAIL'} [${r.level}]`);
}
for (const [u, rows] of Object.entries(by).sort()) {
  console.log(`${u} (${rows.length} assertions, perf asserts=${rows.filter((x) => x.startsWith('categories:performance')).length})`);
  for (const x of rows) console.log('   ' + x);
}

// Issue #54 checker negative proof B: real config and real budgets, unchanged.
// Only the CPU slowdown is raised so the pages genuinely score lower, to show a real
// sub-floor score fails the run. Reports go to NEG_OUT. Run from repo root.
const path = require('node:path');
const cfg = require(path.join(process.cwd(), 'lighthouserc.cjs'));
cfg.ci.collect.settings = {
  ...cfg.ci.collect.settings,
  throttling: { cpuSlowdownMultiplier: Number(process.env.NEG_CPU || 20) },
};
cfg.ci.upload = { target: 'filesystem', outputDir: process.env.NEG_OUT };
module.exports = cfg;

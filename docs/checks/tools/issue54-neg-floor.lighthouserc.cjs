// Issue #54 checker negative proof A: real config, explorer floor tightened to 0.97
// via the real budgets module (its exported PERFORMANCE_FLOORS array is the one
// buildAssert reads). Reports go to NEG_OUT, not .lighthouseci. Run from repo root.
const path = require('node:path');
const budgets = require(path.join(process.cwd(), 'scripts/lighthouse-budgets.cjs'));
budgets.PERFORMANCE_FLOORS[0].minScore = 0.97;
const cfg = require(path.join(process.cwd(), 'lighthouserc.cjs'));
cfg.ci.upload = { target: 'filesystem', outputDir: process.env.NEG_OUT };
module.exports = cfg;

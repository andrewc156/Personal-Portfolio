// Issue #50: cross-tab adopt starts no transitions (motion allowed), with a positive control.
import { chromium } from '@playwright/test';
const BASE = 'http://localhost:4321';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch();
const ctx = await b.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 800 } });
const a = await ctx.newPage();
await a.goto(`${BASE}/garden/`);
const o = await ctx.newPage();
await o.goto(`${BASE}/cv/`);
await a.evaluate(() => { window.__t = 0; document.addEventListener('transitionrun', () => window.__t++, true); });
await o.locator('[data-theme-toggle]').click();
await sleep(600);
const adopt = await a.evaluate(() => [window.__t, document.documentElement.dataset.theme]);
// Positive control: flip data-theme directly (no data-theme-switching guard).
await a.evaluate(() => { window.__t = 0; document.documentElement.dataset.theme = 'light'; });
await sleep(600);
const control = await a.evaluate(() => window.__t);
console.log(`adopt transitions=${adopt[0]} theme=${adopt[1]}; unguarded control transitions=${control}`);
await b.close();

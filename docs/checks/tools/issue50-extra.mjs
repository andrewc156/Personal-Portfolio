// Issue #50 extra: other hero modes follow a cross-tab change; adopt starts no CSS transitions (F28).
import { chromium } from '@playwright/test';
const BASE = 'http://localhost:4321';
const OUT = new URL('../Issue50/attempt-1/', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lum = (p) => p.evaluate(() => {
  const c = document.querySelector('[data-hero-map]');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let s = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { if (d[i+3] < 128) continue; s += (d[i]+d[i+1]+d[i+2])/3; n++; }
  return n ? Math.round(s/n) : -1;
});
const b = await chromium.launch();
const ctx = await b.newContext({ colorScheme: 'light', reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
const a = await ctx.newPage();
await a.goto(`${BASE}/`);
await sleep(800);
const modes = await a.$$eval('#hero-mode option', (os) => os.map((o) => o.value));
console.log('modes', modes);
const o = await ctx.newPage();
await o.goto(`${BASE}/cv/`);
let fail = 0;
for (const m of modes.slice(1)) {
  await a.bringToFront();
  await a.selectOption('#hero-mode', m);
  await sleep(1500);
  const before = await lum(a);
  const cur = await o.evaluate(() => localStorage.getItem('theme'));
  await o.locator('[data-theme-toggle]').click();
  await a.bringToFront();
  await sleep(1500);
  const after = await lum(a);
  const attr = await a.evaluate(() => document.documentElement.dataset.theme);
  await a.locator('.hero__map').screenshot({ path: `${OUT}chromium-hero-${m}-after-${attr}.png` });
  const ok = after !== before;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} mode=${m} prev=${cur} now=${attr} lum ${before} -> ${after}`);
}
// F28: no running transitions right after a cross-tab adopt.
await a.bringToFront();
await a.evaluate(() => { window.__t = 0; document.addEventListener('transitionrun', () => window.__t++, true); });
await o.locator('[data-theme-toggle]').click();
await sleep(600);
const t = await a.evaluate(() => window.__t);
console.log(`${t === 0 ? 'PASS' : 'FAIL'} transitionrun events after cross-tab adopt: ${t}`);
if (t) fail++;
await b.close();
process.exit(fail ? 1 : 0);

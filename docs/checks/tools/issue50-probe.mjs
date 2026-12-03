// Issue #50 checker probe: cross-tab theme adoption, canvases, OS-following, blocked storage.
// Usage: node docs/checks/tools/issue50-probe.mjs [chromium|firefox|webkit] (preview on 4321)
import { chromium, firefox, webkit } from '@playwright/test';

const BASE = 'http://localhost:4321';
const name = process.argv[2] ?? 'chromium';
const bt = { chromium, firefox, webkit }[name];
const OUT = new URL('../Issue50/attempt-1/', import.meta.url).pathname;
const results = [];
const ok = (label, cond, detail = '') => {
  results.push({ label, pass: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} [${name}] ${label} ${detail}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const state = (p) =>
  p.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-theme'),
    pressed: document.querySelector('[data-theme-toggle]')?.getAttribute('aria-pressed'),
    bg: getComputedStyle(document.body).backgroundColor,
    stored: (() => {
      try {
        return localStorage.getItem('theme');
      } catch {
        return 'BLOCKED';
      }
    })(),
  }));

// Mean luminance of a canvas's opaque pixels (0..255), or null.
const canvasLum = (p, sel) =>
  p.evaluate((sel) => {
    const c = document.querySelector(sel);
    if (!c || !c.width || !c.height) return null;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let s = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 16) {
      if (d[i + 3] < 128) continue;
      s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      n++;
    }
    return n ? Math.round(s / n) : -1;
  }, sel);

const browser = await bt.launch();
try {
  // 1. Cross-tab on a content page, light OS.
  {
    const ctx = await browser.newContext({ colorScheme: 'light', reducedMotion: 'reduce' });
    const a = await ctx.newPage();
    await a.goto(`${BASE}/garden/`);
    const b = await ctx.newPage();
    await b.goto(`${BASE}/cv/`);
    const s0 = await state(a);
    await b.locator('[data-theme-toggle]').click();
    await sleep(400);
    const s1 = await state(a);
    ok('garden adopts dark from cv', s1.attr === 'dark' && s1.pressed === 'true', JSON.stringify([s0, s1]));
    ok('garden background changed', s0.bg !== s1.bg, `${s0.bg} -> ${s1.bg}`);
    await b.evaluate(() => localStorage.clear()); // key null event
    await sleep(400);
    const s2 = await state(a);
    ok('clear() -> follow OS (light)', s2.attr === null && s2.pressed === 'false', JSON.stringify(s2));
    // invalid value -> follow OS
    await b.evaluate(() => localStorage.setItem('theme', 'dark'));
    await sleep(300);
    await b.evaluate(() => localStorage.setItem('theme', 'banana'));
    await sleep(300);
    const s3 = await state(a);
    ok('invalid stored value -> follow OS', s3.attr === null && s3.pressed === 'false', JSON.stringify(s3));
    // unrelated key does nothing
    await b.evaluate(() => localStorage.setItem('theme', 'dark'));
    await sleep(300);
    await a.evaluate(() => document.documentElement.setAttribute('data-x', '1'));
    await b.evaluate(() => localStorage.setItem('other', '1'));
    await sleep(300);
    ok('unrelated key keeps dark', (await state(a)).attr === 'dark');
    await ctx.close();
  }

  // 2. OS-following: dark OS, stored removed elsewhere; toggling OS after adopt still works.
  {
    const ctx = await browser.newContext({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const a = await ctx.newPage();
    await a.goto(`${BASE}/`);
    const b = await ctx.newPage();
    await b.goto(`${BASE}/cv/`);
    let s = await state(a);
    ok('OS dark default: no attr, pressed true', s.attr === null && s.pressed === 'true', JSON.stringify(s));
    await b.locator('[data-theme-toggle]').click(); // -> light stored
    await sleep(400);
    s = await state(a);
    ok('OS dark, other tab chose light', s.attr === 'light' && s.pressed === 'false', JSON.stringify(s));
    await b.evaluate(() => localStorage.removeItem('theme'));
    await sleep(400);
    s = await state(a);
    ok('removal -> back to OS dark', s.attr === null && s.pressed === 'true', JSON.stringify(s));
    await a.emulateMedia({ colorScheme: 'light' });
    await sleep(300);
    s = await state(a);
    ok('OS change still followed after adopt', s.attr === null && s.pressed === 'false', JSON.stringify(s));
    await ctx.close();
  }

  // 3. Canvas follows cross-tab change: hero on / and explorer on /rising-water/.
  for (const [path, sels] of [
    ['/', ['[data-hero-strip]', '[data-hero-map]']],
    ['/rising-water/', ['[data-ex-strip]', '[data-ex-map]']],
  ]) {
    const ctx = await browser.newContext({
      colorScheme: 'light',
      reducedMotion: 'reduce',
      viewport: { width: 1280, height: 800 },
    });
    const a = await ctx.newPage();
    await a.goto(`${BASE}${path}`);
    await a.locator(sels[0]).scrollIntoViewIfNeeded();
    await sleep(1500);
    const before = await Promise.all(sels.map((s) => canvasLum(a, s)));
    const tag = path === '/' ? 'home' : 'rising-water';
    await a.locator(sels[0]).screenshot({ path: `${OUT}${name}-${tag}-strip-before.png` });
    const b = await ctx.newPage();
    await b.goto(`${BASE}/cv/`);
    await b.locator('[data-theme-toggle]').click();
    await a.bringToFront();
    await sleep(1500);
    const after = await Promise.all(sels.map((s) => canvasLum(a, s)));
    await a.locator(sels[0]).screenshot({ path: `${OUT}${name}-${tag}-strip-after.png` });
    await a.screenshot({ path: `${OUT}${name}-${tag}-after-crosstab-dark.png` });
    // Reference: fresh load in dark.
    const r = await ctx.newPage();
    await r.goto(`${BASE}${path}`);
    await r.locator(sels[0]).scrollIntoViewIfNeeded();
    await sleep(1500);
    const ref = await Promise.all(sels.map((s) => canvasLum(r, s)));
    const st = await state(a);
    ok(
      `${path} canvases redrew to match a fresh dark load`,
      st.attr === 'dark' && before[0] !== null && Math.abs(after[0] - before[0]) > 20 && Math.abs(after[0] - ref[0]) < 15 && Math.abs(after[1] - ref[1]) < 15,
      `lum strip before=${before[0]} after=${after[0]} freshDark=${ref[0]}; map before=${before[1]} after=${after[1]} freshDark=${ref[1]}`,
    );
    await ctx.close();
  }

  // 4. Blocked storage (getItem/setItem throw): toggle works; re-checks keep in-tab choice.
  {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    await ctx.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
      Storage.prototype.setItem = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
    });
    const a = await ctx.newPage();
    const errs = [];
    a.on('pageerror', (e) => errs.push(String(e)));
    await a.goto(`${BASE}/`);
    let s = await state(a);
    ok('blocked: follows OS on load', s.attr === null && s.pressed === 'false', JSON.stringify(s));
    await a.locator('[data-theme-toggle]').click();
    await a.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }));
    });
    await sleep(300);
    s = await state(a);
    ok('blocked: in-tab dark survives re-checks', s.attr === 'dark' && s.pressed === 'true', JSON.stringify(s));
    ok('blocked: no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  // 5. visibilitychange path: same-document write (no storage event), then visibility event.
  {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const a = await ctx.newPage();
    await a.goto(`${BASE}/`);
    await a.evaluate(() => localStorage.setItem('theme', 'dark'));
    await sleep(200);
    const pre = await state(a);
    await a.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await sleep(200);
    const s = await state(a);
    ok('visibilitychange (visible) adopts', pre.attr === null && s.attr === 'dark' && s.pressed === 'true', JSON.stringify([pre, s]));
    await ctx.close();
  }

  // 6. Real bfcache: navigate away, change pref in other tab, go back.
  {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const a = await ctx.newPage();
    await a.goto(`${BASE}/garden/`);
    await a.evaluate(() => {
      window.__marker = 1;
      window.addEventListener('pageshow', (e) => (window.__persisted = e.persisted));
    });
    await a.goto(`${BASE}/cv/`);
    const b = await ctx.newPage();
    await b.goto(`${BASE}/cv/`);
    await b.locator('[data-theme-toggle]').click();
    await b.close();
    await a.goBack();
    await sleep(500);
    const info = await a.evaluate(() => ({ marker: window.__marker, persisted: window.__persisted }));
    const s = await state(a);
    ok(
      'back navigation shows stored dark',
      s.attr === 'dark' && s.pressed === 'true',
      `${JSON.stringify(s)} bfcache=${JSON.stringify(info)}`,
    );
    await ctx.close();
  }
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.pass).length;
console.log(`${name}: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

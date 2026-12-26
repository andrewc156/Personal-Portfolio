import { test, expect, type Page } from '@playwright/test';
import { RIVERNETS_POSTER } from './content';

/**
 * F8/F24 response headers. Production is the Worker in worker/ (wrangler.jsonc), which
 * applies the rules from dist/_headers itself. `astro preview` serves neither, so this
 * spec only runs against `wrangler dev` and skips unless HEADERS_BASE_URL is set:
 *
 *   npm run build                      # astro build + scripts/write-headers.mjs
 *   npx wrangler dev --config wrangler.jsonc --local --port 8788
 *   HEADERS_BASE_URL=http://localhost:8788 npx playwright test e2e/headers.spec.ts
 *
 * Setting HEADERS_BASE_URL also disables Playwright's Astro preview server.
 */

const BASE = (process.env.HEADERS_BASE_URL ?? '').replace(/\/$/, '');
test.skip(!BASE, 'set HEADERS_BASE_URL to the local Cloudflare Worker origin');

const PAGES = [
  '/',
  '/garden/',
  '/research/',
  '/research/water-quality/',
  RIVERNETS_POSTER,
  '/research/number-theory/',
  '/research/spectral-fractals/',
  '/cv/',
  '/about/',
  '/rising-water/',
  '/rising-water/terrain/',
];

const SECURITY: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cross-origin-opener-policy': 'same-origin',
  'x-frame-options': 'DENY',
};

// Cloudflare Web Analytics is the only third-party origin (DECISIONS #88).
const ANALYTICS_SCRIPT = 'https://static.cloudflareinsights.com';
const ANALYTICS_CONNECT = 'https://cloudflareinsights.com';

const REQUIRED_CSP = [
  "default-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  `connect-src 'self' ${ANALYTICS_CONNECT};`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
];

function directives(csp: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const part of csp.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) map.set(name, values);
  }
  return map;
}

function expectSecurityHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(SECURITY)) expect(headers[name], name).toBe(value);
  expect(headers['permissions-policy']).toMatch(/camera=\(\)/);
  expect(headers['permissions-policy']).toMatch(/microphone=\(\)/);
  expect(headers['permissions-policy']).toMatch(/geolocation=\(\)/);
  const csp = headers['content-security-policy'] ?? '';
  for (const d of REQUIRED_CSP) expect(csp, d).toContain(d);
  expect(csp).not.toMatch(/__INLINE_|unsafe-inline|unsafe-eval|\*/);
  // Exactly two origins, each in exactly one directive.
  expect(csp.match(/https?:\/\/[^\s;]+/g)).toEqual([ANALYTICS_SCRIPT, ANALYTICS_CONNECT]);
  const d = directives(csp);
  expect(d.get('connect-src')).toEqual(["'self'", ANALYTICS_CONNECT]);
  for (const name of ['script-src', 'style-src']) {
    const values = d.get(name) ?? [];
    expect(values[0], `${name} starts with 'self'`).toBe("'self'");
    const rest = name === 'script-src' ? values.slice(2) : values.slice(1);
    if (name === 'script-src') expect(values[1]).toBe(ANALYTICS_SCRIPT);
    for (const v of rest) expect(v).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/);
  }
}

async function watchCsp(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      w.__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
}

const violations = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);

test.describe('response headers', () => {
  test('HTML pages: security headers, CSP, revalidated', async ({ request }) => {
    for (const path of PAGES) {
      const res = await request.get(BASE + path);
      expect(res.status(), path).toBe(200);
      const h = res.headers();
      expectSecurityHeaders(h);
      expect(h['cache-control'], path).toBe('public, max-age=0, must-revalidate');
    }
  });

  test('/_astro/* is immutable for a year', async ({ request }) => {
    const html = await (await request.get(`${BASE}/`)).text();
    const assets = [...html.matchAll(/(?:src|href)="(\/_astro\/[^"]+)"/g)].map((m) => m[1]);
    expect(assets.length).toBeGreaterThan(0);
    for (const a of new Set(assets)) {
      const res = await request.get(BASE + a);
      expect(res.status(), a).toBe(200);
      expect(res.headers()['cache-control'], a).toBe('public, max-age=31536000, immutable');
      expectSecurityHeaders(res.headers());
    }
  });

  test('/data/*, /og/* and the favicon: one day, then revalidate', async ({ request }) => {
    for (const path of [
      '/data/colorado/meta.json',
      '/data/colorado/barcode.json',
      '/data/colorado/grid.f32',
      '/data/colorado/hillshade.webp',
      '/og/social-card.png',
      '/favicon.svg',
    ]) {
      const res = await request.get(BASE + path);
      expect(res.status(), path).toBe(200);
      expect(res.headers()['cache-control'], path).toBe('public, max-age=86400, must-revalidate');
    }
  });

  test('the Colorado grid has one binary type on GET and HEAD and revalidates', async ({
    request,
  }) => {
    const url = BASE + '/data/colorado/grid.f32';
    const grid = await request.get(url);
    const head = await request.head(url);
    for (const res of [grid, head]) {
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toBe('application/octet-stream');
    }
    const etag = grid.headers()['etag'];
    expect(etag).toBeTruthy();
    expect(head.headers()['etag']).toBe(etag);
    const again = await request.get(url, { headers: { 'If-None-Match': etag } });
    expect(again.status()).toBe(304);
    expect(again.headers()['cache-control']).toBe('public, max-age=86400, must-revalidate');
  });

  test('unknown route: custom 404 page with status 404 and the same headers', async ({
    request,
  }) => {
    for (const path of ['/no-such-page-f8/', '/no-such-page-f24', '/research/no-such-area/']) {
      const res = await request.get(BASE + path);
      expect(res.status(), path).toBe(404);
      const body = await res.text();
      expect(body, path).toContain('Page not found');
      expect(body, path).toContain('Go to the home page');
      expectSecurityHeaders(res.headers());
    }
  });

  test('the error document and its aliases finish at a branded 404', async ({ request }) => {
    for (const path of ['/404', '/404/', '/404.html', '/404?ref=link']) {
      for (const method of ['GET', 'HEAD']) {
        const res = await request.fetch(BASE + path, { method });
        expect(new URL(res.url()).pathname, path).toBe('/404');
        expect(res.status(), path).toBe(404);
        expect(res.headers()['content-type']).toContain('text/html');
        expectSecurityHeaders(res.headers());
        if (method === 'HEAD') expect(await res.body()).toHaveLength(0);
        else {
          const html = await res.text();
          expect(html).toContain('This page has gone under water.');
          expect(html).toMatch(/<a\b[^>]*href="\/"[^>]*>\s*Go to the home page/);
        }
      }
    }
  });

  test('a matching ETag validates only existing pages and assets', async ({ request }) => {
    for (const [path, status] of [
      ['/research/no-such-area/?ref=link', 404],
      ['/_astro/missing.css', 404],
      ['/404', 404],
      ['/research/?ref=/404', 200],
      ['/favicon.svg?v=1', 200],
    ] as const) {
      const url = BASE + path;
      const first = await request.get(url);
      expect(first.status(), path).toBe(status);
      const etag = first.headers()['etag'];
      expect(etag, path).toBeTruthy();
      for (const method of ['GET', 'HEAD']) {
        const res = await request.fetch(url, { method, headers: { 'If-None-Match': etag } });
        expect(res.status(), path).toBe(status === 404 ? 404 : 304);
        expectSecurityHeaders(res.headers());
        if (method === 'GET' && status === 404) {
          expect(await res.text(), path).toContain('This page has gone under water.');
          expect(await res.text(), path).toBe(await first.text());
        } else expect(await res.body(), path).toHaveLength(0);
      }
    }
  });

  test('trailing-slash redirect and HEAD/conditional requests still work', async ({ request }) => {
    const bare = await request.get(`${BASE}/rising-water`, { maxRedirects: 0 });
    expect(bare.status()).toBe(307);
    expect(bare.headers()['location']).toMatch(/\/rising-water\/$/);
    const head = await request.head(`${BASE}/`);
    expect(head.status()).toBe(200);
    expectSecurityHeaders(head.headers());
    const etag = head.headers()['etag'];
    expect(etag).toBeTruthy();
    const again = await request.get(`${BASE}/`, { headers: { 'If-None-Match': etag } });
    expect(again.status()).toBe(304);
  });

  test('the Worker adds security headers and CSP to its canonical redirect', async ({
    request,
  }) => {
    const res = await request.get(`${BASE}/about/?x=1`, {
      headers: { host: 'www.andrewchincea.com' },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(301);
    const headers = res.headers();
    expect(headers.location).toBe('https://andrewchincea.com/about/?x=1');
    // The Worker creates this response before fetching any asset.
    expectSecurityHeaders(headers);
  });

  test('the local origin is never redirected to the production host', async ({ request }) => {
    const res = await request.get(`${BASE}/about/?x=1`, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
  });
});

test.describe('CSP in the browser', () => {
  test('every page renders with zero CSP violations', async ({ page }) => {
    await watchCsp(page);
    for (const path of [...PAGES, '/no-such-page-f8/']) {
      await page.goto(BASE + path);
      await page.waitForLoadState('load');
      expect(await violations(page), path).toEqual([]);
    }
  });

  test('theme script runs: a stored theme is applied on load', async ({ page }) => {
    await watchCsp(page);
    await page.goto(`${BASE}/about/`);
    await page.evaluate(() => localStorage.setItem('theme', 'dark'));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await violations(page)).toEqual([]);
  });

  test('explorer verifies its data and handles form submissions under the CSP', async ({
    page,
  }) => {
    await watchCsp(page);
    await page.goto(`${BASE}/rising-water/`);
    await page.waitForFunction(
      () => document.querySelector<HTMLElement>('[data-explorer]')?.dataset.ready === 'true',
      null,
      { timeout: 30_000 },
    );
    const root = page.locator('[data-explorer]');
    await expect(root).toHaveAttribute('data-match', 'true');
    expect(
      await page.locator('.ex-map').evaluate((el) => getComputedStyle(el).aspectRatio),
    ).not.toBe('auto');
    const prevented = await page.locator('form.ex-controls').evaluate((f) => {
      const ev = new Event('submit', { cancelable: true });
      f.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    expect(prevented).toBe(true);
    expect(await violations(page)).toEqual([]);
  });

  test('negative control: injected inline script and style are blocked', async ({ page }) => {
    await watchCsp(page);
    await page.goto(`${BASE}/`);
    const result = await page.evaluate(async () => {
      const w = window as unknown as { __injected?: boolean };
      const s = document.createElement('script');
      s.textContent = 'window.__injected = true';
      document.body.append(s);
      const d = document.createElement('div');
      d.setAttribute('style', 'color: rgb(1, 2, 3)');
      document.body.append(d);
      await new Promise((r) => setTimeout(r, 100));
      return { ran: w.__injected === true, color: getComputedStyle(d).color };
    });
    expect(result.ran).toBe(false);
    expect(result.color).not.toBe('rgb(1, 2, 3)');
    expect((await violations(page)).length).toBeGreaterThanOrEqual(2);
  });
});

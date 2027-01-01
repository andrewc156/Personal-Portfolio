import { expect, test, type Page } from '@playwright/test';

test.use({
  isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
  hasTouch: true,
  reducedMotion: 'reduce',
});

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route('**/*', async (route) => {
    const request = route.request();
    if (new URL(request.url()).origin !== origin) return route.abort();
    if (request.resourceType() !== 'document') return route.continue();
    const response = await route.fetch({ maxRedirects: 0 });
    const body = (await response.text()).replace(
      /\bhref=(["'])\s*(?:[a-z][a-z0-9+.-]*:|\/\/)[^"']*\1/gi,
      'href="#neutralized"',
    );
    await route.fulfill({ response, body });
  });
  await page.addInitScript(() => {
    for (const type of ['click', 'auxclick']) {
      window.addEventListener(type, (event) => event.preventDefault(), true);
    }
  });
});

async function expectLocalLinks(page: Page) {
  const foreign = await page.evaluate(() =>
    Array.from(document.links).some(
      (link) => !/^https?:$/.test(link.protocol) || link.origin !== location.origin,
    ),
  );
  expect(foreign).toBe(false);
}

async function expectTerrainFonts(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        document.body.getBoundingClientRect();
        const terrain = [...document.fonts].find(
          (face) =>
            face.family.replace(/["']/g, '') === 'IBM Plex Sans' &&
            face.weight === '400' &&
            face.style === 'normal',
        );
        return { status: document.fonts.status, terrain: terrain?.status };
      }),
    )
    .toEqual({ status: 'loaded', terrain: 'loaded' });
}

async function checkReflow(
  page: Page,
  text: string,
  defaultPx: number,
  fields: string[],
  sizes = [100, 200, 250, 300],
  javaScriptEnabled = true,
) {
  const viewport = page.viewportSize()!;
  await expectLocalLinks(page);

  for (const state of ['fresh', 'resized']) {
    if (state === 'resized') {
      await page.setViewportSize({ width: 768, height: viewport.height });
      if (javaScriptEnabled) await page.evaluate(() => new Promise(requestAnimationFrame));
      else expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(768);
      await page.setViewportSize(viewport);
    }
    for (const size of state === 'fresh' ? sizes : [...sizes].reverse()) {
      await test.step(`${size}% ${state}`, async () => {
        await page.evaluate((size) => {
          document.documentElement.style.fontSize = size === 100 ? '' : `${size}%`;
        }, size);
        await expect(page.locator(text).first()).toHaveCSS(
          'font-size',
          `${(defaultPx * size) / 100}px`,
        );
        if (javaScriptEnabled) await page.evaluate(() => document.fonts.ready);
        else await expectTerrainFonts(page);
        const result = await page.evaluate(
          (selectors) => {
            const root = document.documentElement;
            const width = Math.min(root.clientWidth, window.visualViewport!.width);
            const outside: string[] = [];
            const range = document.createRange();
            for (const selector of selectors) {
              const elements = document.querySelectorAll(selector);
              if (!elements.length) outside.push(`Missing ${selector}`);
              for (const el of elements) {
                const box = el.getBoundingClientRect();
                range.selectNodeContents(el);
                const label = range.getBoundingClientRect();
                if (
                  !el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
                  !box.width ||
                  !box.height ||
                  box.left < 0 ||
                  box.right > width ||
                  (el.matches('h1, h2, a, p, summary, output, button, label') &&
                    (!label.width || label.left < 0 || label.right > width))
                ) {
                  outside.push(`${selector} at ${box.left} to ${box.right}`);
                }
              }
            }
            window.scrollTo(root.scrollWidth, window.scrollY);
            return { width, scrollWidth: root.scrollWidth, scrollX: window.scrollX, outside };
          },
          [text, ...fields],
        );
        expect(result).toEqual({
          width: viewport.width,
          scrollWidth: viewport.width,
          scrollX: 0,
          outside: [],
        });
      });
    }
  }
}

for (const width of [280, 300, 320, 375]) {
  test.describe(`Narrow reflow at ${width}px`, () => {
    test.use({ viewport: { width, height: 568 } });

    test.describe('home without JavaScript', () => {
      test.use({ javaScriptEnabled: false });

      test('terrain link and focus ring fit at 400%', async ({ page, baseURL }) => {
        await page.goto('/');
        await expectLocalLinks(page);
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '400%';
        });
        await expectTerrainFonts(page);
        const name = 'View the Rising water terrain illustration';
        const link = page.getByRole('link', { name, exact: true });
        await expect(link).toHaveText(name);
        const href = await link.evaluate((a: HTMLAnchorElement) => a.href);
        expect(href).toBe(new URL('/rising-water/terrain/', baseURL).href);
        await expect(link).toHaveCSS('font-size', '56px');
        await link.focus();
        await expect(link).toBeFocused();
        await expect(link).toHaveCSS('outline-style', 'solid');
        const { visible, extent, clearance, ink, x } = await link.evaluate((el, width) => {
          const style = getComputedStyle(el);
          const box = el.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(el);
          const text = range.getBoundingClientRect();
          let left = 0;
          let right = Math.min(width, innerWidth);
          let top = 0;
          let bottom = innerHeight;
          for (let parent = el.parentElement; parent; parent = parent.parentElement) {
            const { overflowX, overflowY } = getComputedStyle(parent);
            const clip = parent.getBoundingClientRect();
            if (overflowX !== 'visible') {
              left = Math.max(left, clip.left + parent.clientLeft);
              right = Math.min(right, clip.left + parent.clientLeft + parent.clientWidth);
            }
            if (overflowY !== 'visible') {
              top = Math.max(top, clip.top + parent.clientTop);
              bottom = Math.min(bottom, clip.top + parent.clientTop + parent.clientHeight);
            }
          }
          const space = (r: DOMRect) =>
            Math.min(r.left - left, right - r.right, r.top - top, bottom - r.bottom);
          return {
            visible:
              el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
              box.width > 0 &&
              box.height > 0 &&
              text.width > 0 &&
              text.height > 0,
            extent: parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset),
            clearance: space(box),
            ink: space(text),
            x: scrollX,
          };
        }, width);
        expect(visible).toBe(true);
        expect(x).toBe(0);
        expect(extent).toBeGreaterThanOrEqual(4);
        expect(clearance).toBeGreaterThanOrEqual(extent);
        expect(ink).toBeGreaterThan(0);
      });

      test('whole page fits at 400%', async ({ page, javaScriptEnabled }) => {
        await page.goto('/');
        await checkReflow(
          page,
          '#research-title',
          24,
          ['.masthead__terrain'],
          [400],
          javaScriptEnabled,
        );
      });
    });

    for (const open of [false, true]) {
      test(`home research fits with Open science ${open ? 'open' : 'closed'}`, async ({ page }) => {
        await page.goto('/');
        const details = page.locator('#open-science > details');
        if (open) await details.evaluate((el: HTMLDetailsElement) => (el.open = true));
        await expect(details).toHaveJSProperty('open', open);
        await checkReflow(
          page,
          '#research-title',
          24,
          [
            '#mission li a[href]',
            '#work-title',
            '#research header a[href="/research/"]',
            '#research header a span',
            '#research li a[href]',
            '#open-science summary',
            ...(open ? ['#open-science [data-repos] a[href]'] : []),
          ],
          [100, 200, 250, 300, 400],
        );
      });
    }

    test('research cards, summaries and links fit', async ({ page }) => {
      await page.goto('/research/');
      await checkReflow(page, '.research-card__summary', 17, [
        '.research-index h1',
        '[data-research-card]',
        '[data-research-card] h2 a[href]',
        '[data-research-card] a.related[href]',
      ]);
    });

    test('Rising water controls fit and the lake table scrolls independently', async ({ page }) => {
      await page.goto('/rising-water/');
      await expect(page.locator('[data-explorer]')).toHaveAttribute('data-ready', 'true', {
        timeout: 20_000,
      });
      await page.locator('#lakes > details').evaluate((el: HTMLDetailsElement) => (el.open = true));
      await checkReflow(page, '#hero-title', 34, [
        '[data-ex-stage]',
        '[data-ex-play]',
        '#ex-speed',
        '#ex-pacing',
        'label[for="ex-level"]',
        '#ex-level',
        '[data-ex-level-out]',
        '#about-data .about-data__links a[href]',
        '#code a[href]',
        '#lakes .lakes__scroll',
      ]);
      const table = page.getByRole('region', { name: 'Table of the longest-lived lakes' });
      await expect(table).toHaveCSS('overflow-x', 'auto');
      expect(
        await table.evaluate((el) => {
          el.scrollLeft = el.scrollWidth;
          return el.scrollLeft;
        }),
      ).toBeGreaterThan(0);
    });

    test('missing page keeps its message, illustration and home link', async ({ page }) => {
      const response = await page.goto('/no-such-page/');
      expect(response?.status()).toBe(404);
      await expect(page.locator('#nf-title')).toHaveText('This page has gone under water.');
      await expect(page.locator('.not-found p')).toHaveText([
        'Error 404',
        'The address may be mistyped, or the page may have moved.',
      ]);
      await checkReflow(
        page,
        '#nf-title',
        34,
        [
          '.not-found > div',
          '.not-found p',
          '.not-found a[href="/"]',
          '.not-found figure',
          '.not-found figure svg',
        ],
        [100, 200, 250, 300, 400],
      );
      const home = page.getByRole('link', { name: 'Go to the home page', exact: true });
      await expect(home).toHaveJSProperty('href', new URL('/', page.url()).href);
      await page.keyboard.press('Tab');
      await home.focus();
      await expect(home).toBeFocused();
      await page.evaluate(async () => {
        document.documentElement.style.fontSize = '400%';
        await document.fonts.ready;
      });
      await expect(home).toHaveCSS('font-size', '68px');
      await expect(home).toBeFocused();
      await expect(home).toHaveCSS('outline-style', 'solid');
      const { clearance, extent } = await home.evaluate((link) => {
        const box = link.getBoundingClientRect();
        const style = getComputedStyle(link);
        return {
          clearance: Math.min(box.left, innerWidth - box.right),
          extent: parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset),
        };
      });
      expect(extent).toBeGreaterThan(0);
      expect(clearance).toBeGreaterThanOrEqual(extent);
    });
  });
}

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

async function checkReflow(page: Page, text: string, defaultPx: number, fields: string[]) {
  const viewport = page.viewportSize()!;
  const foreign = await page.evaluate(() =>
    Array.from(document.links).some(
      (link) => !/^https?:$/.test(link.protocol) || link.origin !== location.origin,
    ),
  );
  expect(foreign).toBe(false);

  for (const state of ['fresh', 'resized']) {
    if (state === 'resized') {
      await page.setViewportSize({ width: 768, height: viewport.height });
      await page.evaluate(() => new Promise(requestAnimationFrame));
      await page.setViewportSize(viewport);
    }
    for (const size of state === 'fresh' ? [100, 200, 250, 300] : [300, 250, 200, 100]) {
      await test.step(`${size}% ${state}`, async () => {
        await page.evaluate((size) => {
          document.documentElement.style.fontSize = size === 100 ? '' : `${size}%`;
        }, size);
        await expect(page.locator(text).first()).toHaveCSS(
          'font-size',
          `${(defaultPx * size) / 100}px`,
        );
        const result = await page.evaluate(
          async (selectors) => {
            await document.fonts.ready;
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

    for (const open of [false, true]) {
      test(`home research fits with Open science ${open ? 'open' : 'closed'}`, async ({ page }) => {
        await page.goto('/');
        const details = page.locator('#open-science > details');
        if (open) await details.evaluate((el: HTMLDetailsElement) => (el.open = true));
        await expect(details).toHaveJSProperty('open', open);
        await checkReflow(page, '#research-title', 24, [
          '#research header a[href="/research/"]',
          '#research li a[href]',
          '#open-science summary',
          ...(open ? ['#open-science [data-repos] a[href]'] : []),
        ]);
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
      await checkReflow(page, '#nf-title', 34, [
        '.not-found > div',
        '.not-found p',
        '.not-found a[href="/"]',
        '.not-found figure',
      ]);
      const home = page.getByRole('link', { name: 'Go to the home page', exact: true });
      await expect(home).toHaveJSProperty('href', new URL('/', page.url()).href);
      await home.focus();
      await expect(home).toBeFocused();
    });
  });
}

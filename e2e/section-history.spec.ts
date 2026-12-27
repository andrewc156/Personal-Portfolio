import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { devices, expect, test as base, type Locator, type Page } from '@playwright/test';

async function waitForRestoration(page: Page) {
  await page.evaluate(async () => {
    let previous = scrollY;
    let stable = 0;
    while (stable < 6) {
      await new Promise(requestAnimationFrame);
      stable = previous === scrollY ? stable + 1 : 0;
      previous = scrollY;
    }
  });
}

base.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Element)) return;
        const link = event.target.closest<HTMLAnchorElement | HTMLAreaElement>(
          'a[href], area[href]',
        );
        if (link && link.origin !== location.origin) event.preventDefault();
      },
      true,
    );
  });
});

async function nonInteractivePoint(region: Locator, position: 'center' | 'bottom' | 'boundary') {
  const { x, y, safe } = await region.evaluate((el, position) => {
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = position === 'center' ? rect.top + rect.height / 2 : rect.bottom - 4;
    const point = position === 'boundary' ? { x, y } : { x: Math.floor(x), y: Math.floor(y) };
    const hit = document.elementFromPoint(point.x, point.y);
    const safe =
      el.contains(hit) &&
      !hit?.closest(
        'a, area, button, input, select, textarea, summary, label, [role="button"], [contenteditable]',
      );
    return { ...point, safe };
  }, position);
  expect(safe).toBe(true);
  return { x, y };
}

async function tabTo(page: Page, key: string, target: Locator, limit: number) {
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

for (const device of ['Desktop Chrome', 'Desktop Safari', 'Desktop Firefox']) {
  const { defaultBrowserType: browserName, userAgent } = devices[device];
  const test = base.extend({
    browserName,
    launchOptions: async ({ launchOptions }, use) => {
      if (browserName !== 'firefox' || process.platform !== 'darwin') return use(launchOptions);
      const home = await mkdtemp(join(tmpdir(), 'section-history-'));
      try {
        await mkdir(join(home, 'Library', 'Application Support'), { recursive: true });
        await mkdir(join(home, 'Downloads'));
        await mkdir(join(home, 'Documents'));
        await use({ ...launchOptions, env: { ...launchOptions.env, CFFIXED_USER_HOME: home } });
      } finally {
        await rm(home, { recursive: true, force: true });
      }
    },
  });
  test.describe(browserName, () => {
    test.use({ userAgent, viewport: { width: 375, height: 667 } });
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';

    for (const id of ['research', 'contact']) {
      test(`reload keeps #${id} but starts Tab at the top`, async ({ page }) => {
        await page.goto('/#' + id);
        await expect(page.locator('#' + id)).toBeInViewport();
        await page.reload();
        await waitForRestoration(page);
        await expect(page).toHaveURL('/#' + id);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        await page.keyboard.press(tab);
        await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
        expect(await page.evaluate(() => scrollY)).toBe(0);
      });
    }

    if (browserName === 'webkit') {
      test.describe('mobile WebKit', () => {
        test.use({
          isMobile: true,
          hasTouch: true,
          viewport: { width: 320, height: 568 },
          userAgent: devices['iPhone SE'].userAgent,
        });
        for (const open of [false, true]) {
          test(`Tab reaches Open science after tapping above the ${open ? 'open' : 'closed'} disclosure`, async ({
            page,
          }, info) => {
            await page.route('/', async (route) => {
              const response = await route.fetch();
              const body = (await response.text()).replace(
                /(<(?:a|area)\b[^>]*?\shref=)(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
                '$1"#inert"',
              );
              await route.fulfill({ response, body });
            });
            await page.goto('/');
            expect(
              await page.evaluate(() =>
                [...document.links].every((link) => link.href === location.href + '#inert'),
              ),
            ).toBe(true);
            const details = page.locator('section#open-science > details');
            const summary = details.locator('summary');
            await expect(summary).toHaveText('Open science');
            await details.evaluate((el, open) => {
              (el as HTMLDetailsElement).open = open;
            }, open);
            await page.evaluate(async () => {
              await document.fonts.ready;
              document.addEventListener(
                'click',
                (event) => {
                  if (!(event.target instanceof Element)) return;
                  document.documentElement.dataset.tap = event.target.localName;
                  if (event.target.closest('a, area')) event.preventDefault();
                },
                true,
              );
            });
            const research = page.locator('#research');
            await research
              .locator('li a')
              .last()
              .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await waitForRestoration(page);
            const { x, y } = await nonInteractivePoint(research, 'boundary');
            await page.touchscreen.tap(x, y);
            await waitForRestoration(page);
            const tap = await details.evaluate((el) => ({
              target: document.documentElement.dataset.tap,
              open: (el as HTMLDetailsElement).open,
            }));
            await info.attach('Boundary tap', {
              body: JSON.stringify({ x, y, ...tap }),
              contentType: 'application/json',
            });
            await tabTo(page, tab, summary, (await research.locator('a').count()) + 1);
            await expect(summary).toBeInViewport();
            if (tap.open) {
              await page.keyboard.press(tab);
              await expect(details.locator('a').first()).toBeFocused();
            }
          });
        }
      });
    }

    for (const javaScriptEnabled of [true, false]) {
      test.describe(`JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
        test.use({ javaScriptEnabled });
        test('a direct link to Open science reaches the disclosure on the first Tab', async ({
          page,
        }) => {
          await page.goto('/#open-science');
          await expect(page).toHaveURL('/#open-science');
          await expect(page.locator('#open-science')).toHaveAccessibleName('Open science');
          const summary = page.locator('section#open-science > details > summary');
          await expect(summary).toHaveText('Open science');
          await expect(summary).toBeInViewport();
          await page.keyboard.press(tab);
          await expect(summary).toBeFocused();
          await summary.and(page.locator(':focus')).press('Enter');
          await expect(page.locator('#open-science ul')).toBeVisible();
        });
      });
    }
  });
}

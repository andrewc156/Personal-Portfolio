import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { readYamlDir, RIVERNETS_PDF } from './content';

const water = '/garden/?tag=water-quality';
const posters = '/garden/?type=poster&tag=water-quality';
const shell = '**/_astro/BaseLayout*.js';
const total = readYamlDir<{ draft: boolean }>('src/content/work').filter(
  ({ data }) => !data.draft,
).length;

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

test.beforeEach(async ({ page }) => {
  const csp = readFileSync('dist/_headers', 'utf8').match(
    /^\s*Content-Security-Policy:\s*(.+)$/im,
  )?.[1];
  if (!csp) throw new Error('Missing production CSP');
  await page.route(
    (url) => url.pathname === '/garden/',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'content-security-policy': csp },
      });
    },
  );
});

async function whileShellPending(page: Page, interact: () => Promise<void>) {
  const held = Promise.withResolvers<boolean>();
  const release = Promise.withResolvers<void>();
  const delivered = page.waitForResponse(shell);
  await page.route(shell, async (route) => {
    const response = await route.fetch();
    held.resolve(response.ok());
    await release.promise;
    await route.fulfill({ response });
  });
  try {
    await page.goto(water, { waitUntil: 'commit' });
    expect(await held.promise).toBe(true);
    await interact();
  } finally {
    release.resolve();
  }
  expect((await delivered).ok()).toBe(true);
  await page.waitForLoadState('load');
}

async function expectRiverNets(page: Page) {
  const rows = page.locator('[data-work-row]:visible');
  await expect(rows).toHaveCount(1);
  await expect(rows.locator(`a[href="${RIVERNETS_PDF}"]`)).toBeVisible();
  await expect(page.getByRole('status')).toHaveText(`Showing 1 of ${total} items`);
  await expect(page.locator('[data-filter="tag"][aria-current]')).toHaveAttribute(
    'data-value',
    'water-quality',
  );
}

test('an early Posters tap preserves the shared research area through shell startup and history', async ({
  page,
}) => {
  const chip = page.getByRole('link', { name: 'Posters', exact: true });
  await whileShellPending(page, async () => {
    await expect(chip).toBeVisible();
    expect(await chip.getAttribute('href')).toBe(posters);
    await expectRiverNets(page);
    await expect(page.getByRole('link', { name: 'All types' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await chip.tap();
    await expect(page).toHaveURL(posters);
    await expect(chip).toHaveAttribute('aria-current', 'true');
    await expectRiverNets(page);
  });
  await expect(page).toHaveURL(posters);
  await page.goBack();
  await expect(page).toHaveURL(water);
  await expect(chip).not.toHaveAttribute('aria-current', 'true');
  await page.goForward();
  await expect(page).toHaveURL(posters);
  await expect(chip).toHaveAttribute('aria-current', 'true');
  await expectRiverNets(page);
});

test('an aborted shell still leaves a usable area after an unknown type is removed', async ({
  page,
}) => {
  await page.route(shell, (route) => route.abort());
  const failure = page.waitForEvent('requestfailed', (request) =>
    request.url().includes('/_astro/BaseLayout'),
  );
  await page.goto('/garden/?type=unknown&tag=water-quality');
  await failure;
  await expect(page).toHaveURL(water);
  await expectRiverNets(page);
  await page.getByRole('link', { name: 'Posters', exact: true }).tap();
  await expect(page).toHaveURL(posters);
  await expectRiverNets(page);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a shared filter falls back to the full list', async ({ page }) => {
    await page.goto(posters);
    await expect(page.locator('[data-work-row]:visible')).toHaveCount(total);
    await expect(page.getByRole('status')).toHaveText(`${total} items`);
    await expect(page.getByRole('navigation', { name: 'Filter work' })).toBeHidden();
  });
});

test.describe('mobile layout', () => {
  test.use({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75 });
  test('the filtered list paints before the shell arrives and stays below the shift budget', async ({
    page,
  }) => {
    await whileShellPending(page, async () => {
      await page.waitForFunction(
        () => performance.getEntriesByName('first-contentful-paint').length > 0,
      );
      await expectRiverNets(page);
      await expect(page.locator('[data-work-row]:visible')).toBeInViewport();
      await page.waitForTimeout(900);
    });
    await expectRiverNets(page);
    const shifts = await page.evaluate(async () => {
      if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
        throw new Error('Layout shift reporting unavailable');
      }
      const entries: PerformanceEntry[] = [];
      const observer = new PerformanceObserver((list) => entries.push(...list.getEntries()));
      observer.observe({ type: 'layout-shift', buffered: true });
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      entries.push(...observer.takeRecords());
      observer.disconnect();
      return entries.map((entry) => {
        if (!('value' in entry) || typeof entry.value !== 'number')
          throw new Error('Invalid layout shift');
        if ('hadRecentInput' in entry && entry.hadRecentInput) throw new Error('Unexpected input');
        return entry.value;
      });
    });
    expect(
      shifts.reduce((sum, value) => sum + value, 0),
      JSON.stringify(shifts),
    ).toBeLessThan(0.05);
  });
});

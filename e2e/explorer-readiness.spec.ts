import { expect, test, type Page } from '@playwright/test';
import { hexToRgb } from '../src/lib/viz/common/color';
import { IDENTITY, NEUTRAL_WATER } from '../src/lib/viz/explorer/palette';

const url = '/rising-water/';
const grid = '**/data/colorado/grid.f32';
const shade = '**/data/colorado/hillshade.webp';

test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

async function expectStatic(page: Page) {
  const explorer = page.locator('[data-explorer]');
  await expect(explorer.getByRole('button')).toHaveCount(0);
  await expect(explorer.getByRole('slider')).toHaveCount(0);
  await expect(explorer.locator('[data-ex-strip]')).toBeHidden();
  await expect(explorer.locator('[data-ex-stage]')).not.toHaveAttribute('tabindex');
  expect(await explorer.ariaSnapshot()).not.toMatch(
    /With the map focused|No lake selected|img "Barcode|Point or tap/,
  );
  const guide = explorer.locator('.ex-noscript');
  await expect(guide).toBeVisible();
  await expect(guide).not.toContainText('JavaScript, which is turned off', { useInnerText: true });
  for (const [name, href] of [
    ['Longest-lived lakes', '#lakes'],
    ['How to read the barcode', '#how-to-read'],
    ['About the data', '#about-data'],
  ] as const) {
    const link = guide.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', href);
  }
  const lakes = page.locator('#lakes');
  await lakes.locator('summary').click();
  await expect(lakes.getByRole('button')).toHaveCount(0);
  await expect(lakes.locator('[data-lake-cell]:disabled')).toHaveCount(21);
  expect(await lakes.ariaSnapshot()).not.toMatch(/Choose “Show”|With the mask on/);
  const rows = lakes.locator('tbody tr');
  await expect(rows).toHaveCount(21);
  await expect(rows.last()).toBeVisible();
  const elevationAndLocation = /\d+\.\d+\s+m\s+\d+\.\d+°\sN,\s*\d+\.\d+°\sW/;
  await expect(lakes.getByRole('row', { name: elevationAndLocation })).toHaveCount(21);
}

async function expectLive(page: Page) {
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
  await expect(page.getByRole('img', { name: /^Barcode:/ })).toBeVisible();
  await expect(page.locator('[data-lake-cell]:enabled')).toHaveCount(21);
  await expect(page.locator('[data-ex-stage]')).toHaveAccessibleDescription(/With the map focused/);
  await expect(page.locator('[data-explorer] .ex-noscript')).toBeHidden();
  await expect(page.locator('[data-explorer] a[href="#lakes"]')).toBeHidden();
}

test('a missing explorer module leaves a static guide without a loader', async ({ page }) => {
  const bundle = /\/_astro\/Explorer\.astro_[^/]+\.js$/;
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.route(bundle, (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto(url);
  expect(requests.some((path) => bundle.test(path))).toBe(true);
  expect(requests.some((path) => path.endsWith('/grid.f32'))).toBe(false);
  await expect(page.locator('[data-ex-status]')).toBeHidden();
  await expectStatic(page);
  await page.reload();
  await expectLive(page);
});

test('a pending and then failed grid keeps the table usable until a successful reload', async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    grid,
    async (route) => {
      await pending;
      await route.fulfill({ status: 503 });
    },
    { times: 1 },
  );
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-ex-status]')).toContainText('Loading the elevation grid');
    await expectStatic(page);
    await page.locator('#lakes summary').click();
  } finally {
    release();
  }
  await expect(page.locator('[data-ex-status]')).toContainText('could not be loaded');
  await expectStatic(page);
  await page.reload();
  await expectLive(page);
});

async function selectLake(page: Page) {
  await expectLive(page);
  const level = page.getByRole('slider', { name: 'Water level' });
  const initial = await page.locator('[data-ex-level-out]').innerText();
  await level.fill('250');
  await expect(page.locator('[data-ex-level-out]')).not.toHaveText(initial);
  await page.locator('#lakes summary').click();
  await page.getByRole('button', { name: 'Show lake 1 on the map', exact: true }).click();
  await expect(page.locator('#ex-card-title')).toHaveText(/^Lake\s1 · birth cell/);
}

test('failed relief leaves a clear map and a separate notice until reload', async ({ page }) => {
  await page.route(shade, (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto(url);
  await selectLake(page);
  await expect(page.locator('[data-ex-shade]')).toBeHidden();
  await expect(page.locator('[data-ex-map]')).toBeVisible();
  const notice = page.getByRole('status').filter({ hasText: /shaded relief could not be loaded/ });
  await expect(notice).toBeVisible();
  await expect(page.locator('[data-ex-stage]')).not.toContainText('could not be loaded');
  await page.reload();
  await expectLive(page);
  await expect(page.getByRole('img', { name: /^Shaded relief/ })).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test('late relief preserves selection and playback on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(shade, async (route) => {
    await pending;
    await route.continue();
  });
  try {
    await Promise.all([
      page.waitForRequest(shade),
      page.goto(url, { waitUntil: 'domcontentloaded' }),
    ]);
    await selectLake(page);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  } finally {
    release();
  }
  const image = page.getByRole('img', { name: /^Shaded relief/ });
  await image.evaluate((el: HTMLImageElement) => el.decode());
  await expect(image).toBeVisible();
  await expect(page.locator('#ex-card-title')).toHaveText(/^Lake\s1 · birth cell/);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('playback offers one action and retains keyboard focus', async ({ page }) => {
  await page.goto(url);
  await expectLive(page);
  const play = page.locator('[data-ex-play]');
  await play.focus();
  for (const [i, name] of ['Play', 'Pause', 'Play'].entries()) {
    if (i > 0) await play.press('Space');
    await expect(play).toHaveAccessibleName(name);
    await expect(play).not.toHaveAttribute('aria-pressed');
    await expect(play).toBeFocused();
    await expect(page.locator('[data-explorer]')).toHaveAttribute(
      'data-running',
      String(name === 'Pause'),
    );
  }
});

test('the card and map shortcuts track the view before and after selection', async ({ page }) => {
  await page.goto(url);
  await expectLive(page);
  const stage = page.locator('[data-ex-stage]');
  const hint = page.locator('#ex-card-text');
  await expect(hint).toContainText('Click a bar');
  await page.getByRole('button', { name: 'Diagram' }).click();
  await expect(hint).toContainText(/filled dot.*hollow ring.*Show/);
  await expect(stage).toHaveAccessibleDescription(/previous or next point/);
  await stage.press('ArrowDown');
  await expect(page.locator('#ex-card-title')).toContainText('birth cell');
  await stage.press('Escape');
  await expect(hint).toContainText(/filled dot.*hollow ring.*Show/);
  await expect(stage).not.toHaveAccessibleDescription(/\bbar\b/);
  await page.getByRole('button', { name: 'Barcode' }).click();
  await expect(hint).toContainText('Click a bar');
  await expect(stage).toHaveAccessibleDescription(/previous or next bar/);
});

for (const colorScheme of ['light', 'dark'] as const) {
  for (const forcedColors of ['active', 'none'] as const) {
    test(`${colorScheme} with forced colors ${forcedColors} keeps selections and lake colors visible`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, forcedColors });
      await page.goto(url);
      await expectLive(page);
      const basin = page.getByRole('checkbox', { name: 'Basin mask' });
      await basin.focus();
      const options = [];
      for (const name of ['m', 'ft', 'Barcode', 'Diagram']) {
        const button = page.getByRole('button', { name, exact: true });
        const selected = name === 'm' || name === 'Barcode';
        await expect(button).toHaveAttribute('aria-pressed', String(selected));
        options.push({
          button,
          selected,
          before: await button.screenshot({ animations: 'disabled' }),
        });
      }
      for (const name of ['ft', 'Diagram']) {
        await page.getByRole('button', { name, exact: true }).press('Space');
      }
      await basin.focus();
      for (const { button, selected, before } of options) {
        await expect(button).toHaveAttribute('aria-pressed', String(!selected));
        const after = await button.screenshot({ animations: 'disabled' });
        expect(after.equals(before)).toBe(false);
      }
      await expect(basin).toBeFocused();
      const swatches = page.locator('.ex-swatch');
      const colors = await swatches.evaluateAll((samples) =>
        samples.map((el) => getComputedStyle(el).backgroundColor),
      );
      const expected = [...IDENTITY[colorScheme], NEUTRAL_WATER[colorScheme]].map(
        (hex) => `rgb(${hexToRgb(hex).join(', ')})`,
      );
      expect(colors).toEqual(expected);
      if (forcedColors === 'active') {
        await expect(swatches.first()).toHaveCSS('outline-style', 'solid');
        await expect(page.locator('.ex-legend')).toHaveCSS('forced-color-adjust', 'auto');
      }
    });
  }
}

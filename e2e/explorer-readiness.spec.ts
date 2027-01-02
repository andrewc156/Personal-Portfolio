import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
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
  await expectStaticTable(lakes);
}

async function expectStaticTable(lakes: Locator) {
  await expect(lakes.locator('details')).toHaveJSProperty('open', true);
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

async function settledTop(target: Locator) {
  return target.evaluate(async (element) => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return element.getBoundingClientRect().top;
  });
}

const guideNames = {
  '#lakes': 'Longest-lived lakes',
  '#how-to-read': 'How to read the barcode',
  '#about-data': 'About the data',
};

async function followGuide(page: Page, fragment: keyof typeof guideNames) {
  await page.route(url, async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    const body = (await response.text()).replace(
      /(<(?:a|area)\b[^>]*?\s)href\s*=\s*(?!["']?(?:\/(?![\/\\])|#))(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
      '$1href="#inert"',
    );
    await route.fulfill({ response, body });
  });
  await page.addInitScript((hash) => {
    window.addEventListener(
      'click',
      (event) => {
        const link = event.target instanceof Element && event.target.closest('a[href],area[href]');
        if (
          link &&
          (!(link instanceof HTMLAnchorElement) || link.href !== new URL(hash, location.href).href)
        ) {
          event.preventDefault();
        }
      },
      true,
    );
  }, fragment);
  await Promise.all([page.waitForRequest(grid), page.goto(url, { waitUntil: 'domcontentloaded' })]);
  await expect(page).toHaveURL(url);
  expect(
    await page.evaluate(() =>
      [...document.links].every(
        (link) => link.origin === location.origin && link.protocol === location.protocol,
      ),
    ),
  ).toBe(true);
  const guide = page
    .locator('[data-explorer] .ex-noscript')
    .getByRole('link', { name: guideNames[fragment], exact: true });
  const destination = new URL(fragment, page.url()).href;
  await expect(page.locator(fragment + ' > h2')).toHaveText(guideNames[fragment]);
  await guide.focus();
  await expect(guide).toHaveAttribute('href', fragment);
  await expect(guide).toHaveJSProperty('href', destination);
  await expect(guide).toBeFocused();
  await guide.press('Enter');
  await expect(page).toHaveURL(destination);
}

async function openLakeTable(page: Page, summary: Locator) {
  await expect(summary).toHaveText('Ranked table of 21 lakes');
  await expect(summary).toBeFocused();
  await summary.press('Space');
  await expect(page.locator('#lakes table')).toBeVisible();
  await expect(page.locator('#lakes').getByRole('button')).toHaveCount(0);
}

async function trackPosition(target: Locator, before: number) {
  const trace = await target.evaluateHandle((element, start) => {
    const focus = document.activeElement;
    let maxShift = 0;
    function sample() {
      maxShift = Math.max(maxShift, Math.abs(element.getBoundingClientRect().top - start));
      frame = requestAnimationFrame(sample);
    }
    let frame = requestAnimationFrame(sample);
    return () => {
      cancelAnimationFrame(frame);
      return { maxShift, sameFocus: document.activeElement === focus };
    };
  }, before);
  return async () => {
    try {
      expect(Math.abs((await settledTop(target)) - before)).toBeLessThanOrEqual(1);
      await expect(target).toBeInViewport();
      const { maxShift, sameFocus } = await trace.evaluate((stop) => stop());
      expect(maxShift).toBeLessThanOrEqual(1);
      expect(sameFocus).toBe(true);
    } finally {
      await trace.dispose();
    }
  };
}

for (const device of ['Desktop Chrome', 'Desktop Safari', 'Desktop Firefox']) {
  const { defaultBrowserType: browserName, userAgent } = devices[device];
  const failure = test.extend({
    browserName,
    launchOptions: async ({ launchOptions }, use) => {
      if (browserName !== 'firefox' || process.platform !== 'darwin') return use(launchOptions);
      const home = await mkdtemp(join(tmpdir(), 'grid-failure-'));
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
  failure.describe(`delayed grid failure in ${browserName}`, () => {
    failure.use({ userAgent });
    for (const [position, width, height, text] of [
      ['row 13', 320, 568, '200%'],
      ['row 13', 375, 812, '100%'],
      ['summary', 320, 568, '200%'],
      ['page top', 320, 568, '200%'],
      ['barcode guide', 320, 568, '200%'],
    ] as const) {
      failure(
        `keeps the ${position} at ${width}px with ${text} text`,
        async ({ page, baseURL }) => {
          expect(baseURL).toMatch(/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/?$/);
          await page.setViewportSize({ width, height });
          const release = Promise.withResolvers<void>();
          await page.route(grid, async (route) => {
            await release.promise;
            await route.fulfill({ status: 503 });
          });
          const explorer = page.locator('[data-explorer]');
          const status = explorer.getByRole('status').filter({ hasText: /elevation/ });
          const summary = page.locator('#lakes > details > summary');
          const target = {
            'row 13': page.locator('#lakes tbody tr').nth(12),
            summary,
            'page top': page.locator('h1'),
            'barcode guide': page.locator('#how-to-read > h2'),
          }[position];
          let expectStable;
          try {
            await followGuide(page, '#lakes');
            await expect(status).toContainText('Loading the elevation grid');
            await page.evaluate((size) => {
              document.documentElement.style.fontSize = size;
            }, text);
            await summary.focus();
            await openLakeTable(page, summary);
            await settledTop(target);
            if (position === 'row 13') {
              await target.evaluate((row) =>
                scrollBy({
                  top: row.getBoundingClientRect().bottom - innerHeight + 4,
                  behavior: 'instant',
                }),
              );
            } else if (position === 'page top') {
              await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
            } else {
              await target.evaluate((el) =>
                el.scrollIntoView({ block: 'center', behavior: 'instant' }),
              );
            }
            const before = await settledTop(target);
            await expect(target).toBeInViewport();
            if (position === 'row 13') {
              const bottom = await target.evaluate((row) => row.getBoundingClientRect().bottom);
              expect(Math.abs(bottom - (height - 4))).toBeLessThanOrEqual(1);
            }
            await expect(summary).toBeFocused();
            expectStable = await trackPosition(target, before);
          } finally {
            release.resolve();
          }
          await expect(status).toContainText('The elevation data could not be loaded');
          await expect(status).toBeVisible();
          await expectStable();
          await expect(summary).toBeFocused();
          await expectStaticTable(page.locator('#lakes'));
          await expect(explorer.locator('[data-ex-control]:enabled')).toHaveCount(0);
        },
      );
    }
  });
}

const readingCases = [
  ['summary', 'auto'],
  ['summary', 'none'],
  ['focused reference barcode', 'auto'],
  ['focused reference barcode', 'none'],
  ['introductory paragraph', 'auto'],
  ['introductory paragraph', 'none'],
  ['first row with table focus', 'none'],
  ['summary with only the map edge visible', 'none'],
  ['lower row', 'auto'],
  ['lower row', 'none'],
  ['page top', 'none'],
  ['barcode guide with table closed', 'auto', '#how-to-read'],
  ['barcode guide with table closed', 'none', '#how-to-read'],
  ['data guide with table closed', 'auto', '#about-data'],
  ['data guide with table closed', 'none', '#about-data'],
  ['barcode heading after leaving the open table', 'auto'],
  ['barcode heading after leaving the open table', 'none'],
] as const;

const tabletCases = [
  ['last row with table focus', 'auto'],
  ['last row with table focus', 'none'],
  ['map with the focused summary peeking in', 'auto'],
  ['map with the focused reference barcode peeking in', 'auto'],
] as const;

for (const [width, height, cases] of [
  [375, 812, readingCases],
  [768, 1024, tabletCases],
  [1280, 800, readingCases],
] as const) {
  for (const [position, anchoring, fragment = '#lakes'] of cases) {
    test(`late grid keeps the ${position} at ${width}px with overflow-anchor ${anchoring}`, async ({
      page,
      baseURL,
      browserName,
    }) => {
      expect(baseURL).toMatch(/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/?$/);
      await page.setViewportSize({ width, height });
      const release = Promise.withResolvers<void>();
      await page.route(grid, async (route) => {
        await release.promise;
        await route.continue();
      });
      const stage = page.locator('[data-ex-stage]');
      const rows = page.locator('#lakes tbody tr');
      const summary = page.locator('#lakes > details > summary');
      const intro = page.locator('#lakes > details[open] > p');
      const reference = intro.getByRole('link', { name: 'reference barcode', exact: true });
      const region = page.getByRole('region', {
        name: 'Table of the longest-lived lakes',
        exact: true,
      });
      const open = fragment === '#lakes';
      const barcodeHeading = page.locator('#how-to-read > h2');
      const target = {
        summary,
        'focused reference barcode': reference,
        'introductory paragraph': intro,
        'first row with table focus': rows.first(),
        'last row with table focus': rows.nth(20),
        'map with the focused summary peeking in': stage,
        'map with the focused reference barcode peeking in': stage,
        'summary with only the map edge visible': summary,
        'lower row': rows.nth(12),
        'page top': page.locator('h1'),
        'barcode guide with table closed': barcodeHeading,
        'data guide with table closed': page.locator('#about-data > h2'),
        'barcode heading after leaving the open table': barcodeHeading,
      }[position];
      const details = page.locator('#lakes > details');
      let expectedFocus = summary;
      let expectStable;
      try {
        await followGuide(page, fragment);
        if (open) {
          await page.keyboard.press('Tab');
          await openLakeTable(page, summary);
        }
        await expect(details).toHaveJSProperty('open', open);
        if (anchoring === 'none') {
          await page.evaluate(() =>
            document.documentElement.style.setProperty('overflow-anchor', 'none'),
          );
        }
        await expect(page.locator('html')).toHaveCSS('overflow-anchor', anchoring);
        const atIntro =
          target === reference || target === intro || position === 'first row with table focus';
        const focusReference =
          target === reference || position === 'map with the focused reference barcode peeking in';
        if (atIntro || focusReference) {
          await expect(reference).toHaveAttribute('href', '/data/colorado/barcode.json');
          if (focusReference) {
            if (browserName === 'chromium') await page.keyboard.press('Tab');
            else await reference.focus();
            await expect(reference).toBeFocused();
            expectedFocus = reference;
          } else if (target === intro) {
            await summary.blur();
            expectedFocus = page.locator('body');
          } else {
            await region.focus();
            expectedFocus = region;
          }
        }
        if (atIntro) {
          const anchor = target === intro ? intro : reference;
          await settledTop(anchor);
          await anchor.evaluate(
            (element, y) =>
              scrollBy({ top: element.getBoundingClientRect().top - y, behavior: 'instant' }),
            target === intro ? -8 : 8,
          );
          await expect(reference).toBeInViewport();
          expect(
            await summary.evaluate((el) => el.getBoundingClientRect().bottom),
          ).toBeLessThanOrEqual(0);
        } else if (position === 'summary with only the map edge visible') {
          await summary.blur();
          expectedFocus = page.locator('body');
          await settledTop(stage);
          await stage.evaluate((el) =>
            scrollBy({ top: el.getBoundingClientRect().bottom - 16, behavior: 'instant' }),
          );
          await expect(stage).toBeInViewport();
          await expect(rows.first()).toBeInViewport();
        } else if (target === stage) {
          await settledTop(expectedFocus);
          await expectedFocus.evaluate((el) =>
            scrollBy({
              top: el.getBoundingClientRect().top - innerHeight + 8,
              behavior: 'instant',
            }),
          );
          expect(Math.abs((await settledTop(expectedFocus)) - (height - 8))).toBeLessThanOrEqual(1);
          await expect(expectedFocus).toBeInViewport();
          const visibleHeight = (target: Locator) =>
            target.evaluate((el) => {
              const { top, bottom } = el.getBoundingClientRect();
              return Math.min(innerHeight, bottom) - Math.max(0, top);
            });
          expect(await visibleHeight(stage)).toBeGreaterThan(await visibleHeight(details));
          await expect(page).toHaveURL(url + fragment);
        } else if (position === 'last row with table focus') {
          await region.focus();
          expectedFocus = region;
          await settledTop(target);
          await target.evaluate((row) =>
            scrollTo({
              top: Math.ceil(scrollY + row.getBoundingClientRect().top),
              behavior: 'instant',
            }),
          );
          expect(await settledTop(region)).toBeLessThan(0);
        } else if (position === 'lower row') {
          await target.evaluate((row) =>
            row.scrollIntoView({ block: 'start', behavior: 'instant' }),
          );
        } else if (position === 'page top') {
          await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        } else if (position === 'barcode heading after leaving the open table') {
          await target.evaluate((heading) =>
            scrollBy({ top: heading.getBoundingClientRect().top - 40, behavior: 'instant' }),
          );
        }
        if (open && target !== summary && target !== stage)
          await expect(summary).not.toBeInViewport();
        if (open) await expect(expectedFocus).toBeFocused();
        await expect(target).toBeInViewport();
        const before = await settledTop(target);
        if (position === 'last row with table focus') {
          expect(Math.abs(before)).toBeLessThanOrEqual(1);
          expect(
            await rows.nth(19).evaluate((row) => row.getBoundingClientRect().bottom),
          ).toBeLessThanOrEqual(0);
        }
        if (target === reference) expect(Math.abs(before - 8)).toBeLessThanOrEqual(1);
        if (target === intro) expect(Math.abs(before + 8)).toBeLessThanOrEqual(1);
        expectStable = await trackPosition(target, before);
      } finally {
        release.resolve();
      }
      await expectLive(page);
      await expectStable();
      await expect(page).toHaveURL(url + fragment);
      await expect(details).toHaveJSProperty('open', open);
      await expect(rows).toHaveCount(21);
      if (!open) {
        await expect(page.locator('#lakes table')).toBeHidden();
        return;
      }
      await expect(expectedFocus).toBeFocused();
      await expect(rows.last()).toBeVisible();
      if (position === 'summary') {
        const show = rows
          .nth(1)
          .getByRole('button', { name: 'Show lake 1 on the map', exact: true });
        await show.focus();
        await expect(show).toBeFocused();
        await show.press('Space');
        await expect(page.locator('[data-ex-stage]')).toBeFocused();
        await expect(page.locator('#ex-card-title')).toHaveText(/^Lake\s1 · birth cell/);
      }
    });
  }
}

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

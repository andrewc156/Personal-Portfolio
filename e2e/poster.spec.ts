import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { RIVERNETS_PDF, RIVERNETS_POSTER } from './content';

const topic = '/research/water-quality/';
const label = 'Read full poster (HTML)';

async function expectVisibleFocus(target: Locator) {
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport();
  await expect(target).toHaveCSS('outline-style', 'solid');
}

for (const width of [375, 1280]) {
  test(`the filtered Work row keeps separate PDF and reading targets at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('/garden/?type=poster&tag=water-quality');
    const row = page.locator('[data-work-row]:visible');
    await expect(row).toHaveCount(1);
    const links = row.getByRole('link');
    await expect(links).toHaveCount(2);
    await expect(links.first()).toHaveAttribute('href', RIVERNETS_PDF);

    const poster = row.getByRole('link', { name: label, exact: true });
    await expect(poster).toHaveAttribute('href', RIVERNETS_POSTER);
    await poster.click();
    await expect(page).toHaveURL(RIVERNETS_POSTER);
    const back = page.getByRole('link', { name: 'Water quality research' });
    await expect(back).toHaveAttribute('href', topic);
    await back.click();
    await expect(page).toHaveURL(topic);
  });
}

async function posterTables(page: Page, width: number, spacing: string, size = '200%') {
  await page.setViewportSize({ width, height: width === 280 ? 700 : 568 });
  await page.goto(RIVERNETS_POSTER);
  await page.evaluate(
    ({ size, spacing }) => {
      document.documentElement.style.fontSize = size;
      for (const element of document.querySelectorAll<HTMLElement>('main *')) {
        element.style.letterSpacing = spacing;
      }
    },
    { size, spacing },
  );
  const regions = page.getByRole('region').filter({ has: page.getByRole('table') });
  await expect(regions).toHaveCount(4);
  await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
  return regions;
}

async function waitForRest(region: Locator, previousOffset?: number) {
  let previous: number[] = [];
  let stable = 0;
  await expect
    .poll(
      async () => {
        const current = await region.evaluate((box) => {
          const cells = Array.from(
            box.querySelectorAll('th, td'),
            (cell) => cell.getBoundingClientRect().left,
          );
          return [box.scrollLeft, ...cells];
        });
        const unchanged =
          current.length > 1 &&
          current.length === previous.length &&
          current.every((value, i) => value === previous[i]);
        stable = unchanged && current[0] !== previousOffset ? stable + 1 : 0;
        previous = current;
        return stable;
      },
      { timeout: 2000, intervals: [50] },
    )
    .toBeGreaterThanOrEqual(3);
}

async function settledScores(region: Locator, previousOffset?: number) {
  await waitForRest(region, previousOffset);
  return region.evaluate(scorePosition);
}

function scorePosition(box: Element, requestedColumn?: number) {
  const bounds = box.getBoundingClientRect();
  const range = document.createRange();
  const rows = box.querySelector('table')!.rows;
  const visible: number[] = [];
  for (const row of rows) {
    const label = row.cells[0];
    const header = label.getBoundingClientRect();
    if (Math.abs(header.left - bounds.left) > 1) throw new Error(`Lost label: ${label.innerText}`);
    for (const cell of row.cells) {
      if (requestedColumn && cell !== label && cell.cellIndex !== requestedColumn) continue;
      range.selectNodeContents(cell);
      const text = range.getBoundingClientRect();
      const rect = cell.getBoundingClientRect();
      const left = cell === label ? bounds.left : header.right;
      const inView = text.right > left + 1 && text.left < bounds.right - 1;
      if (
        !text.width ||
        !cell.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
        text.left < rect.left - 1 ||
        text.right > rect.right + 1 ||
        (inView && (text.left < left - 1 || text.right > bounds.right))
      ) {
        throw new Error(
          `Clipped at ${box.scrollLeft}: ${label.innerText}, column ${cell.cellIndex}, ${range}`,
        );
      }
      if (cell === label) {
        if (!inView) throw new Error(`Hidden label: ${label.innerText}`);
      } else if (row === rows[0]) {
        if (inView) visible.push(cell.cellIndex);
      } else if (visible.includes(cell.cellIndex) !== inView) {
        throw new Error(`Score and heading do not align: ${label.innerText}, ${range}`);
      }
    }
  }
  if (!visible.length) throw new Error(`No visible scores at ${box.scrollLeft}`);
  return {
    visible,
    firstRow: visible.map((column) => ({
      column,
      heading: rows[0].cells[column].innerText,
      label: rows[1].cells[0].innerText,
      value: rows[1].cells[column].innerText,
    })),
    columns: rows[0].cells.length - 1,
    offset: box.scrollLeft,
    end: box.scrollWidth - box.clientWidth,
  };
}

async function waitForScrollEnd(
  region: Locator,
  action: () => Promise<void>,
  javaScriptEnabled = true,
) {
  if (!javaScriptEnabled) return action();

  const stop = await region.evaluateHandle((box) => {
    const state = { settled: false };
    box.addEventListener(
      'scrollend',
      () => {
        state.settled = true;
      },
      { once: true },
    );
    return state;
  });
  try {
    await action();
    await expect
      .poll(() => stop.evaluate((state) => state.settled), { timeout: 2000, intervals: [50] })
      .toBe(true);
  } finally {
    await stop.dispose();
  }
}

async function wheel(region: Locator, delta: number, javaScriptEnabled: boolean) {
  expect(await region.evaluate((box) => box.matches(':hover'))).toBe(true);
  return waitForScrollEnd(region, () => region.page().mouse.wheel(delta, 0), javaScriptEnabled);
}

async function expectWholeScores(
  region: Locator,
  direction: 'right' | 'left',
  wheelStep?: number,
  javaScriptEnabled = true,
) {
  const start = await settledScores(region);
  expect(start.end).toBeGreaterThan(1);
  const target = direction === 'right' ? start.end : 0;
  expect(Math.abs(target - start.offset)).toBeGreaterThanOrEqual(start.end - 1);

  const seen = new Set(start.visible);
  const offsets = [start.offset];
  let { offset } = start;
  for (let step = 1; step <= 20 && Math.abs(target - offset) > 1; step++) {
    if (wheelStep) {
      await wheel(region, direction === 'right' ? wheelStep : -wheelStep, javaScriptEnabled);
    } else {
      await expect(region).toBeFocused();
      await waitForScrollEnd(
        region,
        () => region.page().keyboard.press(direction === 'right' ? 'ArrowRight' : 'ArrowLeft'),
        javaScriptEnabled,
      );
    }
    const next = await settledScores(region, offset);
    const progress = direction === 'right' ? next.offset - offset : offset - next.offset;
    expect(progress, `scrolling ${direction} at step ${step}`).toBeGreaterThan(0);
    offset = next.offset;
    offsets.push(offset);
    for (const column of next.visible) seen.add(column);
  }
  expect(Math.abs(target - offset)).toBeLessThanOrEqual(1);
  const columns = Array.from({ length: start.columns }, (_, i) => i + 1);
  const missing = columns.filter((column) => !seen.has(column));
  expect(
    missing,
    `Missing score columns scrolling ${direction} at offsets ${offsets.join(', ')}`,
  ).toEqual([]);
}

for (const device of ['Desktop Chrome', 'Desktop Safari', 'Desktop Firefox']) {
  const { defaultBrowserType: browserName, userAgent } = devices[device];
  const scores = test.extend({
    browserName,
    launchOptions: async ({ launchOptions }, use) => {
      if (browserName !== 'firefox' || process.platform !== 'darwin') return use(launchOptions);
      const home = await mkdtemp(join(tmpdir(), 'poster-scores-'));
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
  scores.describe(browserName, () => {
    scores.use({ userAgent });

    const walks = [undefined, 60, 100].flatMap((wheelStep) =>
      ['normal', '.12em'].map((spacing) => ({ width: 320, size: '200%', spacing, wheelStep })),
    );
    walks.push({ width: 375, size: '250%', spacing: '.12em', wheelStep: undefined });
    if (browserName === 'chromium') {
      for (const spacing of ['normal', '.12em']) {
        for (const width of [280, 320, 375]) {
          for (const size of ['225%', '250%']) walks.push({ width, size, spacing, wheelStep: 60 });
        }
        walks.push({ width: 375, size: '300%', spacing, wheelStep: 60 });
      }
    }
    if (browserName === 'webkit') {
      walks.push(
        { width: 320, size: '150%', spacing: 'normal', wheelStep: 100 },
        { width: 300, size: '125%', spacing: 'normal', wheelStep: 100 },
      );
    }
    for (const { width, size, spacing, wheelStep } of walks) {
      const gesture = wheelStep ? `${wheelStep}px horizontal wheel steps` : 'arrow keys';
      scores(
        `${gesture} reveal every whole score beside its row label at ${width}px with ${size} text and ${spacing} spacing`,
        async ({ page }) => {
          const regions = await posterTables(page, width, spacing, size);
          for (const region of await regions.all()) {
            await region.scrollIntoViewIfNeeded();
            if (wheelStep) {
              await region.hover();
            } else {
              await region.focus();
              await expect(region).toBeFocused();
            }
            await expectWholeScores(region, 'right', wheelStep);
            await expectWholeScores(region, 'left', wheelStep);
          }
        },
      );
    }

    if (browserName === 'webkit') {
      for (const entry of ['Tab', 'focus()']) {
        for (const key of ['ArrowRight', 'ArrowLeft']) {
          const title = `first ${key} after ${entry} moves one model column`;
          scores(title, async ({ page, baseURL, browser }) => {
            expect(browser.browserType().name()).toBe('webkit');
            expect(baseURL).toMatch(/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/?$/);
            const origin = new URL(baseURL!).origin;
            await page.route('**/*', async (route) => {
              if (new URL(route.request().url()).origin !== origin) return route.abort();
              if (route.request().resourceType() !== 'document') return route.continue();
              const response = await route.fetch({ maxRedirects: 0 });
              const body = (await response.text()).replace(
                /\bhref\s*=\s*(["'])\s*(?:[a-z][a-z0-9+.-]*:|\/\/)[^"']*\1/gi,
                'href="#neutralized"',
              );
              await route.fulfill({ response, body });
            });
            await page.addInitScript(() => {
              for (const type of ['click', 'auxclick']) {
                window.addEventListener(type, (event) => event.preventDefault(), true);
              }
            });

            const regions = await posterTables(page, 528, '.12em');
            const foreign = await page.evaluate(() =>
              Array.from(document.links).some(
                (link) => !link.href.startsWith(location.origin + '/'),
              ),
            );
            expect(foreign).toBe(false);
            const region = regions.filter({ has: page.locator('caption#models') });
            await region.scrollIntoViewIfNeeded();
            const right = key === 'ArrowRight';
            if (!right) await region.evaluate((box) => box.scrollTo(box.scrollWidth, 0));
            await waitForRest(region);
            if (entry === 'Tab') {
              const heading = page.getByRole('heading', { level: 2, name: 'Results', exact: true });
              await heading.evaluate((el) => el.focus({ preventScroll: true }));
              await expect(heading).toBeFocused();
              await page.keyboard.press('Tab');
            } else {
              await region.focus();
            }

            const start = await settledScores(region);
            expect(start.columns).toBe(4);
            expect(start.end).toBeGreaterThan(1);
            expect(Math.abs(start.offset - (right ? 0 : start.end))).toBeLessThanOrEqual(1);
            expect(start.visible).toEqual(right ? [1, 2] : [3, 4]);
            const pagePosition = () => page.evaluate(() => [window.scrollX, window.scrollY]);
            const before = await pagePosition();
            await expect(region).toBeInViewport();
            await expect(region).toBeFocused();
            await waitForScrollEnd(region, () => page.keyboard.press(key));
            expect((await settledScores(region, start.offset)).visible).toEqual([2, 3]);
            await expect(region).toBeFocused();
            expect(await pagePosition()).toEqual(before);
          });
        }
      }
    }

    scores(
      'nearest scrollIntoView clears the sticky row label at 280px with default text',
      async ({ page }) => {
        const regions = await posterTables(page, 280, 'normal', '100%');
        for (const region of await regions.all()) {
          await region.focus();
          for (let step = 0; step < 3; step++) {
            const { offset, end } = await region.evaluate((box) => ({
              offset: box.scrollLeft,
              end: box.scrollWidth - box.clientWidth,
            }));
            if (offset >= end - 1) break;
            await expect(region).toBeFocused();
            await waitForScrollEnd(region, () => page.keyboard.press('ArrowRight'));
            await waitForRest(region, offset);
          }
          const cells = region.getByRole('row').nth(1).getByRole('cell');
          const last = await cells.count();
          const backwards = Array.from({ length: last }, (_, i) => last - i);
          const forwards = [...backwards].reverse();
          const requests = [1, ...backwards, ...forwards, ...backwards];
          for (const [index, column] of requests.entries()) {
            const previous = requests[index - 1];
            if (
              last === 4 &&
              ((previous === 2 && column === 1) || (previous === 3 && column === 4))
            ) {
              expect((await region.evaluate(scorePosition)).visible).toEqual([2, 3]);
            }
            await cells
              .nth(column - 1)
              .evaluate((cell) => cell.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
            await waitForRest(region);
            const result = await region.evaluate(scorePosition, column);
            expect(result.visible).toContain(column);
          }
        }
      },
    );

    scores.describe('native score reveals without JavaScript', () => {
      scores.use({ javaScriptEnabled: false });
      if (browserName === 'webkit') {
        const measures = ['Water temperature', 'Dissolved oxygen', 'Specific conductance', 'pH'];
        const rightFirst = [1, 2, 3, 4, 3, 2, 1];
        const leftFirst = [4, 3, 2, 1, 2, 3, 4];
        for (const [label, size, spacing, values, walk, headings = measures] of [
          ['Graph-Laplacian', '200%', 'normal', ['0.86', '0.70', '0.38', '0.12'], rightFirst],
          ['None (full model)', '250%', '.12em', ['0.860', '0.722', '0.315', '0.131'], leftFirst],
          [
            'Water temperature, graph',
            '300%',
            '.12em',
            ['0.86', '0.86', '0.85'],
            [1, 2, 3, 2, 1],
            ['One station', 'Repeated 20%', 'Whole subbasin'],
          ],
        ] as const) {
          scores(
            `60px wheel steps reach adjacent ${label} scores at 320px with ${size} text and ${spacing} spacing`,
            async ({ page, browser, javaScriptEnabled }) => {
              expect(browser.browserType().name()).toBe('webkit');
              expect(javaScriptEnabled).toBe(false);
              const regions = await posterTables(page, 320, spacing, size);
              const region = regions.filter({
                has: page.getByRole('rowheader', { name: label, exact: true }),
              });
              await region.hover();
              if (walk[0] === 4) await region.evaluate((box) => box.scrollTo(box.scrollWidth, 0));
              let view = await settledScores(region);
              for (const [step, column] of walk.entries()) {
                if (step > 0) {
                  await wheel(region, column > walk[step - 1] ? 60 : -60, javaScriptEnabled);
                  view = await settledScores(region, view.offset);
                  const quietUntil = performance.now() + 1000;
                  do {
                    expect(await settledScores(region)).toEqual(view);
                  } while (performance.now() < quietUntil);
                }
                expect(view.firstRow, `step ${step}`).toEqual([
                  { column, heading: headings[column - 1], label, value: values[column - 1] },
                ]);
                const edges = await region.evaluate((box, i) => {
                  const rows = box.querySelector('table')!.rows;
                  return Array.from(rows, (row) => row.cells[i].getBoundingClientRect().left);
                }, column);
                expect(Math.max(...edges) - Math.min(...edges)).toBeLessThanOrEqual(1);
                if (column === 1) expect(view.offset).toBe(0);
                if (column === headings.length) {
                  expect(Math.abs(view.end - view.offset)).toBeLessThanOrEqual(1);
                }
              }
            },
          );
        }
      }
      scores(
        'Annual cycle minus sign and last digit are hittable on return at 320px with 300% text and .12em spacing',
        async ({ page }) => {
          const regions = await posterTables(page, 320, '.12em', '300%');
          const region = regions.filter({ has: page.locator('caption#ablation') });
          const row = region.getByRole('row').filter({ hasText: 'Annual cycle' });
          const cells = row.getByRole('cell');
          await expect(cells.first()).toHaveText('−0.721');

          for (const column of [1, 4, 1]) {
            await cells
              .nth(column - 1)
              .evaluate((cell) =>
                cell.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }),
              );
            expect((await settledScores(region)).visible).toEqual([column]);
            if (column !== 1) continue;

            const score = row.getByText('−0.721', { exact: true });
            await expect(score).toBeInViewport();
            const hits = await score.evaluate((score) => {
              if (!score.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
                return [];
              const text = score.firstChild;
              if (!(text instanceof Text)) return [];
              const range = document.createRange();
              return [0, text.length - 1].map((index) => {
                range.setStart(text, index);
                range.setEnd(text, index + 1);
                const { x, y, width, height } = range.getBoundingClientRect();
                if (!width || !height) return null;
                const hit = document.elementFromPoint(x + width / 2, y + height / 2);
                return hit === score ? range.toString() : null;
              });
            });
            expect(hits).toEqual(['−', '1']);
          }
        },
      );

      scores(
        'scrollIntoView keeps the requested full-model score at 280px with 275% text and .12em spacing',
        async ({ page }) => {
          const regions = await posterTables(page, 280, '.12em', '275%');
          const region = regions.filter({ has: page.locator('caption#ablation') });
          await region.focus();
          const cells = region.getByRole('row').nth(1).getByRole('cell');
          const expected = [
            { column: 1, heading: 'Water temperature', value: '0.860' },
            { column: 2, heading: 'Dissolved oxygen', value: '0.722' },
            { column: 3, heading: 'Specific conductance', value: '0.315' },
            { column: 4, heading: 'pH', value: '0.131' },
          ];
          expect((await settledScores(region)).visible).toEqual([1]);
          for (const inline of ['start', 'center', 'end', 'nearest'] as const) {
            for (const target of [...expected, ...expected.toReversed()]) {
              await cells
                .nth(target.column - 1)
                .evaluate(
                  (cell, inline) => cell.scrollIntoView({ block: 'nearest', inline }),
                  inline,
                );
              const result = await settledScores(region);
              expect(result.firstRow, `${inline} column ${target.column}`).toEqual([
                { ...target, label: 'None (full model)' },
              ]);
            }
          }
        },
      );
    });

    const conductance = {
      column: 3,
      heading: 'Specific conductance',
      label: 'Graph-Laplacian',
      value: '0.38',
    };
    const oxygen = {
      column: 2,
      heading: 'Dissolved oxygen',
      label: 'Graph-Laplacian',
      value: '0.70',
    };
    const fullModel = { ...conductance, label: 'None (full model)', value: '0.315' };
    for (const [width, start, inline, target, size = '200%', spacing = 'normal'] of [
      [320, 1, 'nearest', conductance],
      [375, 1, 'nearest', conductance],
      [375, 2, 'nearest', conductance],
      [375, 4, 'nearest', conductance],
      [375, 1, 'center', conductance],
      [375, 1, 'start', oxygen],
      [375, 4, 'end', oxygen],
      [320, 1, 'center', conductance, '250%', '.12em'],
      [320, 1, 'center', fullModel, '250%', '.12em'],
      [375, 4, 'nearest', { ...oxygen, label: fullModel.label, value: '0.722' }, '300%'],
    ] as const) {
      scores(
        `${inline} scrollIntoView reveals ${target.heading} for ${target.label} from column ${start} at ${width}px with ${size} text and ${spacing} spacing`,
        async ({ page }) => {
          const regions = await posterTables(page, width, spacing, size);
          const region = regions.filter({
            has: page.getByRole('rowheader', { name: target.label, exact: true }),
          });
          await region.scrollIntoViewIfNeeded();
          await region.focus();
          let position = await settledScores(region);
          expect(position.offset).toBe(0);
          for (let column = 1; column < start; column++) {
            await expect(region).toBeFocused();
            await waitForScrollEnd(region, () => page.keyboard.press('ArrowRight'));
            position = await settledScores(region, position.offset);
            expect(position.visible).toContain(column + 1);
          }
          expect(position.visible).toContain(start);
          if (start === 4) expect(Math.abs(position.end - position.offset)).toBeLessThanOrEqual(1);

          const score = region
            .getByRole('row')
            .nth(1)
            .getByRole('cell')
            .nth(target.column - 1);
          await score.evaluate(
            (cell, inline) => cell.scrollIntoView({ block: 'nearest', inline }),
            inline,
          );
          const result = await settledScores(region);
          expect(result.firstRow).toContainEqual(target);
        },
      );
    }
  });
}

test.describe('reading the full poster without JavaScript', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });

  for (const wheelStep of [40, 60]) {
    for (const spacing of ['normal', '.12em']) {
      test(`${wheelStep}px horizontal wheel steps reveal whole scores in both directions at 528px with 200% text and ${spacing} spacing`, async ({
        page,
        javaScriptEnabled,
      }) => {
        const regions = await posterTables(page, 528, spacing);
        const tables = regions.filter({
          has: page.getByRole('columnheader', { name: /^(Model|Measure and model)$/ }),
        });
        await expect(tables).toHaveCount(2);
        const ridge = tables.getByRole('row').filter({ hasText: 'Specific conductance, Ridge' });
        await expect(ridge.getByRole('cell')).toHaveText(['−0.11', '−0.17', '−1.18']);
        for (const region of await tables.all()) {
          await region.hover();
          await expectWholeScores(region, 'right', wheelStep, javaScriptEnabled);
          await expectWholeScores(region, 'left', wheelStep, javaScriptEnabled);
        }
      });
    }
  }

  for (const [width, size, spacing] of [
    [527, '200%', 'normal'],
    [528, '200%', 'normal'],
    [600, '200%', 'normal'],
    [527, '200%', '.12em'],
    [528, '200%', '.12em'],
    [600, '200%', '.12em'],
    [280, '250%', '.12em'],
    [320, '256%', 'normal'],
    [280, '258%', '.12em'],
    [320, '260%', 'normal'],
    [375, '260%', 'normal'],
    [280, '275%', '.12em'],
    [320, '279%', '.12em'],
    [280, '300%', '.12em'],
    [320, '300%', '.12em'],
  ] as const) {
    test(`whole scores and headings on both arrow key passes at ${width}px with ${size} text and ${spacing} spacing`, async ({
      page,
      javaScriptEnabled,
    }) => {
      const regions = await posterTables(page, width, spacing, size);
      const ridge = regions
        .nth(1)
        .getByRole('row')
        .filter({ hasText: 'Specific conductance, Ridge' });
      await expect(ridge.getByRole('cell').first()).toHaveText('−0.11');
      for (const region of await regions.all()) {
        await region.scrollIntoViewIfNeeded();
        await region.focus();
        const start = await settledScores(region);
        if (start.end === 0) {
          expect(start.visible).toHaveLength(start.columns);
          continue;
        }
        await expectWholeScores(region, 'right', undefined, javaScriptEnabled);
        await expectWholeScores(region, 'left', undefined, javaScriptEnabled);
      }
    });
  }

  test('the Annual cycle minus sign stays visible at 280px on load and return with .12em spacing', async ({
    page,
    javaScriptEnabled,
  }) => {
    const regions = await posterTables(page, 280, '.12em');
    const annual = regions.nth(2).getByRole('row').filter({ hasText: 'Annual cycle' });
    await expect(annual.getByRole('cell').first()).toHaveText('−0.721');
    for (const region of await regions.all()) {
      await region.scrollIntoViewIfNeeded();
      expect((await settledScores(region)).visible).toContain(1);
      await region.focus();
      await expectVisibleFocus(region);
      await expectWholeScores(region, 'right', undefined, javaScriptEnabled);
      await expectWholeScores(region, 'left', undefined, javaScriptEnabled);
      expect((await settledScores(region)).visible).toContain(1);
    }
  });

  test('Work, Research and CV each offer two consecutive keyboard destinations', async ({
    page,
  }) => {
    for (const path of ['/garden/', topic, '/cv/']) {
      await page.goto(path);
      const pdf = page.locator(`main a[href="${RIVERNETS_PDF}"]`);
      const text = page.getByRole('link', { name: label, exact: true });
      await expect(text).toHaveAttribute('href', RIVERNETS_POSTER);
      await pdf.focus();
      await page.keyboard.press('Tab');
      await expectVisibleFocus(text);
      await page.keyboard.press('Shift+Tab');
      await expectVisibleFocus(pdf);
      await page.keyboard.press('Tab');
      await expectVisibleFocus(text);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(RIVERNETS_POSTER);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        /RiverNets: Graph-Laplacian Regression .* in the Colorado River Basin/,
      );
      await expect(page.getByRole('link', { name: 'View original poster (PDF)' })).toHaveAttribute(
        'href',
        RIVERNETS_PDF,
      );
    }
  });

  test('the results jump moves focus, and tables scroll independently at 200% text', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 812 });
    await page.goto(RIVERNETS_POSTER);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const jump = page.getByRole('link', { name: 'Jump to results' });
    await expect(jump).toHaveAttribute('href', '#results');
    await jump.focus();
    await expect(jump).toBeFocused();
    await jump.press('Enter');
    await expect(page).toHaveURL(`${RIVERNETS_POSTER}#results`);
    await expectVisibleFocus(page.getByRole('heading', { level: 2, name: 'Results', exact: true }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

    const tables = page.getByRole('table');
    await expect(tables).toHaveCount(4);
    for (const table of await tables.all()) {
      const caption = await table.locator('caption').innerText();
      expect(caption.trim()).not.toBe('');
      await expect(table).toHaveAccessibleName(caption);
      const region = page.getByRole('region', { name: caption });
      await page.keyboard.press('Tab');
      await expectVisibleFocus(region);
      await page.keyboard.press('ArrowRight');
      await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      expect(await page.evaluate(() => window.scrollX)).toBe(0);
    }
  });

  test('copied scores keep cell boundaries while readers hear both signs', async ({ page }) => {
    await page.goto(RIVERNETS_POSTER);
    const models = page.getByRole('table').first();
    await expect(models.getByRole('row').last()).toMatchAriaSnapshot(`
      - row:
        - rowheader "Graph lead"
        - cell "0.00"
        - cell "minus 0.03"
        - cell "plus 0.36"
        - cell "plus 0.09"
    `);
    const text = await models.locator('tbody').evaluate((body) => {
      const selection = window.getSelection()!;
      selection.selectAllChildren(body);
      return selection.toString();
    });
    expect(text.trim().split('\n').slice(-2)).toEqual([
      'Gradient boosting\t0.83\t0.73\t−0.09\t−0.17',
      'Graph lead\t0.00\t−0.03\t+0.36\t+0.09',
    ]);
  });

  for (const width of [320, 375]) {
    for (const [size, spacing] of [
      ['100%', 'normal'],
      ['200%', 'normal'],
      ['200%', '.12em'],
    ]) {
      test(`poster labels and scores fit at both edges at ${width}px with ${size} text and ${spacing} spacing`, async ({
        page,
      }) => {
        const regions = await posterTables(page, width, spacing, size);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        for (const region of await regions.all()) {
          for (const edge of ['left', 'right']) {
            await region.evaluate((box, edge) => {
              box.scrollLeft = edge === 'left' ? 0 : box.scrollWidth;
            }, edge);
            await waitForRest(region);
            const errors = await region.evaluate(
              (box, { edge, maxLines }) => {
                const bounds = box.getBoundingClientRect();
                const errors: string[] = [];
                const range = document.createRange();
                function checkText(element: Element) {
                  range.selectNodeContents(element);
                  const text = range.getBoundingClientRect();
                  const cell = element.getBoundingClientRect();
                  if (
                    !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
                    !text.width ||
                    text.left < Math.max(bounds.left, cell.left) - 1 ||
                    text.right > Math.min(bounds.right, cell.right) + 1
                  )
                    errors.push(`Clipped text: ${range.toString()}`);
                  return text;
                }
                const target = edge === 'left' ? 0 : box.scrollWidth - box.clientWidth;
                if (Math.abs(box.scrollLeft - target) > 1) errors.push(`Missed ${edge} edge`);
                checkText(box.querySelector('caption')!);
                for (const row of box.querySelectorAll('tr')) {
                  const label = row.cells[0];
                  const score = row.cells[edge === 'left' ? 1 : row.cells.length - 1];
                  const name = checkText(label);
                  const lines = Math.round(
                    name.height / parseFloat(getComputedStyle(label).lineHeight),
                  );
                  if (lines > maxLines) errors.push(`${lines} lines: ${label.innerText}`);
                  checkText(score);
                  const first = label.getBoundingClientRect();
                  const value = score.getBoundingClientRect();
                  if (
                    first.left < bounds.left - 1 ||
                    first.right > value.left + 1 ||
                    value.right > bounds.right + 1
                  )
                    errors.push(`${edge}: ${row.innerText}`);
                }
                return errors;
              },
              { edge, maxLines: size === '100%' ? 4 : 8 },
            );
            expect(errors).toEqual([]);
          }
        }
      });
    }
  }

  test('the poster fits all columns in print', async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 960 });
    await page.emulateMedia({ media: 'print' });
    await page.goto(RIVERNETS_POSTER);
    const tables = page.getByRole('table');
    await expect(tables).toHaveCount(4);
    for (const table of await tables.all()) {
      await expect(table).toBeVisible();
      expect(await table.evaluate((el) => el.scrollWidth <= el.parentElement!.clientWidth)).toBe(
        true,
      );
    }
  });

  test('the reading version keeps the poster scope, model, plots and map in text', async ({
    page,
  }) => {
    await page.goto(RIVERNETS_POSTER);
    const article = page.getByRole('article');
    await expect(article).not.toContainText(/28 stations|turbidity|@/i);
    await expect(article.locator('a[href^="mailto:"]')).toHaveCount(0);
    for (const phrase of [
      'Andrew Chincea and Yunus Kaya',
      '26 stations',
      'October 2025 to October 2026',
      '67,401 river cells',
      '67 nodes',
      '26 by 26 matrix',
      'Coefficient penalty',
      'River network penalty',
      'R² (R squared)',
      '20 random samples, each with about 20% of the stations',
      'five stations for water temperature, five for specific conductance and four for pH',
      'The poster labels the middle point on each line “3”',
      'mean of the held-out observations, with equal weight for each station',
      'A score of zero means the model has the same squared error as that prediction.',
      'A negative score means it has more squared error.',
      'lower error at 20 stations and higher error at 4',
      'Flaming Gorge Dam, Glen Canyon Dam and Hoover Dam',
    ])
      await expect(article).toContainText(phrase, { useInnerText: true });
    await expect(article.getByRole('heading', { name: 'Works cited' })).toBeVisible();
    await expect(article.locator('.sources li')).toHaveCount(8);

    const tables = article.getByRole('table');
    const holdouts = tables.nth(1);
    await expect(holdouts).toHaveAccessibleName(
      /five stations for water temperature and specific conductance and four for pH/,
    );
    await expect(holdouts.getByRole('columnheader').nth(2)).toHaveText('Repeated 20%');
    for (const [index, columns, rows, heading] of [
      [0, 5, 8, 'Model'],
      [1, 4, 9, 'Measure and model'],
      [2, 5, 10, 'Input removed'],
      [3, 3, 5, 'Subbasin'],
    ] as const) {
      const table = tables.nth(index);
      await expect(table.getByRole('columnheader').first()).toHaveAccessibleName(heading);
      await expect(table.locator('thead th[scope=col]')).toHaveCount(columns);
      await expect(table.locator('tbody th[scope=row]')).toHaveCount(rows);
      await expect(table.getByRole('cell')).toHaveCount(rows * (columns - 1));
    }
    for (const name of [
      'Graph-Laplacian 0.86 0.70 0.38 0.12',
      'Graph lead 0.00 minus 0.03 plus 0.36 plus 0.09',
      'Specific conductance, graph 0.38 0.26 minus 0.24',
      'None (full model) 0.860 0.722 0.315 0.131',
      'Graph term 0.000 minus 0.008 minus 0.449 minus 0.109',
      'Water temperature Not reported minus 0.211 plus 0.025 Not reported',
      'Lower Colorado and Verde 3 minus 0.52',
    ]) {
      await expect(article.getByRole('row', { name, exact: true })).toBeVisible();
    }
  });
});

import { expect, test, type Locator } from '@playwright/test';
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

    // The full-row PDF target must leave the adjacent HTML link clickable.
    await row.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(RIVERNETS_POSTER);
    const back = page.getByRole('link', { name: 'Water quality research' });
    await back.click();
    await expect(page).toHaveURL(topic);
  });
}

test('arrow keys reveal every whole score beside its row label at 320px with enlarged, spaced text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(RIVERNETS_POSTER);
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = '200%';
    for (const element of document.querySelectorAll<HTMLElement>('main *')) {
      element.style.letterSpacing = '.12em';
    }
    await document.fonts.ready;
  });

  const regions = page.getByRole('region').filter({ has: page.getByRole('table') });
  await expect(regions).toHaveCount(4);
  for (const region of await regions.all()) {
    await region.scrollIntoViewIfNeeded();
    await region.focus();
    let unread: string[] | undefined;
    for (;;) {
      const { clipped, atEnd } = await region.evaluate((box) => {
        const bounds = box.getBoundingClientRect();
        const range = document.createRange();
        const clipped: string[] = [];
        for (const row of box.querySelectorAll('tbody tr')) {
          const label = row.querySelector('th')!;
          const left = Math.max(bounds.left, label.getBoundingClientRect().right);
          for (const cell of row.querySelectorAll('td')) {
            if (cell.innerText === 'Not reported') continue;
            range.selectNodeContents(cell);
            const text = range.getBoundingClientRect();
            if (!text.width || text.left < left || text.right > bounds.right) {
              clipped.push(`${label.innerText}, column ${cell.cellIndex}: ${range.toString()}`);
            }
          }
        }
        return { clipped, atEnd: box.scrollLeft + box.clientWidth >= box.scrollWidth - 1 };
      });
      unread = unread?.filter((score) => clipped.includes(score)) ?? clipped;
      if (atEnd) break;

      const stop = await region.evaluateHandle((box) => ({
        settled: new Promise<void>((resolve) => {
          box.addEventListener('scrollend', () => resolve(), { once: true });
        }),
      }));
      await page.keyboard.press('ArrowRight');
      await stop.evaluate(({ settled }) => settled);
      await stop.dispose();
    }
    expect(unread).toEqual([]);
  }
});

test.describe('reading the full poster without JavaScript', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });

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
    await page.getByRole('link', { name: 'Jump to results' }).press('Enter');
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
        await page.setViewportSize({ width, height: 568 });
        await page.goto(RIVERNETS_POSTER);
        await page.evaluate(
          async ({ size, spacing }) => {
            document.documentElement.style.fontSize = size;
            for (const element of document.querySelectorAll<HTMLElement>('main *')) {
              element.style.letterSpacing = spacing;
            }
            await document.fonts.ready;
          },
          { size, spacing },
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        const regions = page.getByRole('region').filter({ has: page.getByRole('table') });
        await expect(regions).toHaveCount(4);
        for (const region of await regions.all()) {
          const errors = await region.evaluate(
            (box, maxLines) => {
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
              for (const edge of ['left', 'right']) {
                box.scrollLeft = edge === 'left' ? 0 : box.scrollWidth;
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
              }
              return errors;
            },
            size === '100%' ? 4 : 8,
          );
          expect(errors).toEqual([]);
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
    for (const [index, columns, rows] of [
      [0, 5, 8],
      [1, 4, 9],
      [2, 5, 10],
      [3, 3, 5],
    ]) {
      const table = tables.nth(index);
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

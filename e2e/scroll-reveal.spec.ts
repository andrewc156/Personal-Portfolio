import { test, expect, type Locator, type Page } from '@playwright/test';

const HOME_TARGETS = [
  { selector: '#mission-title', mode: '' },
  { selector: '#mission .mission', mode: '' },
  { selector: '#open-science-title', mode: 'rise' },
  { selector: '#open-science .home-section__body > p', mode: 'rise' },
];
const HOME_CITATIONS = '[data-recent-work] > li';
const HOME_CARDS = '.research-grid > li';
const INDEX_CARDS = '.research-index__grid > li';
const TOPIC = '/research/water-quality/';
const TOPIC_HEADINGS = ['#topic-methods', '#topic-results', '#topic-work'];

interface Motion {
  transform: string;
  opacity: number;
  animationName: string;
}

function motion(locator: Locator): Promise<Motion> {
  return locator.evaluate((el) => {
    const s = getComputedStyle(el);
    return { transform: s.transform, opacity: Number(s.opacity), animationName: s.animationName };
  });
}

/** A transform with no vertical offset, which is the resting state. */
function translateY(transform: string): number {
  if (transform === 'none') return 0;
  const m = /matrix\(([^)]+)\)/.exec(transform);
  return m ? Number(m[1]!.split(',')[5]) : Number.NaN;
}

async function expectResting(locator: Locator): Promise<void> {
  await expect
    .poll(async () => {
      const m = await motion(locator);
      return Math.abs(translateY(m.transform)) < 0.01 && m.opacity === 1;
    })
    .toBe(true);
}

async function scrollIntoMiddle(page: Page, locator: Locator): Promise<void> {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(400);
}

test.describe('F30 scroll reveals', () => {
  test('marks only the planned home and research targets', async ({ page }) => {
    await page.goto('/');
    const marked = page.locator('[data-scroll-reveal]');
    await expect(page.locator(`${HOME_CITATIONS}[data-scroll-reveal]`)).toHaveCount(5);
    await expect(page.locator(`${HOME_CARDS}[data-scroll-reveal]`)).toHaveCount(3);
    await expect(marked).toHaveCount(HOME_TARGETS.length + 5 + 3);
    for (const { selector, mode } of HOME_TARGETS) {
      await expect(page.locator(selector)).toHaveAttribute('data-scroll-reveal', mode);
    }
    await expect(
      page.locator('[data-repos] [data-scroll-reveal], [data-repos][data-scroll-reveal]'),
    ).toHaveCount(0);
    for (const id of ['teaching', 'contact']) {
      await expect(page.locator(`#${id} [data-scroll-reveal]`)).toHaveCount(0);
    }

    await page.goto(TOPIC);
    await expect(page.locator('[data-scroll-reveal]')).toHaveCount(TOPIC_HEADINGS.length);
    for (const selector of TOPIC_HEADINGS) {
      await expect(page.locator(selector)).toHaveAttribute('data-scroll-reveal', 'rise');
    }
    await expect(
      page.locator('h1[data-scroll-reveal], #topic-about[data-scroll-reveal]'),
    ).toHaveCount(0);

    await page.goto('/research/');
    await expect(page.locator(`${INDEX_CARDS}[data-scroll-reveal]`)).toHaveCount(3);
    await expect(page.locator('[data-scroll-reveal]')).toHaveCount(3);

    for (const path of ['/about/', '/cv/', '/garden/', '/rising-water/']) {
      await page.goto(path);
      await expect(page.locator('[data-scroll-reveal]'), path).toHaveCount(0);
    }
  });

  for (const { width, homeColumns, indexColumns } of [
    { width: 375, homeColumns: 1, indexColumns: 1 },
    { width: 640, homeColumns: 1, indexColumns: 2 },
    { width: 768, homeColumns: 3, indexColumns: 2 },
    { width: 1280, homeColumns: 3, indexColumns: 3 },
  ]) {
    test(`card stagger follows reading order and resets on each row at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 600 });
      for (const [path, selector, columns] of [
        ['/', HOME_CARDS, homeColumns],
        ['/research/', INDEX_CARDS, indexColumns],
      ] as const) {
        await page.goto(path);
        const cards = await page.locator(selector).evaluateAll((items) =>
          items.map((item) => {
            const start = getComputedStyle(item).animationRangeStart;
            return {
              top: (item as HTMLElement).offsetTop,
              start: Number.parseFloat(start.replace(/^entry\s*/, '') || '0'),
            };
          }),
        );
        expect(cards).toHaveLength(3);
        for (const [i, card] of cards.entries()) {
          if (i % columns === 0) {
            expect(card.start).toBe(0);
            if (i > 0) expect(card.top).toBeGreaterThan(cards[i - 1]!.top);
          } else {
            expect(card.top).toBe(cards[i - 1]!.top);
            expect(card.start).toBeGreaterThan(cards[i - 1]!.start);
          }
        }
      }
    });
  }

  test('a focused link brings its card to rest during entry', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const card = page.locator(HOME_CARDS).last();
    await card.evaluate((el) => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top - window.innerHeight + 16, behavior: 'instant' });
    });
    await expect.poll(async () => translateY((await motion(card)).transform)).toBeGreaterThan(0);
    const scroll = await page.evaluate(() => window.scrollY);
    const link = card.getByRole('link').first();
    await link.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
    await expect(link).toBeFocused();
    await expectResting(card);
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  });

  test('targets settle at rest once fully in view', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    for (const { selector } of HOME_TARGETS) {
      const target = page.locator(selector);
      await scrollIntoMiddle(page, target);
      await expectResting(target);
    }

    await page.goto(TOPIC);
    for (const selector of TOPIC_HEADINGS) {
      const target = page.locator(selector);
      await scrollIntoMiddle(page, target);
      await expectResting(target);
    }
  });

  test('rise targets keep full opacity during entry', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(TOPIC);
    const heading = page.locator('#topic-work');
    // Place the heading just inside the bottom edge, partway through its entry range.
    await heading.evaluate((el) => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top - window.innerHeight + 4, behavior: 'instant' });
    });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    const m = await motion(heading);
    expect(m.opacity).toBe(1);
    expect(translateY(m.transform)).toBeGreaterThan(0);
    expect(Math.abs(translateY(m.transform))).toBeLessThanOrEqual(8);
  });

  test('fragment navigation and Back show targets at rest', async ({ page }) => {
    await page.goto('/#open-science');
    await expectResting(page.locator('#open-science-title'));
    await expectResting(page.locator('#open-science .home-section__body > p'));

    await page.goto(`${TOPIC}#topic-results`);
    await expectResting(page.locator('#topic-results'));

    await page.goto('/#mission');
    await expectResting(page.locator('#mission-title'));
    await page.goto(TOPIC);
    await page.goBack();
    await expect(page).toHaveURL(/#mission$/);
    await expectResting(page.locator('#mission-title'));
    await expectResting(page.locator('#mission .mission'));
  });

  test('reduced motion disables the reveals', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const path of ['/', '/research/', TOPIC]) {
      await page.goto(path);
      for (const target of await page.locator('[data-scroll-reveal]').all()) {
        const m = await motion(target);
        expect(m.animationName).toBe('none');
        expect(translateY(m.transform)).toBe(0);
        expect(m.opacity).toBe(1);
      }
    }
    await ctx.close();
  });

  test('content stays visible without JavaScript', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/');
    for (const { selector } of HOME_TARGETS) {
      const target = page.locator(selector);
      await expect(target).toBeVisible();
      await scrollIntoMiddle(page, target);
      await expectResting(target);
    }
    await ctx.close();
  });
});

test('Recent work heading pins within its grid row on wide, tall screens', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 672 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const heading = page.locator('#work-title');
  const body = page.locator('#work .home-section__body');
  const link = page.getByRole('link', { name: 'All work' });
  const top = (locator: Locator) => locator.evaluate((el) => el.getBoundingClientRect().top);

  // Move the start of the row above the viewport and let citations pass the heading.
  await body.evaluate((el) =>
    window.scrollBy({ top: el.getBoundingClientRect().top + 20, behavior: 'instant' }),
  );
  const linkTop = await top(link);
  await expect.poll(() => top(heading)).toBeCloseTo(24, 0);
  await page.evaluate(() => window.scrollBy({ top: 80, behavior: 'instant' }));
  await expect.poll(() => top(heading)).toBeCloseTo(24, 0);
  await expect.poll(() => top(link)).toBeCloseTo(linkTop - 80, 0);

  // Once the row ends, the heading's bottom moves out with the citations.
  await body.evaluate((el) =>
    window.scrollBy({ top: el.getBoundingClientRect().bottom - 10, behavior: 'instant' }),
  );
  await expect
    .poll(() => heading.evaluate((el) => el.getBoundingClientRect().bottom))
    .toBeCloseTo(10, 0);

  for (const viewport of [
    { width: 1023, height: 800 },
    { width: 1280, height: 671 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(heading).toHaveCSS('position', 'static');
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(heading).toHaveCSS('position', 'static');
  await page.emulateMedia({ media: 'print', reducedMotion: 'no-preference' });
  await expect(heading).toHaveCSS('position', 'static');
});

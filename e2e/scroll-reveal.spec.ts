import { test, expect, type Locator, type Page } from '@playwright/test';
import { AREAS } from './content';

const HOME_TARGETS = [
  { selector: '#mission .mission-copy', mode: 'mission' },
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

/** Scroll against the resting layout; the target's painted box includes the reveal. */
async function placeAtDepth(locator: Locator, depth: number, offset = 0): Promise<void> {
  await locator.evaluate(
    async (el, { depth, offset }) => {
      const { transform } = getComputedStyle(el);
      const rise = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
      window.scrollBy({
        top: el.getBoundingClientRect().top - rise - innerHeight * depth + offset,
        behavior: 'instant',
      });
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    },
    { depth, offset },
  );
}

async function scrollIntoMiddle(locator: Locator): Promise<void> {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
}

async function useObserverFallback(page: Page): Promise<void> {
  // Chromium implements native timelines. Present the same unsupported property
  // to its CSS and JS feature queries, leaving the real observer and keyframes intact.
  await page.route('**/*', async (route) => {
    if (!['document', 'stylesheet'].includes(route.request().resourceType()))
      return route.continue();
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        /\(\s*animation-timeline\s*:/g,
        '(unsupported-timeline:',
      ),
    });
  });
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (property: string, value?: string) => {
      if (property.includes('animation-timeline')) return false;
      return value === undefined ? supports(property) : supports(property, value);
    };
  });
}

test.describe('F30 scroll reveals', () => {
  test('marks only the planned home and research targets', async ({ page }) => {
    await page.goto('/');
    const marked = page.locator('[data-scroll-reveal]');
    await expect(page.locator(`${HOME_CITATIONS}[data-scroll-reveal]`)).toHaveCount(5);
    await expect(page.locator(`${HOME_CARDS}[data-scroll-reveal]`)).toHaveCount(AREAS.length);
    await expect(marked).toHaveCount(HOME_TARGETS.length + 5 + AREAS.length);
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
    await expect(page.locator(`${INDEX_CARDS}[data-scroll-reveal]`)).toHaveCount(AREAS.length);
    await expect(page.locator('[data-scroll-reveal]')).toHaveCount(AREAS.length);

    for (const path of ['/about/', '/cv/', '/garden/', '/rising-water/']) {
      await page.goto(path);
      await expect(page.locator('[data-scroll-reveal]'), path).toHaveCount(0);
    }
  });

  for (const { width, homeColumns, indexColumns } of [
    { width: 375, homeColumns: 1, indexColumns: 1 },
    { width: 640, homeColumns: 1, indexColumns: 2 },
    { width: 768, homeColumns: 3, indexColumns: 2 },
    { width: 1280, homeColumns: 3, indexColumns: 4 },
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
        // The index's first row normally fits on screen at load. Leave scroll room
        // on both sides so every real row can pass through the same entry band.
        await page.addStyleTag({ content: 'main { padding-block: 100vh !important; }' });
        await page.evaluate(() => document.fonts.ready);
        const cards = page.locator(selector);
        await expect(cards).toHaveCount(AREAS.length);
        const tops = await cards.evaluateAll((items) =>
          items.map((item) => (item as HTMLElement).offsetTop),
        );
        const travel = width <= 768 ? 16 : 24;
        for (let i = 0; i < tops.length; i += columns) {
          const row = cards.nth(i);
          if (i > 0) expect(tops[i]).toBeGreaterThan(tops[i - 1]!);
          await placeAtDepth(row, 0.94);
          expect(translateY((await motion(row)).transform)).toBeCloseTo(travel, 0);
          // Six pixels beyond each card's expected start, it should be moving
          // while the next card still holds its full travel.
          for (let col = 0; col < Math.min(columns, tops.length - i); col++) {
            expect(tops[i + col]).toBe(tops[i]);
            await placeAtDepth(row, 0.92, col * 12 + 6);
            const y = translateY((await motion(cards.nth(i + col))).transform);
            expect(y).toBeGreaterThan(0);
            expect(y).toBeLessThan(travel - 0.5);
            if (col + 1 < columns && i + col + 1 < tops.length) {
              expect(translateY((await motion(cards.nth(i + col + 1))).transform)).toBeCloseTo(
                travel,
                0,
              );
            }
          }
          await placeAtDepth(row, 0.72, (columns - 1) * 12 + 2);
          for (let col = 0; col < Math.min(columns, tops.length - i); col++) {
            await expectResting(cards.nth(i + col));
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
    await placeAtDepth(card, 0.84);
    await expect.poll(async () => translateY((await motion(card)).transform)).toBeGreaterThan(0);
    const scroll = await page.evaluate(() => window.scrollY);
    const link = card.getByRole('link').first();
    await link.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
    await expect(link).toBeFocused();
    await expectResting(card);
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  });

  for (const path of ['native', 'observer']) {
    test(`a citation link activates near its lower edge during ${path} entry`, async ({ page }) => {
      if (path === 'observer') await useObserverFallback(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const citation = page
        .locator(HOME_CITATIONS)
        .filter({ has: page.locator('a.citation__title') })
        .first();
      const link = citation.locator('a.citation__title');
      if (path === 'observer') {
        // Hold the time-based entrance only while aiming. Restore its normal rate
        // on pointerdown, so the site's pressed state governs the entire hold.
        await citation.evaluate((el) =>
          el.addEventListener(
            'animationstart',
            () => {
              const animation = el.getAnimations()[0]!;
              animation.playbackRate = 0;
              animation.currentTime = 42;
              el.addEventListener(
                'pointerdown',
                () => {
                  animation.playbackRate = 1;
                },
                { once: true },
              );
            },
            { once: true },
          ),
        );
      }
      await placeAtDepth(citation, 0.92);
      if (path === 'observer') {
        await expect
          .poll(() => citation.evaluate((el) => el.getAnimations()[0]?.playbackRate))
          .toBe(0);
      }
      const rise = translateY((await motion(citation)).transform);
      expect(rise).toBeGreaterThan(2);
      expect(rise).toBeLessThan(14);
      const point = await link.evaluate((anchor) => {
        const line = anchor.getClientRects()[0]!;
        return { x: line.left + 3, y: line.bottom - 1 };
      });
      const href = await link.evaluate((anchor) => (anchor as HTMLAnchorElement).href);
      // Fulfill the destination locally so activation never depends on the external site.
      await page.route(href, (route) =>
        route.fulfill({ contentType: 'text/html', body: '<title>Destination</title>' }),
      );
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      await expect(link).toBeFocused();
      await page.waitForTimeout(100);
      await page.mouse.up();
      await expect(page).toHaveURL(href);
    });
  }

  test('targets settle at rest once fully in view', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    for (const { selector } of HOME_TARGETS) {
      const target = page.locator(selector);
      await scrollIntoMiddle(target);
      await expectResting(target);
    }

    await page.goto(TOPIC);
    for (const selector of TOPIC_HEADINGS) {
      const target = page.locator(selector);
      await scrollIntoMiddle(target);
      await expectResting(target);
    }
  });

  for (const width of [375, 1280]) {
    test(`Mission, citations and short headings settle through the text band at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: 'main { padding-block-start: 100vh !important; }' });
      const mission = page.locator('#mission .mission-copy');
      await expect(mission.getByRole('heading')).toHaveText('Mission');
      await expect(mission.locator('p')).toBeVisible();
      const mobile = width === 375;
      for (const [target, travel, opacity] of [
        [mission, mobile ? 12 : 18, 0.94],
        [page.locator(HOME_CITATIONS).first(), mobile ? 10 : 14, 0.96],
        [page.locator('#open-science-title'), mobile ? 8 : 10, 1],
      ] as const) {
        await placeAtDepth(target, 0.98);
        const start = await motion(target);
        expect(translateY(start.transform)).toBeCloseTo(travel, 0);
        expect(start.opacity).toBeGreaterThanOrEqual(opacity);
        await placeAtDepth(target, 0.93);
        const middle = await motion(target);
        expect(translateY(middle.transform)).toBeGreaterThan(0);
        expect(translateY(middle.transform)).toBeLessThan(travel);
        expect(middle.opacity).toBeGreaterThanOrEqual(start.opacity);
        await placeAtDepth(target, 0.81);
        await expectResting(target);
      }
    });
  }

  for (const width of [390, 1280]) {
    test(`observer starts visible cards at the entry depth and reveals them once at ${width}px`, async ({
      page,
    }) => {
      await useObserverFallback(page);
      await page.setViewportSize({ width, height: 700 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const cards = page.locator(HOME_CARDS);
      const first = cards.first();
      // Retain animationstart observations even if a CI worker misses a short animation.
      await page.locator('[data-scroll-reveal]').evaluateAll((items) => {
        for (const el of items) {
          el.addEventListener('animationstart', (event) => {
            if (event.target !== el) return;
            const styles = getComputedStyle(el);
            el.setAttribute(
              'data-test-timing',
              [styles.animationDuration, styles.animationDelay].join('/'),
            );
            el.setAttribute(
              'data-test-starts',
              String(Number(el.getAttribute('data-test-starts')) + 1),
            );
          });
        }
      });
      const citation = page.locator(HOME_CITATIONS).last();
      await placeAtDepth(citation, 0.98);
      await expect(citation).toHaveAttribute('data-scroll-reveal-pending', '');
      await placeAtDepth(citation, 0.94);
      await expect(citation).toHaveAttribute('data-test-timing', '0.34s/0s');
      await expectResting(citation);

      const columns = width === 390 ? 1 : 3;
      for (let i = 0; i < AREAS.length; i += columns) {
        const leader = cards.nth(i);
        await placeAtDepth(leader, 0.95);
        await expect(leader).toBeVisible();
        await expect(leader).toHaveAttribute('data-scroll-reveal-pending', '');
        await placeAtDepth(leader, 0.9);
        for (let col = 0; col < Math.min(columns, AREAS.length - i); col++) {
          const card = cards.nth(i + col);
          await expect(card).toHaveAttribute('data-test-timing', `0.42s/${col * 0.06}s`);
          await expectResting(card);
        }
      }
      await placeAtDepth(first, 1.2);
      await placeAtDepth(first, 0.8);
      await expect(first).toHaveAttribute('data-test-starts', '1');
      await expectResting(first);

      await page.goto('/research/');
      const initiallyVisible = page.locator(INDEX_CARDS).first();
      await expect(initiallyVisible).toBeInViewport();
      await expectResting(initiallyVisible);
    });
  }

  test('fragment navigation and Back show targets at rest', async ({ page }) => {
    await page.goto('/#open-science');
    await expectResting(page.locator('#open-science-title'));
    await expectResting(page.locator('#open-science .home-section__body > p'));

    await page.goto(`${TOPIC}#topic-results`);
    await expectResting(page.locator('#topic-results'));

    await page.goto('/#mission');
    await expectResting(page.locator('#mission .mission-copy'));
    await page.goto(TOPIC);
    await page.goBack();
    await expect(page).toHaveURL(/#mission$/);
    await expectResting(page.locator('#mission .mission-copy'));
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
      await scrollIntoMiddle(target);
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

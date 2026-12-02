import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * F30 checkpoint 2, basic reveals (docs/builds/F30/plan.md). Home Mission fades and
 * rises, Home Open science rises, and research detail section headings rise. Every
 * other section stays unmarked. Targets must be at rest whenever they are fully in
 * view, on fragment navigation, after Back, under reduced motion, and without JS.
 */

const HOME_TARGETS = [
  { selector: '#mission-title', mode: '' },
  { selector: '#mission .mission', mode: '' },
  { selector: '#open-science-title', mode: 'rise' },
  { selector: '#open-science .home-section__body > p', mode: 'rise' },
];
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

test.describe('F30 basic reveals', () => {
  test('marks only the planned home and research targets', async ({ page }) => {
    await page.goto('/');
    const marked = page.locator('[data-scroll-reveal]');
    await expect(marked).toHaveCount(HOME_TARGETS.length);
    for (const { selector, mode } of HOME_TARGETS) {
      await expect(page.locator(selector)).toHaveAttribute('data-scroll-reveal', mode);
    }
    await expect(
      page.locator('[data-repos] [data-scroll-reveal], [data-repos][data-scroll-reveal]'),
    ).toHaveCount(0);
    for (const id of ['work', 'research', 'teaching', 'contact']) {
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

    for (const path of ['/research/', '/about/', '/cv/', '/garden/', '/rising-water/']) {
      await page.goto(path);
      await expect(page.locator('[data-scroll-reveal]'), path).toHaveCount(0);
    }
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
    for (const [path, selectors] of [
      ['/', HOME_TARGETS.map((t) => t.selector)],
      [TOPIC, TOPIC_HEADINGS],
    ] as const) {
      await page.goto(path);
      for (const selector of selectors) {
        const m = await motion(page.locator(selector));
        expect(m.animationName, selector).toBe('none');
        expect(translateY(m.transform), selector).toBe(0);
        expect(m.opacity, selector).toBe(1);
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

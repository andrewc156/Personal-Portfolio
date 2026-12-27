import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { devices, expect, test as base, type Locator, type Page } from '@playwright/test';

async function waitForRestoration(page: Page, frames = 6) {
  await page.evaluate(async (frames) => {
    let previous = scrollY;
    let stable = 0;
    while (stable < frames) {
      await new Promise(requestAnimationFrame);
      stable = previous === scrollY ? stable + 1 : 0;
      previous = scrollY;
    }
  }, frames);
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
        if (link && (link.origin !== location.origin || link.protocol !== location.protocol))
          event.preventDefault();
      },
      true,
    );
  });
});

async function expectLocalLinks(page: Page) {
  expect(
    await page.evaluate(() =>
      [...document.links].every(
        (link) => link.origin === location.origin && link.protocol === location.protocol,
      ),
    ),
  ).toBe(true);
}

async function openHomeForReturn(page: Page, home = '/') {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|(\s(?:href|xlink:href|action|formaction)\s*=\s*)(?!["']?(?:\/(?![\/\\])|#))(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
      (match, attribute) => (attribute ? attribute + '"#inert"' : match),
    );
    await route.fulfill({ response, body });
  });
  await page.addInitScript(() => {
    window.addEventListener('pageshow', (event) => {
      document.documentElement.dataset.persisted = String(event.persisted);
    });
  });
  await page.goto(home);
  await expect(page).toHaveURL(home);
  await expectLocalLinks(page);
  await page.evaluate(() => document.fonts.ready);
  await waitForRestoration(page);
}

async function returnHome(page: Page, home: string) {
  await page.waitForLoadState();
  await expectLocalLinks(page);
  await page.goBack();
  await expect(page).toHaveURL(home);
  await expect(page.locator('html')).toHaveAttribute('data-persisted', /true|false/);
  await expectLocalLinks(page);
  await page.evaluate(() => document.fonts.ready);
  await waitForRestoration(page);
}

async function clickLocalLink(
  page: Page,
  link: Locator,
  href: string,
  block?: ScrollLogicalPosition,
) {
  const destination = new URL(href, page.url());
  expect(destination.origin).toBe(new URL(page.url()).origin);
  await expect(link).toHaveAttribute('href', href);
  await expect(link).toHaveJSProperty('href', destination.href);
  if (block)
    await link.evaluate((el, block) => el.scrollIntoView({ block, behavior: 'instant' }), block);
  await waitForRestoration(page);
  const point = await link.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    return { x, y, top, scrollY, hit: document.elementFromPoint(x, y)?.closest('a') === el };
  });
  if (block === 'start') expect(Math.abs(point.top)).toBeLessThanOrEqual(1);
  expect(point.hit).toBe(true);
  await page.mouse.click(point.x, point.y);
  await expect(page).toHaveURL(destination.href);
  return point.scrollY;
}

async function enlargeText(page: Page, percent: number) {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route('**/*.css', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()) + `\nhtml{font-size:${percent}%}`,
    });
  });
}

async function clickResearchAndGoBack(page: Page) {
  await page.goto('/');
  await expect(page).toHaveURL('/');
  const research = page.getByRole('navigation').getByRole('link', { name: 'Research' });
  await expect(research).toHaveAttribute('href', '#research');
  await expect(research).toHaveJSProperty('href', new URL('#research', page.url()).href);
  await research.click();
  await expect(page).toHaveURL('/#research');
  await expect(page.locator('#research')).toBeInViewport();
  await waitForRestoration(page);
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await waitForRestoration(page);
}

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

async function clickNonInteractive(page: Page, region: Locator, position: 'center' | 'bottom') {
  const { x, y } = await nonInteractivePoint(region, position);
  await page.mouse.click(x, y);
}

async function tabTo(page: Page, key: string, target: Locator, limit: number) {
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

async function enterLocalLink(page: Page, link: Locator, href: string) {
  const destination = new URL(href, page.url()).href;
  await expect(link).toHaveAttribute('href', href);
  expect(new URL(destination).origin).toBe(new URL(page.url()).origin);
  await expect(link).toHaveJSProperty('href', destination);
  await expect(link).toBeFocused();
  await link.and(page.locator(':focus')).press('Enter');
  await expect(page).toHaveURL(destination);
}

async function focusPosition(page: Page) {
  return page.evaluate(() => {
    const active = document.activeElement!;
    const rect = active.getBoundingClientRect();
    return {
      tag: active.localName,
      focus: active.id || active.textContent?.trim().slice(0, 40),
      y: scrollY,
      top: rect.top,
      bottom: rect.bottom,
      height: innerHeight,
      persisted: document.documentElement.dataset.persisted,
      navigation: (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)
        .type,
    };
  });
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

    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      for (const direction of ['Back', 'Forward']) {
        for (const timing of ['immediate', 'settled']) {
          test(`${direction} keeps ${timing} Tab in view under ${reducedMotion}`, async ({
            page,
          }) => {
            await page.emulateMedia({ reducedMotion });
            await page.goto('/');
            await expect(page).toHaveURL('/');
            for (let i = 0; i < 3; i++) await page.keyboard.press(tab);
            const research = page.getByRole('navigation').getByRole('link', { name: 'Research' });
            await enterLocalLink(page, research, '#research');
            const overview = page.locator('#research').getByRole('link', { name: 'Overview' });
            await expect(overview).toBeInViewport();
            await waitForRestoration(page);
            await expect(page.locator('body')).toBeFocused();
            await page.goBack();
            if (direction === 'Forward' || timing === 'settled') {
              await expect(page).toHaveURL('/');
              await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
              await waitForRestoration(page);
            }
            if (direction === 'Forward') {
              await page.goForward();
              if (timing === 'settled') {
                await expect(overview).toBeInViewport();
                await waitForRestoration(page);
              }
            }
            await page.keyboard.press(tab);
            await expect(page).toHaveURL(direction === 'Forward' ? '/#research' : '/');
            await waitForRestoration(page);
            if (direction === 'Forward') {
              await expect(overview).toBeFocused();
              await expect(overview).toBeInViewport();
            } else {
              await expect(page.locator('.skip-link:focus, .site-header a:focus')).toBeInViewport();
              expect(await page.evaluate(() => scrollY)).toBe(0);
            }
          });
        }
      }

      test(`Back from Overview resumes in the restored viewport under ${reducedMotion}`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion });
        await openHomeForReturn(page);
        const overview = page
          .locator('#research')
          .getByRole('link', { name: 'Overview', exact: true });
        await tabTo(page, tab, overview, await page.locator('a, button').count());
        await waitForRestoration(page);
        await expect(overview).toBeInViewport();
        await enterLocalLink(page, overview, '/research/');
        await checkReturn(page, '/', overview);
      });
    }

    async function checkReturn(
      page: Page,
      home: string,
      followed: Locator,
      { expected, clickedAt }: { expected?: Locator; clickedAt?: number } = {},
    ) {
      await returnHome(page, home);
      if (expected || clickedAt !== undefined) await expect(followed).toBeInViewport();
      const before = await focusPosition(page);
      if (before.persisted === 'true') await expect(followed).toBeFocused();
      else expect(before.navigation).toBe('back_forward');
      if (expected || clickedAt !== undefined) {
        expect(before.y).toBeGreaterThan(0);
        expect(before.bottom).toBeGreaterThan(0);
        expect(before.top).toBeLessThan(before.height);
        if (expected) await expect(expected).toBeInViewport();
      }
      if (clickedAt !== undefined) expect(Math.abs(before.y - clickedAt)).toBeLessThanOrEqual(1);
      await checkTabInView(page, before, clickedAt !== undefined);
      if (expected && before.persisted === 'false') await expect(expected).toBeFocused();
      if (clickedAt !== undefined) await expect(followed).toBeInViewport();
    }

    async function checkTabInView(
      page: Page,
      before: Awaited<ReturnType<typeof focusPosition>>,
      requireFullControl: boolean,
    ) {
      const positions = await page.evaluateHandle(
        () =>
          new Map(
            [...document.querySelectorAll('a, summary')].map((el) => [
              el,
              el.getBoundingClientRect(),
            ]),
          ),
      );
      await page.keyboard.press(tab);
      await waitForRestoration(page, 15);
      const after = await focusPosition(page);
      const landed = await positions.evaluate((rects) =>
        rects.get(document.activeElement!)?.toJSON(),
      );
      await positions.dispose();
      await test.info().attach('Restored viewport', {
        body: JSON.stringify({ before, after, landed }),
        contentType: 'application/json',
      });
      if (before.y === 0) {
        await expect(page.locator('.skip-link:focus, .site-header a:focus')).toBeInViewport();
        expect(after.y).toBe(0);
        return;
      }
      await expect(page.locator('main a:focus, main summary:focus')).toBeInViewport();
      expect(after.y).toBeGreaterThan(0);
      expect(landed).toBeDefined();
      expect(Math.round(landed.top)).toBeLessThan(before.height);
      expect(Math.round(landed.bottom)).toBeGreaterThan(0);
      if (requireFullControl) {
        expect(Math.round(landed.top)).toBeGreaterThanOrEqual(0);
        expect(Math.round(landed.bottom)).toBeLessThanOrEqual(before.height);
        expect(Math.round(after.top)).toBeGreaterThanOrEqual(0);
        expect(Math.round(after.bottom)).toBeLessThanOrEqual(after.height);
      }
    }

    test('Back after clicking the Rising water card keeps Tab on the visible card', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 568, height: 320 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openHomeForReturn(page);
      const card = page.locator('#work a[href="/rising-water/"]');
      await expect(card).toHaveAccessibleName(/^Rising water/);
      const clickedAt = await clickLocalLink(page, card, '/rising-water/', 'start');
      await checkReturn(page, '/', card, { expected: card, clickedAt });
    });

    for (const home of ['/', '/#open-science']) {
      test('Back from About keeps Tab in the restored view at ' + home, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openHomeForReturn(page, home);
        const about = page
          .getByRole('contentinfo')
          .getByRole('link', { name: 'About', exact: true });
        const clickedAt = await clickLocalLink(
          page,
          about,
          '/about/',
          home === '/' ? 'end' : 'nearest',
        );
        await checkReturn(page, home, about, { clickedAt });
        if (home === '/#open-science') {
          const summary = page.locator('section#open-science > details > summary');
          await expect(summary).toHaveText('Open science');
          await expect(summary).toBeFocused();
        }
      });
    }

    async function coldBackFromAbout(page: Page) {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await openHomeForReturn(page);
      const about = page.getByRole('contentinfo').getByRole('link', { name: 'About', exact: true });
      const clickedAt = await clickLocalLink(page, about, '/about/', 'end');
      await returnHome(page, '/');
      await expect(about).toBeInViewport();
      const restored = await focusPosition(page);
      expect(restored.persisted).toBe('false');
      expect(restored.navigation).toBe('back_forward');
      expect(restored.y).toBeGreaterThan(0);
      expect(Math.abs(restored.y - clickedAt)).toBeLessThanOrEqual(1);
      return restored;
    }

    async function settledKeyboardFocus(
      page: Page,
      restored: Awaited<ReturnType<typeof focusPosition>>,
      allowCancellation = false,
    ) {
      if (!allowCancellation) await page.waitForFunction((y) => scrollY < y, restored.y);
      await waitForRestoration(page, 15);
      const after = await focusPosition(page);
      await test.info().attach('Keyboard scroll', {
        body: JSON.stringify({ restored, after }),
        contentType: 'application/json',
      });
      expect(Math.round(after.top)).toBeGreaterThanOrEqual(0);
      expect(Math.round(after.bottom)).toBeLessThanOrEqual(after.height);
      return after;
    }

    for (const viewport of [
      { width: 375, height: 667 },
      { width: 1280, height: 800 },
    ]) {
      for (const key of ['Home', 'PageUp']) {
        test(`cold Back from About, ${key} then immediate Tab at ${viewport.width}px`, async ({
          page,
        }) => {
          await page.setViewportSize(viewport);
          const restored = await coldBackFromAbout(page);
          await page.keyboard.press(key);
          await page.keyboard.press(tab);
          const after = await settledKeyboardFocus(page, restored);
          if (key === 'PageUp' && viewport.width === 375) {
            expect(after.y).toBeGreaterThan(0);
            expect(restored.y - after.y).toBeGreaterThan(after.height / 2);
            await expect(page.locator('#mission a:focus, #work a:focus')).toBeInViewport();
            expect(after.top).toBeLessThan(after.height);
          } else {
            expect(after.y).toBe(0);
            await expect(page.locator('.skip-link')).toBeFocused();
          }
        });
      }
    }

    const topKey = process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Home';
    for (const [key, width, height] of [
      ['PageUp', 1280, 680],
      [topKey, 375, 667],
      ['Shift+Space', 1280, 800],
    ] as const) {
      for (const presses of [1, 2]) {
        test(`cold Back from About, ${key} then ${presses} Tab at ${width}×${height}`, async ({
          page,
        }) => {
          await page.setViewportSize({ width, height });
          const restored = await coldBackFromAbout(page);
          await page.keyboard.press(key);
          for (let i = 0; i < presses; i++) await page.keyboard.press(tab);
          const after = await settledKeyboardFocus(page, restored);
          expect(after.y).toBe(0);
          await expect(
            page.locator(presses === 1 ? '.skip-link' : '.site-header .wordmark'),
          ).toBeFocused();
        });
      }
    }

    async function traceTabOrder(page: Page) {
      return page.evaluateHandle(() => {
        const controls = [
          ...document.querySelectorAll<HTMLElement>('a[href], button, summary'),
        ].filter(
          (el) =>
            el.tabIndex >= 0 &&
            !el.matches(':disabled, details:not([open]) a') &&
            !el.closest('[inert], [hidden]') &&
            el.getClientRects().length &&
            getComputedStyle(el).visibility === 'visible',
        );
        const presses: number[][] = [];
        const transfers: { y: number; previousTop: number; top: number; bottom: number }[] = [];
        let previous: HTMLElement | undefined;
        window.addEventListener(
          'keydown',
          (event) => {
            if (event.key === 'Tab') presses.push([]);
          },
          true,
        );
        window.addEventListener(
          'focusin',
          (event) => {
            if (!(event.target instanceof HTMLElement) || event.target.tabIndex < 0) return;
            const press = presses.at(-1);
            if (press?.length && previous) {
              const { top, bottom } = event.target.getBoundingClientRect();
              transfers.push({
                y: scrollY,
                previousTop: previous.getBoundingClientRect().top,
                top,
                bottom,
              });
            }
            previous = event.target;
            press?.push(controls.indexOf(event.target));
          },
          true,
        );
        return { presses, transfers, count: controls.length };
      });
    }

    const reverseTab = tab === 'Tab' ? 'Shift+Tab' : 'Alt+Shift+Tab';
    for (const [width, height, percent] of [
      [320, 568, 200],
      [320, 256, 100],
      [375, 667, 100],
    ] as const) {
      for (const reverse of [false, true]) {
        const key = reverse ? reverseTab : tab;
        test(`rapid ${key} after Back advances in order at ${width}×${height}, ${percent}% text`, async ({
          page,
        }) => {
          await page.emulateMedia({ reducedMotion: 'no-preference' });
          if (percent === 200) await enlargeText(page, percent);
          else await page.setViewportSize({ width, height });
          await openHomeForReturn(page);
          const overview = page
            .locator('#research')
            .getByRole('link', { name: 'Overview', exact: true });
          await clickLocalLink(page, overview, '/research/', 'center');
          await returnHome(page, '/');
          await expect(page.locator('html')).toHaveCSS('font-size', `${(16 * percent) / 100}px`);
          const restored = await focusPosition(page);
          expect(restored.persisted).toBe('false');
          expect(restored.navigation).toBe('back_forward');
          expect(restored.y).toBeGreaterThan(0);
          const trace = await traceTabOrder(page);
          for (let i = 0; i < 10; i++) {
            if (i) await page.waitForTimeout(30);
            await page.keyboard.press(key);
          }
          await waitForRestoration(page, 15);
          const { presses, count } = await trace.jsonValue();
          await trace.dispose();
          await test.info().attach('Rapid focus order', {
            body: JSON.stringify({ restored, presses, count }),
            contentType: 'application/json',
          });
          expect(presses).toHaveLength(10);
          const first = presses[0][0];
          expect(first).toBeGreaterThanOrEqual(0);
          let next = first;
          let crossedBoundary = false;
          for (const stops of presses) {
            if (!stops.length && !crossedBoundary && (next < 0 || next === count)) {
              crossedBoundary = true;
              continue;
            }
            const expected = (next + count) % count;
            expect(stops).toEqual([expected]);
            next = expected + (reverse ? -1 : 1);
          }
        });
      }
    }

    for (const [width, height] of [
      [375, 667],
      [1280, 680],
      [1280, 800],
    ] as const) {
      test(`cold Back from About, PageUp then three rapid Tabs at ${width}×${height}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        const restored = await coldBackFromAbout(page);
        await page.keyboard.press('PageUp');
        for (let i = 0; i < 3; i++) await page.keyboard.press(tab);
        const after = await settledKeyboardFocus(page, restored);
        if (width === 375) {
          expect(after.y).toBeGreaterThan(0);
          expect(restored.y - after.y).toBeGreaterThan(after.height / 2);
          const contacts = page.locator('#mission').getByRole('list', { name: 'Contact links' });
          await expect(contacts.getByRole('link').nth(1)).toBeFocused();
          await page.keyboard.press(reverseTab);
          await expect(contacts.getByRole('link').first()).toBeFocused();
        } else {
          expect(after.y).toBe(0);
          await expect(
            page.getByRole('navigation').getByRole('link', { name: 'Research', exact: true }),
          ).toBeFocused();
          await page.keyboard.press(reverseTab);
          await expect(page.locator('.site-header .wordmark')).toBeFocused();
        }
        await waitForRestoration(page);
        expect(await page.evaluate(() => scrollY)).toBe(after.y);
      });

      for (const key of ['PageUp', topKey]) {
        for (const delay of [0, 1100]) {
          const timing = delay ? 'after 1.1 seconds, ' : '';
          test(`cold Back from About, ${timing}${key} then immediate Shift+Tab at ${width}×${height}`, async ({
            page,
          }) => {
            await page.setViewportSize({ width, height });
            const restored = await coldBackFromAbout(page);
            if (delay) await page.waitForTimeout(delay);
            const footer = page.getByRole('contentinfo');
            const source = footer.getByRole('link', { name: 'Source', exact: true });
            const trace = await source.evaluateHandle((link) => {
              const { top, bottom } = link.getBoundingClientRect();
              const positions = [scrollY];
              const focused: boolean[] = [];
              window.addEventListener('scroll', () => positions.push(scrollY));
              window.addEventListener('focusin', (event) => focused.push(event.target === link));
              return { top, bottom, positions, focused };
            });
            await page.keyboard.press(key);
            await page.keyboard.press(reverseTab);
            const after = await settledKeyboardFocus(page, restored, true);
            const { top, bottom, positions, focused } = await trace.jsonValue();
            await trace.dispose();
            expect(positions[0]).toBe(restored.y);
            if (Math.abs(after.y - restored.y) <= 1) {
              expect(focused).toEqual([true]);
              await expect(source).toBeFocused();
              await expect(source).toBeInViewport();
              for (const y of positions) {
                expect(Math.round(top + restored.y - y)).toBeLessThan(height);
                expect(Math.round(bottom + restored.y - y)).toBeGreaterThan(0);
              }
              await page.keyboard.press(reverseTab);
              await waitForRestoration(page, 15);
              const about = footer.getByRole('link', { name: 'About', exact: true });
              await expect(about).toBeFocused();
              await expect(about).toBeInViewport();
              const previous = await focusPosition(page);
              expect(Math.round(previous.top)).toBeGreaterThanOrEqual(0);
              expect(Math.round(previous.bottom)).toBeLessThanOrEqual(previous.height);
              expect(Math.abs(previous.y - restored.y)).toBeLessThanOrEqual(1);
              return;
            }
            if (key === 'PageUp' && width === 375) {
              expect(after.y).toBeGreaterThan(0);
              expect(restored.y - after.y).toBeGreaterThan(after.height / 2);
            } else expect(after.y).toBe(0);
            const projects = page.locator('#work a');
            const last = await projects.evaluateAll((links) =>
              links.findLastIndex((link) => {
                const { top, bottom } = link.getBoundingClientRect();
                return Math.round(top) >= 0 && Math.round(bottom) <= innerHeight;
              }),
            );
            expect(last).toBeGreaterThanOrEqual(0);
            await expect(projects.nth(last)).toBeFocused();
            await page.keyboard.press(reverseTab);
            const previous = last ? projects.nth(last - 1) : page.locator('#mission li a').last();
            await expect(previous).toBeFocused();
            await expect(previous).toBeInViewport();
            await waitForRestoration(page);
            const before = await focusPosition(page);
            expect(Math.round(before.top)).toBeGreaterThanOrEqual(0);
            expect(Math.round(before.bottom)).toBeLessThanOrEqual(height);
            expect(before.y).toBe(after.y);
          });
        }
      }
    }

    for (const [width, height] of [
      [375, 667],
      [1280, 680],
    ] as const) {
      for (const gap of [30, 50, 150]) {
        test(`cold Back from About, PageUp then eight Tabs ${gap} ms apart at ${width}×${height}`, async ({
          page,
        }) => {
          await page.setViewportSize({ width, height });
          const restored = await coldBackFromAbout(page);
          await page.waitForTimeout(1100);
          const trace = await traceTabOrder(page);
          await page.keyboard.press('PageUp');
          for (let i = 0; i < 8; i++) {
            if (i) await page.waitForTimeout(gap);
            await page.keyboard.press(tab);
          }
          await waitForRestoration(page, 15);
          const after = await focusPosition(page);
          await expect(page.locator('a:focus, button:focus, summary:focus')).toBeInViewport();
          const { presses, transfers, count } = await trace.jsonValue();
          await test.info().attach('Tabs during PageUp', {
            body: JSON.stringify({ restored, after, presses, transfers }),
            contentType: 'application/json',
          });
          expect(presses).toHaveLength(8);
          expect(transfers.length).toBeLessThanOrEqual(1);
          for (const move of transfers) {
            expect(move.y).toBeLessThan(restored.y);
            expect(move.y === 0 || Math.round(move.previousTop) >= height).toBe(true);
            expect(Math.round(move.top)).toBeGreaterThanOrEqual(0);
            expect(Math.round(move.bottom)).toBeLessThanOrEqual(height);
          }
          let last = -1;
          for (const stops of presses) {
            expect(stops.length).toBeGreaterThan(0);
            expect(stops[0]).toBeGreaterThanOrEqual(0);
            if (last >= 0) expect(stops[0]).toBe(last + 1);
            last = stops.at(-1)!;
            expect(last).toBeGreaterThanOrEqual(0);
          }
          expect(last + 1).toBeLessThan(count);
          await page.keyboard.press(tab);
          await waitForRestoration(page, 15);
          const next = await trace.jsonValue();
          await trace.dispose();
          expect(next.presses).toEqual([...presses, [last + 1]]);
          await expect(page.locator('a:focus, button:focus, summary:focus')).toBeInViewport();
        });
      }
    }

    test('cold Back from About, reversing the second Tab during PageUp returns to the first link', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 680 });
      const restored = await coldBackFromAbout(page);
      await page.keyboard.press('PageUp');
      await page.keyboard.press(tab);
      await page.keyboard.press(tab);
      await page.keyboard.press(reverseTab);
      const after = await settledKeyboardFocus(page, restored);
      expect(after.y).toBe(0);
      await expect(page.locator('.skip-link')).toBeFocused();
      await page.keyboard.press(tab);
      await expect(page.locator('.site-header .wordmark')).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });

    test('cold Back from About, Tab during desktop PageUp starts at the top', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      const restored = await coldBackFromAbout(page);
      await page.keyboard.press('PageUp');
      await page.waitForFunction((y) => scrollY < y / 2, restored.y);
      await page.keyboard.press(tab);
      const after = await settledKeyboardFocus(page, restored);
      expect(after.y).toBe(0);
      await expect(page.locator('.skip-link')).toBeFocused();
    });

    test('cold Back from About, two PageUps then Tab follow the actual destination', async ({
      page,
    }) => {
      const restored = await coldBackFromAbout(page);
      await page.keyboard.press('PageUp');
      await page.keyboard.press('PageUp');
      await page.keyboard.press(tab);
      const after = await settledKeyboardFocus(page, restored);
      expect(restored.y - after.y).toBeGreaterThan(after.height / 2);
      if (after.y === 0) await expect(page.locator('.skip-link')).toBeFocused();
      else await expect(page.locator('#mission a:focus, #work a:focus')).toBeInViewport();
    });

    test('cold Back from About, Shift+Tab reaches the last footer link in full', async ({
      page,
    }) => {
      const restored = await coldBackFromAbout(page);
      await page.keyboard.press(reverseTab);
      await waitForRestoration(page, 15);
      const after = await focusPosition(page);
      expect(Math.abs(after.y - restored.y)).toBeLessThanOrEqual(1);
      const source = page
        .getByRole('contentinfo')
        .getByRole('link', { name: 'Source', exact: true });
      await expect(source).toBeFocused();
      expect(Math.round(after.top)).toBeGreaterThanOrEqual(0);
      expect(Math.round(after.bottom)).toBeLessThanOrEqual(after.height);
    });

    for (const [label, sequence] of [
      ['Tab', [tab]],
      ['three Tabs', [tab, tab, tab]],
      ['Shift+Tab', [reverseTab]],
    ] as const) {
      test(`cold Back from About, PageUp and ${label} preserve a later choice of CV`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 1280, height: 680 });
        const restored = await coldBackFromAbout(page);
        const cv = page.getByRole('navigation').getByRole('link', { name: 'CV', exact: true });
        await expect(cv).toHaveAttribute('href', '/cv/');
        await page.keyboard.press('PageUp');
        for (const key of sequence) await page.keyboard.press(key);
        await cv.evaluate((link) => link.focus({ preventScroll: true }));
        const after = await settledKeyboardFocus(page, restored);
        expect(after.y).toBe(0);
        await expect(cv).toBeFocused();
      });
    }

    for (const timing of ['during', 'after']) {
      test(`cold Back from About, wheel down ${timing} Home then Tab`, async ({ page }) => {
        const restored = await coldBackFromAbout(page);
        await page.keyboard.press('Home');
        if (timing === 'after') {
          await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
          await waitForRestoration(page);
        } else {
          await page.waitForFunction((y) => scrollY < y, restored.y);
        }
        await page.mouse.wheel(0, restored.height);
        if (timing === 'after')
          await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
        await waitForRestoration(page);
        const before = await focusPosition(page);
        await page.keyboard.press(tab);
        await waitForRestoration(page);
        const after = await focusPosition(page);
        expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
        await expect(page.locator('a:focus, button:focus, summary:focus')).toBeInViewport();
        expect(Math.round(after.top)).toBeGreaterThanOrEqual(0);
        expect(Math.round(after.bottom)).toBeLessThanOrEqual(after.height);
        if (before.y === 0) await expect(page.locator('.skip-link')).toBeFocused();
      });
    }

    for (const [scroll, target] of [
      ['Home', 0],
      ['wheel to top', 0],
      ['partial wheel', 60],
    ] as const) {
      test(`Tab starts in view after Back from About and ${scroll}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openHomeForReturn(page);
        const about = page
          .getByRole('contentinfo')
          .getByRole('link', { name: 'About', exact: true });
        const clickedAt = await clickLocalLink(page, about, '/about/', 'end');
        await returnHome(page, '/');
        await expect(about).toBeInViewport();
        const restored = await focusPosition(page);
        expect(restored.y).toBeGreaterThan(target);
        expect(Math.abs(restored.y - clickedAt)).toBeLessThanOrEqual(1);
        if (scroll === 'Home') {
          await page.keyboard.press('Home');
        } else {
          const delta = target ? target - Math.round(restored.y) : -Math.ceil(restored.y);
          await page.mouse.wheel(0, delta);
        }
        await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(target);
        await waitForRestoration(page);
        const before = await focusPosition(page);
        expect(Math.round(before.y)).toBe(target);
        expect(before.bottom).toBeGreaterThan(0);
        expect(before.top).toBeLessThan(before.height);
        await checkTabInView(page, before, true);
        expect(Math.round(await page.evaluate(() => scrollY))).toBe(target);
        if (target === 0) {
          expect(before.y).toBe(0);
          await expect(page.locator('.skip-link')).toBeFocused();
        }
      });
    }

    for (const direction of ['Back', 'Forward']) {
      const back = direction === 'Back';
      async function traverseFromLink(page: Page) {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.goto('/');
        await expect(page).toHaveURL('/');
        const nav = page.getByRole('navigation');
        const research = nav.getByRole('link', { name: 'Research', exact: true });
        const overview = page.locator('#research').getByRole('link', { name: 'Overview' });
        const wordmark = page.locator('.site-header .wordmark');
        await tabTo(page, tab, research, 3);
        await enterLocalLink(page, research, '#research');
        await expect(overview).toBeInViewport();
        await waitForRestoration(page);

        if (back) {
          await page.keyboard.press(tab);
          await expect(overview).toBeFocused();
          await page.goBack();
        } else {
          await page.goBack();
          await expect(page).toHaveURL('/');
          await expect(wordmark).toBeInViewport();
          await waitForRestoration(page);
          await tabTo(page, tab, wordmark, 2);
          await page.goForward();
        }
        return { nav, research, overview, wordmark };
      }

      test(`${direction} keeps immediate Tab in view starting on a link`, async ({ page }) => {
        const { nav, research, overview, wordmark } = await traverseFromLink(page);
        await page.keyboard.press(tab);
        await expect(page).toHaveURL(back ? '/' : '/#research');
        await waitForRestoration(page);

        const skip = page.getByRole('link', { name: 'Skip to content' });
        const topics = page.locator('#research li a');
        let next: Locator;
        if (await page.locator('.skip-link:focus, .site-header a:focus').count()) {
          const current = back ? skip : research;
          await expect(current).toBeFocused();
          await expect(current).toBeInViewport();
          next = back ? wordmark : nav.getByRole('link', { name: 'Work' });
        } else {
          const current = back ? topics.first() : overview;
          await expect(current).toBeFocused();
          await expect(current).toBeInViewport();
          next = topics.nth(back ? 1 : 0);
        }
        await page.keyboard.press(tab);
        await waitForRestoration(page);
        await expect(next).toBeFocused();
        await expect(next).toBeInViewport();
      });

      for (const input of ['Shift+Tab', 'wheel']) {
        test(`${direction} keeps focus in view after immediate ${input} starting on a link`, async ({
          page,
        }) => {
          const { overview, wordmark } = await traverseFromLink(page);
          if (input === 'wheel') await page.mouse.wheel(0, 500);
          else await page.keyboard.press(`Shift+${tab}`);
          await expect(page).toHaveURL(back ? '/' : '/#research');
          await waitForRestoration(page);

          const { atTop, onBody } = await page.evaluate(() => ({
            atTop: scrollY <= 1,
            onBody: document.activeElement === document.body,
          }));
          const skip = page.getByRole('link', { name: 'Skip to content' });
          let next: Locator;
          if (input === 'Shift+Tab') {
            if (back && atTop) {
              expect(onBody).toBe(true);
              next = skip;
            } else {
              const previous = atTop ? skip : page.locator('#work li a').last();
              await expect(previous).toBeFocused();
              await expect(previous).toBeInViewport();
              next = atTop ? wordmark : overview;
            }
          } else {
            if (!onBody) await expect(page.locator(':focus')).toBeInViewport();
            if (atTop) next = skip;
            else if (!back) next = overview;
            else if (await overview.evaluate((el) => el === document.activeElement)) {
              next = page.locator('#research li a').first();
            } else {
              next = page.locator('#mission a').first();
            }
          }

          await page.keyboard.press(tab);
          await waitForRestoration(page);
          await expect(next).toBeFocused();
          await expect(next).toBeInViewport();
        });
      }
    }

    test('Back from Overview to #research resumes at Overview', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openHomeForReturn(page);
      const research = page
        .getByRole('navigation')
        .getByRole('link', { name: 'Research', exact: true });
      await tabTo(page, tab, research, 3);
      await enterLocalLink(page, research, '#research');
      const overview = page
        .locator('#research')
        .getByRole('link', { name: 'Overview', exact: true });
      await expect(overview).toBeInViewport();
      await waitForRestoration(page);
      await page.keyboard.press(tab);
      await enterLocalLink(page, overview, '/research/');
      await checkReturn(page, '/#research', overview, { expected: overview });
    });

    test('Back from CV at 200% text resumes in the introduction links', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await enlargeText(page, 200);
      await openHomeForReturn(page);
      await expect(page.locator('html')).toHaveCSS('font-size', '32px');
      const intro = page.locator('#mission');
      const cv = intro.getByRole('link', { name: 'CV', exact: true });
      await tabTo(page, tab, cv, await page.locator('a, button').count());
      await waitForRestoration(page);
      await expect(cv).toBeInViewport();
      await enterLocalLink(page, cv, '/cv/');
      const contacts = intro.getByRole('list', { name: 'Contact links' });
      await checkReturn(page, '/', cv, { expected: contacts.getByRole('link').first() });
      await expect(page.locator('html')).toHaveCSS('font-size', '32px');
    });

    test('Back after clicking CV at the top edge keeps Tab in view at 200% text', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await enlargeText(page, 200);
      await openHomeForReturn(page);
      await expect(page.locator('html')).toHaveCSS('font-size', '32px');
      const cv = page.locator('#mission').getByRole('link', { name: 'CV', exact: true });
      const clickedAt = await clickLocalLink(page, cv, '/cv/', 'start');
      await checkReturn(page, '/', cv, { clickedAt });
      await expect(page.locator('html')).toHaveCSS('font-size', '32px');
    });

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

    for (const visit of ['a plain visit', 'a fragment reload', 'Back']) {
      test(`clicking the copyright then pressing Tab reaches About after ${visit}`, async ({
        page,
      }) => {
        if (visit === 'Back') {
          await clickResearchAndGoBack(page);
        } else if (visit === 'a fragment reload') {
          await page.goto('/#research');
          await page.reload();
          await waitForRestoration(page);
        } else {
          await page.goto('/');
        }
        const footer = page.getByRole('contentinfo');
        const about = footer.getByRole('link', { name: 'About' });
        await page.mouse.wheel(0, await page.evaluate(() => document.documentElement.scrollHeight));
        await expect(about).toBeInViewport();
        await waitForRestoration(page);
        await clickNonInteractive(page, footer.getByText(/^©/), 'center');
        await page.keyboard.press(tab);
        await expect(about).toBeFocused();
        await expect(about).toBeInViewport();
      });
    }

    if (browserName === 'firefox') {
      for (const { home, percent, edge, name, href } of [
        {
          home: '/',
          percent: 150,
          edge: '.site-header a, .site-header button',
          name: 'RiverNets',
          href: '/research/water-quality/',
        },
        {
          home: '/#research',
          percent: 200,
          edge: '#research a[href="/research/"]',
          name: 'Spectral analysis on fractals',
          href: '/research/spectral-fractals/',
        },
      ]) {
        test(`Back to ${home} skips a clipped link at ${percent}% text`, async ({ page }) => {
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await enlargeText(page, percent);
          await openHomeForReturn(page, home);
          const controls = page.locator(edge);
          const bottom = () =>
            controls.evaluateAll((els) =>
              Math.max(...els.map((el) => el.getBoundingClientRect().bottom)),
            );
          await page.evaluate(
            (y) => scrollBy({ top: y, behavior: 'instant' }),
            (await bottom()) - 8,
          );
          await waitForRestoration(page);
          expect(Math.round(await bottom())).toBe(8);
          const link = page.getByRole('link', { name, exact: true });
          await expect(link).toBeInViewport({ ratio: 1 });
          const clickedAt = await clickLocalLink(page, link, href);
          await checkReturn(page, home, link, { clickedAt });
          expect(Math.round(await bottom())).toBe(8);
          await expect(page.locator('html')).toHaveCSS('font-size', `${(16 * percent) / 100}px`);
        });
      }

      test('after Forward, clicking below the Research links then pressing Tab reaches Open science', async ({
        page,
      }) => {
        await clickResearchAndGoBack(page);
        await page.goForward();
        await expect(page).toHaveURL('/#research');
        const research = page.locator('#research');
        await expect(research).toBeInViewport();
        await waitForRestoration(page);
        const summary = page.locator('#open-science summary');
        await expect(summary).toBeInViewport();
        await clickNonInteractive(page, research, 'bottom');
        await page.keyboard.press(tab);
        await expect(summary).toBeFocused();
        await expect(summary).toBeInViewport();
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

base('Work history keeps focus on the visible filter', async ({ page }) => {
  await page.goto('/garden/');
  await expect(page).toHaveURL('/garden/');
  const projects = page.locator('a[data-filter="type"][data-value="project"]');
  await projects.focus();
  await enterLocalLink(page, projects, '/garden/?type=project');
  await expect(projects).toHaveAttribute('aria-current', 'true');
  await page.goBack();
  await expect(page).toHaveURL('/garden/');
  await waitForRestoration(page);
  await expect(projects).toBeFocused();
});

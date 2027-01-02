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
  return { ...point, block };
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
    const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    return {
      tag: active.localName,
      focus: active.id || active.textContent?.trim().slice(0, 40),
      y: scrollY,
      top: rect.top,
      bottom: rect.bottom,
      height: innerHeight,
      persisted: document.documentElement.dataset.persisted,
      navigation: entry?.type,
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
      {
        expected,
        clickedAt,
      }: { expected?: Locator; clickedAt?: Awaited<ReturnType<typeof clickLocalLink>> } = {},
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
      if (clickedAt?.block === 'start') {
        const restored = await followed.evaluate((link, { x, y }) => {
          const { top, bottom } = link.getBoundingClientRect();
          return { top, bottom, hit: document.elementFromPoint(x, y)?.closest('a') === link };
        }, clickedAt);
        await test.info().attach('Top edge return', {
          body: JSON.stringify({ clickedAt, before, restored }),
          contentType: 'application/json',
        });
        expect(restored.hit).toBe(true);
        expect(Math.round(restored.top)).toBeGreaterThanOrEqual(0);
        expect(Math.round(restored.bottom)).toBeLessThanOrEqual(before.height);
      } else if (clickedAt) {
        expect(Math.abs(before.y - clickedAt.scrollY)).toBeLessThanOrEqual(1);
      }
      const after = await checkTabInView(page, before, clickedAt !== undefined);
      if (clickedAt?.block === 'start') expect(after.y).toBe(before.y);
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
        return after;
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
      return after;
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

    async function coldBackFromAbout(page: Page, stabilizeReturnLayout = false) {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await openHomeForReturn(page);
      const about = page.getByRole('contentinfo').getByRole('link', { name: 'About', exact: true });
      const layout = () => ({
        scrollHeight: document.documentElement.scrollHeight,
        minHeight: getComputedStyle(document.documentElement).minHeight,
        overflowAnchor: getComputedStyle(document.documentElement).overflowAnchor,
        innerWidth,
        innerHeight,
      });
      const before = stabilizeReturnLayout ? await page.evaluate(layout) : undefined;
      const clickedAt = await clickLocalLink(page, about, '/about/', 'end');
      if (before) {
        await page.addInitScript((height) => {
          if (location.pathname !== '/') return;
          const stabilize = () => {
            if (!document.documentElement) return;
            document.documentElement.style.minHeight = `${height}px`;
            document.documentElement.style.overflowAnchor = 'none';
            observer.disconnect();
          };
          const observer = new MutationObserver(stabilize);
          observer.observe(document, { childList: true });
          stabilize();
        }, before.scrollHeight);
      }
      await returnHome(page, '/');
      if (before) {
        const root = page.locator('html');
        await expect(root).toHaveCSS('min-height', `${before.scrollHeight}px`);
        await expect(root).toHaveCSS('overflow-anchor', 'none');
        await root.evaluate((el) => {
          el.style.removeProperty('min-height');
          el.style.removeProperty('overflow-anchor');
        });
        expect(await page.evaluate(layout)).toEqual(before);
      }
      await expect(about).toBeInViewport();
      const restored = await focusPosition(page);
      expect(restored.persisted).toBe('false');
      expect(restored.navigation).toBe('back_forward');
      expect(restored.y).toBeGreaterThan(0);
      expect(Math.abs(restored.y - clickedAt.scrollY)).toBeLessThanOrEqual(1);
      return restored;
    }

    async function settledKeyboardFocus(
      page: Page,
      restored: Awaited<ReturnType<typeof focusPosition>>,
    ) {
      await waitForRestoration(page, 15);
      const after = await focusPosition(page);
      await test.info().attach('Keyboard scroll', {
        body: JSON.stringify({ restored, after }),
        contentType: 'application/json',
      });
      expectFullyVisible(after);
      return after;
    }

    function expectFullyVisible(position: Awaited<ReturnType<typeof focusPosition>>) {
      expect(Math.round(position.top)).toBeGreaterThanOrEqual(0);
      expect(Math.round(position.bottom)).toBeLessThanOrEqual(position.height);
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
          if (key === 'PageUp')
            return checkPageUp(page, restored, presses === 1 ? [tab] : [tab, tab]);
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

    async function traceTabOrder(page: Page, recordKeys = false) {
      return page.evaluateHandle((recordKeys) => {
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
        const bounds = controls.map((control) => {
          const { top, bottom } = control.getBoundingClientRect();
          return { top: top + scrollY, bottom: bottom + scrollY };
        });
        const positions = [scrollY];
        window.addEventListener('scroll', () => positions.push(scrollY));
        const activeIndex = () =>
          controls.findIndex((control) => control === document.activeElement);
        const keys: KeyboardEvent[] = [];
        const releasedOn: (number | 'body')[] = [];
        if (recordKeys) {
          for (const type of ['keydown', 'keyup'] as const)
            window.addEventListener(
              type,
              (event) => {
                keys.push(event);
                if (event.type === 'keyup' && event.key === 'Tab')
                  releasedOn.push(
                    document.activeElement === document.body ? 'body' : activeIndex(),
                  );
              },
              true,
            );
        }
        const starts: number[] = [];
        const positionCounts: number[] = [];
        const focusedAtStart: number[] = [];
        const wheels: { active: number; tabs: number; y: number }[] = [];
        window.addEventListener(
          'wheel',
          () => wheels.push({ active: activeIndex(), tabs: starts.length, y: scrollY }),
          { passive: true },
        );
        const presses: number[][] = [];
        const transfers: { y: number; previousTop: number; top: number; bottom: number }[] = [];
        let previous: HTMLElement | undefined;
        window.addEventListener(
          'keydown',
          (event) => {
            if (event.key !== 'Tab') return;
            starts.push(scrollY);
            positionCounts.push(positions.length);
            focusedAtStart.push(
              controls.findIndex((control) => control === document.activeElement),
            );
            presses.push([]);
          },
          true,
        );
        window.addEventListener(
          'focusin',
          (event) => {
            if (!(event.target instanceof HTMLElement) || event.target.tabIndex < 0) return;
            positions.push(scrollY);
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
        return {
          presses,
          transfers,
          count: controls.length,
          researchStart: controls.findIndex((el) => el.matches('#research a[href]')),
          summary: controls.findIndex((el) =>
            el.matches('section#open-science > details > summary'),
          ),
          bounds,
          positions,
          positionCounts,
          wheels,
          starts,
          focusedAtStart,
          releasedOn,
          get stream() {
            return keys.map((event) =>
              [
                event.type,
                event.key,
                event.shiftKey && '+Shift',
                event.altKey && '+Alt',
                event.ctrlKey && '+Control',
                event.metaKey && '+Meta',
                event.repeat && 'repeat',
                !event.isTrusted && 'untrusted',
                event.defaultPrevented && 'prevented',
              ]
                .filter(Boolean)
                .join(' '),
            );
          },
          get active() {
            return activeIndex();
          },
        };
      }, recordKeys);
    }

    const reverseTab = tab === 'Tab' ? 'Shift+Tab' : 'Alt+Shift+Tab';

    async function expectFocusRing(page: Page, edge?: 'top' | 'bottom') {
      await waitForRestoration(page, 15);
      const ring = await page.evaluate(() => {
        const active = document.activeElement!;
        const style = getComputedStyle(active);
        const width = parseFloat(style.outlineWidth);
        const extent = width + parseFloat(style.outlineOffset);
        const rect = active.getBoundingClientRect();
        return {
          name: active.textContent?.trim().slice(0, 40),
          visible: active.matches(':focus-visible'),
          width,
          top: rect.top - extent,
          bottom: innerHeight - rect.bottom - extent,
          left: rect.left - extent,
          right: innerWidth - rect.right - extent,
          y: scrollY,
        };
      });
      expect(ring.visible).toBe(true);
      expect(ring.width).toBeGreaterThan(0);
      if (edge) expect(ring[edge]).toBeLessThan(1);
      expect
        .soft(Math.min(ring.top, ring.bottom, ring.left, ring.right), JSON.stringify(ring))
        .toBeGreaterThanOrEqual(0);
      return ring.y;
    }

    function fullyInView(
      box: { top: number; bottom: number },
      { y, height }: { y: number; height: number },
    ) {
      return Math.round(box.top - y) >= 0 && Math.round(box.bottom - y) <= height;
    }

    function firstVisibleStop(
      bounds: { top: number; bottom: number }[],
      position: { y: number; height: number },
    ) {
      return position.y <= 1 ? 0 : bounds.findIndex((box) => fullyInView(box, position));
    }

    if (browserName === 'chromium') {
      test('cold Forward to #research keeps the latest same-document reading position', async ({
        page,
      }) => {
        await page.setViewportSize({ width: 667, height: 320 });
        await page.emulateMedia({ reducedMotion: 'no-preference' });

        async function settleAt(url: string) {
          await page.waitForURL(url);
          await expect(page.locator('html')).toHaveAttribute('data-persisted', 'false');
          await expectLocalLinks(page);
          await page.evaluate(() => document.fonts.ready);
          await waitForRestoration(page);
          const state = await page.evaluate(() => ({
            y: scrollY,
            timeOrigin: performance.timeOrigin,
            loaded: [...document.fonts].some(
              (face) =>
                face.family.replace(/["']/g, '') === 'IBM Plex Sans' &&
                face.weight === '400' &&
                face.style === 'normal' &&
                face.status === 'loaded',
            ),
          }));
          expect(state.loaded).toBe(true);
          return state;
        }

        async function go(delta: number, url: string) {
          await page.evaluate((delta) => history.go(delta), delta);
          return settleAt(url);
        }

        async function readAt(y: number) {
          await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
          await waitForRestoration(page);
          expect(await page.evaluate(() => scrollY)).toBe(y);
        }

        await openHomeForReturn(page, '/about/');
        expect((await settleAt('/about/')).y).toBe(0);
        await page.goto('/');
        expect((await settleAt('/')).y).toBe(0);
        await page.evaluate(() => (location.hash = 'research'));
        await expect(page.locator('#research')).toBeInViewport();
        expect((await settleAt('/#research')).y).toBeGreaterThan(0);
        await readAt(960);
        await page.evaluate(() => location.assign('/about/'));
        expect((await settleAt('/about/')).y).toBe(0);

        const home = await go(-2, '/');
        expect(home.y).toBe(0);
        const research = await go(1, '/#research');
        expect(research.timeOrigin).toBe(home.timeOrigin);
        expect(research.y).toBeGreaterThan(0);
        await readAt(500);
        expect(await go(-1, '/')).toEqual(home);
        expect((await go(-1, '/about/')).y).toBe(0);

        const returned = await go(2, '/#research');
        expect(returned.timeOrigin).not.toBe(home.timeOrigin);
        expect((await focusPosition(page)).navigation).toBe('back_forward');
        expect(returned.y).toBe(500);
      });
    }

    for (const [layout, intent] of [
      ['shorter', 'stay at About'],
      ['taller', 'stay at About'],
      ['unchanged', 'stay at About'],
      ['taller', 'move to the top'],
      ['shorter', 'return past another homepage entry'],
    ] as const) {
      test(`delayed fonts on cold Back from About, ${layout} layout, ${intent}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 667, height: 320 });
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const moveToTop = intent === 'move to the top';
        const pendingFont = /^(loading|error|unloaded)$/;
        const family = layout === 'unchanged' ? 'IBM Plex Mono' : 'IBM Plex Sans';
        const fontFile = family.toLowerCase().replaceAll(' ', '-') + '-latin-400-normal';
        // Allow for 40px of fallback font growth plus the 24px gap below About.
        const spacer = { shorter: 'margin-bottom:-120px', taller: 'height:60px', unchanged: '' }[
          layout
        ];
        const measure = (family: string) => ({
          y: scrollY,
          maxY: document.documentElement.scrollHeight - innerHeight,
          font: [...document.fonts].find(
            (face) =>
              face.family.replace(/["']/g, '') === family &&
              face.weight === '400' &&
              face.style === 'normal',
          )?.status,
        });
        await openHomeForReturn(page);
        const before = await page.evaluate(measure, family);
        expect(before.font).toBe('loaded');
        const about = page
          .getByRole('contentinfo')
          .getByRole('link', { name: 'About', exact: true });
        const clickedAt = await clickLocalLink(page, about, '/about/', 'end');
        await page.waitForLoadState();
        await expectLocalLinks(page);

        if (intent === 'return past another homepage entry') {
          await clickLocalLink(page, page.locator('header a.wordmark'), '/');
          await page.waitForLoadState();
          await expectLocalLinks(page);
          await page.evaluate(() => document.fonts.ready);
          await waitForRestoration(page);
          expect(await page.evaluate(() => scrollY)).toBe(0);
          await page.goBack();
          await expect(page).toHaveURL('/about/');
          await expectLocalLinks(page);
        }

        await page.route('**/*.css', async (route) => {
          const response = await route.fetch();
          let body = (await response.text()).replace(/@font-face\s*\{[^}]*\}/g, (face) => {
            if (!spacer && !face.includes(family)) return face;
            return face.replace(/\.woff2?(?=["')])/g, '$&?cold');
          });
          if (spacer)
            body += `html:not([data-settled]) main::before{content:"";display:block;${spacer}}`;
          await route.fulfill({ response, body });
        });
        const release = Promise.withResolvers<void>();
        const origin = new URL(page.url()).origin;
        const held: string[] = [];
        await page.route(/\.woff2?\?cold$/, async (route) => {
          const url = new URL(route.request().url());
          if (url.origin !== origin) return route.abort();
          held.push(url.pathname);
          await release.promise;
          await route.continue();
        });
        try {
          await page.goBack({ waitUntil: 'domcontentloaded', timeout: 5000 });
          await expect(page).toHaveURL('/');
          await expectLocalLinks(page);
          await expect.poll(() => held).toContainEqual(expect.stringContaining(fontFile));
          if (moveToTop) await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
          await waitForRestoration(page);
          const pending = await page.evaluate(measure, family);
          await test.info().attach('Pending homepage fonts', {
            body: JSON.stringify({ held, before, clickedAt, pending }),
            contentType: 'application/json',
          });
          expect(pending.font).toMatch(pendingFont);
          if (layout === 'shorter') expect(pending.maxY).toBeLessThan(clickedAt.scrollY - 1);
          if (layout === 'taller') expect(pending.maxY).toBeGreaterThan(before.maxY);
          if (layout === 'unchanged') expect(pending.maxY).toBe(before.maxY);
          if (moveToTop) {
            expect(pending.y).toBeGreaterThan(0);
            await page.keyboard.press(topKey);
            await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
            expect((await page.evaluate(measure, family)).font).toMatch(pendingFont);
          }
          await page.evaluate(() => (document.documentElement.dataset.settled = ''));
          await waitForRestoration(page);
          // WebKit can retry native restoration on a fast response and mask the short layout.
          if (layout === 'shorter') await page.waitForTimeout(1000);
        } finally {
          release.resolve();
        }

        await page.waitForLoadState();
        await expect(page.locator('html')).toHaveAttribute('data-persisted', 'false');
        await page.evaluate(() => document.fonts.ready);
        await waitForRestoration(page);
        await expectLocalLinks(page);
        const settled = await page.evaluate(measure, family);
        const restored = await focusPosition(page);
        expect(restored.navigation).toBe('back_forward');
        expect(settled.font).toBe('loaded');
        expect(settled.maxY).toBe(before.maxY);
        expect(settled.maxY).toBeGreaterThanOrEqual(clickedAt.scrollY);
        if (moveToTop) {
          expect(restored.y).toBe(0);
          return;
        }

        const footerLink = await about.evaluate((link) => {
          const { top, bottom } = link.getBoundingClientRect();
          return { top, bottom };
        });
        const trace = await traceTabOrder(page);
        await page.keyboard.press(tab);
        await waitForRestoration(page, 15);
        const after = await focusPosition(page);
        const { bounds, summary, active } = await trace.jsonValue();
        await trace.dispose();
        await test.info().attach('Settled homepage and next Tab', {
          body: JSON.stringify({ settled, footerLink, restored, after, summary, active }),
          contentType: 'application/json',
        });
        expect.soft(Math.abs(restored.y - clickedAt.scrollY)).toBeLessThanOrEqual(1);
        expect.soft(footerLink.top).toBeGreaterThanOrEqual(0);
        expect.soft(Math.abs(footerLink.bottom - restored.height)).toBeLessThanOrEqual(1);
        expect(summary).toBeGreaterThanOrEqual(0);
        expect(firstVisibleStop(bounds, { ...restored, y: clickedAt.scrollY })).toBe(summary);
        expect.soft(firstVisibleStop(bounds, restored)).toBe(summary);
        expect(active).toBe(summary);
        expectFullyVisible(after);
        expect(after.y).toBe(restored.y);
      });
    }

    const controls =
      'a, area, button, summary, input, select, textarea, label, [role="button"], [contenteditable]';
    async function marginPoint(page: Page, y: number) {
      const point = { x: 3, y };
      expect(
        await page.evaluate(
          ({ x, y, controls }) => {
            const hit = document.elementFromPoint(x, y);
            return !!hit && !hit.closest(controls);
          },
          { ...point, controls },
        ),
      ).toBe(true);
      return point;
    }

    async function prepareWheel(
      page: Page,
      y = Math.min(300, Math.floor(page.viewportSize()!.height / 2)),
    ) {
      const point = await marginPoint(page, y);
      await page.mouse.move(point.x, point.y);
      const wheels = await page.evaluateHandle(() => {
        const events: WheelEvent[] = [];
        document.addEventListener('wheel', (event) => events.push(event), {
          capture: true,
          passive: true,
        });
        return events;
      });
      return async ({ down = true, prevented = false } = {}) => {
        const inputs = await wheels.evaluate(
          (events, controls) =>
            events.map((event) => ({
              trusted: event.isTrusted,
              down: event.deltaY > 0,
              prevented: event.defaultPrevented,
              onControl: !(event.target instanceof Element) || !!event.target.closest(controls),
            })),
          controls,
        );
        await wheels.dispose();
        expect(inputs.length).toBeGreaterThan(0);
        for (const input of inputs)
          expect(input).toEqual({ trusted: true, down, prevented, onControl: false });
      };
    }

    async function checkWheelStops(
      page: Page,
      trace: Awaited<ReturnType<typeof traceTabOrder>>,
      expected: number,
      y: number,
      nextStop: 'visible' | 'allow reveal' = 'visible',
    ) {
      const first = await focusPosition(page);
      const order = await trace.jsonValue();
      await test.info().attach('Wheel focus', {
        body: JSON.stringify({ first, order, expected, y }),
        contentType: 'application/json',
      });
      expect(expected).toBeGreaterThanOrEqual(0);
      expect(order.active).toBe(expected);
      expectFullyVisible(first);
      expect(first.y).toBe(y);
      const box = order.bounds[expected + 1];
      const inView = fullyInView(box, first);
      if (nextStop === 'visible') expect(inView).toBe(true);
      await page.keyboard.press(tab);
      await waitForRestoration(page, 15);
      const next = await trace.jsonValue();
      await trace.dispose();
      expect(next.presses).toEqual([...order.presses, [expected + 1]]);
      expect(next.active).toBe(expected + 1);
      const adjacent = await focusPosition(page);
      if (inView) {
        expectFullyVisible(adjacent);
        expect(adjacent.y).toBe(y);
      } else {
        await expect(page.locator('a:focus, button:focus, summary:focus')).toBeInViewport();
        const centered = (box.top + box.bottom - first.height) / 2;
        const positions = [...next.positions.slice(order.positions.length), adjacent.y];
        expect(Math.min(...positions)).toBeGreaterThanOrEqual(y);
        expect(Math.max(...positions)).toBeLessThanOrEqual(Math.ceil(centered));
        if (adjacent.y !== y) expectFullyVisible(adjacent);
      }
      return next;
    }

    for (const [width, height] of [
      [375, 667],
      [1280, 680],
    ] as const) {
      test(`cold Back from About, PageUp then Tab and immediate wheel at ${width}×${height}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await coldBackFromAbout(page);
        await page.waitForTimeout(1100);
        const checkWheel = await prepareWheel(page);
        const trace = await traceTabOrder(page);
        await page.keyboard.press('PageUp');
        await page.keyboard.press(tab);
        await page.mouse.wheel(0, 300);
        await waitForRestoration(page, 15);
        await checkWheel();
        const after = await focusPosition(page);
        const { starts, bounds, presses, transfers } = await trace.jsonValue();
        expect(starts).toHaveLength(1);
        const first = firstVisibleStop(bounds, { y: starts[0], height });
        expect(first).toBeGreaterThanOrEqual(0);
        expect(presses[0][0]).toBe(first);
        const expected = fullyInView(bounds[first], after)
          ? first
          : firstVisibleStop(bounds, after);
        expect(presses).toEqual([expected === first ? [first] : [first, expected]]);
        if (transfers.length) expect(transfers[0].y).toBe(after.y);
        await checkWheelStops(page, trace, expected, after.y, 'allow reveal');
      });
    }

    async function checkPageUp(
      page: Page,
      restored: Awaited<ReturnType<typeof focusPosition>>,
      sequence: string[],
    ) {
      const trace = await traceTabOrder(page);
      await page.keyboard.press('PageUp');
      for (const key of sequence) await page.keyboard.press(key);
      const after = await settledKeyboardFocus(page, restored);
      const order = await trace.jsonValue();
      await test.info().attach('PageUp order', {
        body: JSON.stringify(order),
        contentType: 'application/json',
      });
      const { starts, presses, transfers, bounds, positions } = order;
      const { height, y } = after;
      expect(restored.y - y).toBeGreaterThan(height / 2);
      expect(presses).toHaveLength(sequence.length);
      expect(transfers.length).toBeLessThanOrEqual(1);
      const firstAt = (y: number) => firstVisibleStop(bounds, { y, height });
      const first = firstAt(starts[0]);
      expect(first).toBeGreaterThanOrEqual(0);
      expect(presses[0][0]).toBe(first);
      let offset = 0;
      for (let i = 1; i < sequence.length; i++) {
        const step = sequence[i] === tab ? 1 : -1;
        const previous = presses[i - 1];
        expect(presses[i][0]).toBe(previous[previous.length - 1] + step);
        offset += step;
      }
      const original = bounds[first + offset];
      const destination = Math.min(...positions, y);
      const retained = destination > 0 && original.top < destination + height;
      const expected = retained ? first + offset : firstAt(y) + offset;
      expect(order.active).toBe(expected);
      await expect(page.locator('a:focus, button:focus, summary:focus')).toBeInViewport();
      if (retained) {
        expect(transfers).toHaveLength(0);
        expect(Math.round(y)).toBe(Math.round(Math.max(destination, original.bottom - height)));
      } else {
        expect(y).toBe(destination);
      }
      if (height === 800) expect(y).toBe(0);
      if (height === 667) {
        expect(y).toBeGreaterThan(0);
        const contacts = page.locator('#mission').getByRole('list', { name: 'Contact links' });
        await expect(contacts.getByRole('link').nth(1)).toBeFocused();
      }
      if (y === 0) {
        const targets = [
          page.locator('.skip-link'),
          page.locator('.site-header .wordmark'),
          page.getByRole('navigation').getByRole('link', { name: 'Research', exact: true }),
        ];
        await expect(targets[offset]).toBeFocused();
      }
      if (sequence.length === 3) {
        const step = offset === 0 ? 1 : -1;
        await page.keyboard.press(step === 1 ? tab : reverseTab);
        await waitForRestoration(page, 15);
        const next = await trace.jsonValue();
        expect(next.presses).toEqual([...presses, [expected + step]]);
        expect(next.active).toBe(expected + step);
        const adjacent = await focusPosition(page);
        expectFullyVisible(adjacent);
        if (fullyInView(bounds[expected + step], after)) expect(adjacent.y).toBe(y);
        else expect(adjacent.y).toBeGreaterThan(y);
      }
      await trace.dispose();
    }

    async function waitForAdjacentStopBelowViewport(
      trace: Awaited<ReturnType<typeof traceTabOrder>>,
      step: number,
    ) {
      await trace.evaluate(async (state, step) => {
        const target = state.bounds[state.active + step];
        while (scrollY + innerHeight > target.top) {
          await new Promise(requestAnimationFrame);
          if (state.active !== state.presses.at(-1)?.[0])
            throw new Error('Focus moved before the next Tab target left view');
        }
      }, step);
    }

    async function checkPageUpAcrossDisclosure(
      page: Page,
      secondKey: string,
      links: Locator,
      { stabilizeReturnLayout = false } = {},
    ) {
      const restored = await coldBackFromAbout(page, stabilizeReturnLayout);
      expect(restored.tag).toBe('body');
      const trace = await traceTabOrder(page);
      await page.keyboard.press('PageUp');
      await page.keyboard.press(tab);
      await page.keyboard.press(secondKey);
      const after = await settledKeyboardFocus(page, restored);
      const order = await trace.jsonValue();
      const { summary, bounds, starts, focusedAtStart, presses, transfers, positions, active } =
        order;
      const { height } = restored;
      const first = firstVisibleStop(bounds, { y: starts[0], height });
      expect(first).toBeGreaterThanOrEqual(0);
      const second = secondKey === tab ? first + 1 : summary;
      if (secondKey === tab) {
        expect(order.researchStart).toBeGreaterThanOrEqual(0);
        expect(firstVisibleStop(bounds, restored)).toBe(summary);
        expect([first, second]).toContain(summary);
      } else {
        expect(summary).toBeGreaterThan(first + 1);
      }
      expect(focusedAtStart).toEqual([-1, first]);
      expect(fullyInView(bounds[second], { y: starts[1], height })).toBe(true);
      expect(restored.y - after.y).toBeGreaterThan(height / 2);
      expect(after.y).toBe(Math.min(...positions));
      expect(transfers).toHaveLength(1);
      expect(transfers[0].previousTop).toBeGreaterThanOrEqual(height);
      expect(transfers[0].y).toBe(after.y);
      const firstAfter = firstVisibleStop(bounds, after);
      expect(firstAfter).toBeGreaterThanOrEqual(0);
      const expected = firstAfter + 1;
      expect(presses).toEqual([[first], [second, expected]]);
      expect(active).toBe(expected);
      const offset = secondKey === tab ? expected - order.researchStart : 0;
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset + 1).toBeLessThan(await links.count());
      await expect(links.nth(offset)).toBeFocused();
      await page.keyboard.press(tab);
      await waitForRestoration(page);
      const next = await trace.jsonValue();
      expect(next.presses).toEqual([...presses, [expected + 1]]);
      expect(next.active).toBe(expected + 1);
      await expect(links.nth(offset + 1)).toBeFocused();
      const adjacent = await focusPosition(page);
      expectFullyVisible(adjacent);
      expect(adjacent.y).toBe(after.y);
      await trace.dispose();
    }

    test('cold Back from About, two rapid Tabs starting on Open science keep focus in view after PageUp at 667×320', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 667, height: 320 });
      await checkPageUpAcrossDisclosure(page, tab, page.locator('#research').getByRole('link'), {
        stabilizeReturnLayout: browserName === 'webkit',
      });
    });

    async function holdLastPageUpFrameUntilTab(page: Page, fromY: number, hold = true) {
      const options = { fromY, hold };
      return page.evaluateHandle(async ({ fromY, hold }) => {
        const frame = window.requestAnimationFrame;
        let held = false;
        if (hold)
          window.requestAnimationFrame = (callback) =>
            frame(function tick(time) {
              if (held) frame(tick);
              else callback(time);
            });
        let previous = scrollY;
        let quiet = 0;
        while (quiet < 2) {
          await new Promise(frame);
          quiet = fromY - scrollY > innerHeight / 2 && previous === scrollY ? quiet + 1 : 0;
          previous = scrollY;
        }
        held = true;
        const input = { trusted: false, prevented: false };
        window.addEventListener('keydown', function resume(event) {
          if (event.key !== 'Tab') return;
          held = false;
          if (hold) window.requestAnimationFrame = frame;
          window.removeEventListener('keydown', resume);
          input.trusted = event.isTrusted;
          input.prevented = event.defaultPrevented;
        });
        return input;
      }, options);
    }

    for (const timing of ['as PageUp ends', 'after PageUp settles']) {
      for (const scenario of ['starting on Open science', 'releasing Option']) {
        const release = scenario === 'releasing Option';
        if (release && tab === 'Tab') continue;
        test(`cold Back from About, second Tab ${timing} when ${scenario}`, async ({ page }) => {
          if (!release) await page.setViewportSize({ width: 667, height: 320 });
          const restored = await coldBackFromAbout(page, !release && browserName === 'webkit');
          const trace = await traceTabOrder(page);
          await page.keyboard.press(`PageUp+${tab}`);
          const late = timing === 'as PageUp ends';
          const input = late
            ? await holdLastPageUpFrameUntilTab(page, restored.y)
            : await waitForRestoration(page, 15);
          await page.keyboard.press(release ? 'Tab' : tab);
          if (input) {
            expect(await input.jsonValue()).toEqual({ trusted: true, prevented: false });
            await input.dispose();
          }
          await waitForRestoration(page, 15);
          const after = await focusPosition(page);
          const order = await trace.jsonValue();
          await test.info().attach('Second Tab', {
            body: JSON.stringify({ restored, order, after }),
            contentType: 'application/json',
          });
          expectFullyVisible(after);
          await expect(page.locator(':focus-visible')).toBeInViewport();
          const { summary, bounds, starts, positions, focusedAtStart, presses, active } = order;
          const first = firstVisibleStop(bounds, { ...restored, y: starts[0] });
          expect(first).toBeGreaterThanOrEqual(0);
          if (release) expect(summary).toBeGreaterThan(first + 1);
          else expect(first).toBe(summary);
          const { height } = restored;
          const destination = { y: starts[1], height };
          expect(restored.y - destination.y).toBeGreaterThan(height / 2);
          const beforeSecond = [...positions.slice(0, order.positionCounts[1]), destination.y];
          const minimum = Math.min(...beforeSecond);
          const original = bounds[first];
          const retained = !late && minimum > 0 && original.top < minimum + height;
          if (retained) {
            expect(Math.round(destination.y)).toBe(
              Math.round(Math.max(minimum, original.bottom - height)),
            );
            expect(fullyInView(original, destination)).toBe(true);
            const alignment = beforeSecond.slice(beforeSecond.indexOf(minimum));
            expect(Math.max(...alignment)).toBeLessThanOrEqual(destination.y);
          } else expect(destination.y).toBe(minimum);
          const transfer = !late && !retained;
          const prior = transfer ? firstVisibleStop(bounds, destination) : first;
          expect(prior).toBeGreaterThanOrEqual(0);
          expect(focusedAtStart).toEqual([-1, prior]);
          expect(order.transfers).toHaveLength(transfer ? 1 : 0);
          const expected = release ? summary : prior + 1;
          expect(presses).toEqual([transfer ? [first, prior] : [first], [expected]]);
          expect(active).toBe(expected);
          const target = bounds[expected];
          const reveal = [...positions.slice(order.positionCounts[1]), after.y];
          expect(Math.min(...reveal)).toBeGreaterThanOrEqual(destination.y);
          if (late || release || (retained && !fullyInView(target, destination))) {
            expect(target.top).toBeGreaterThanOrEqual(destination.y + height);
            expect(after.y).toBeGreaterThan(destination.y);
            const centered = (target.top + target.bottom - height) / 2;
            expect(Math.max(...reveal)).toBeLessThanOrEqual(Math.ceil(centered));
          } else expect(Math.max(...reveal)).toBe(destination.y);
          await page.keyboard.press(tab);
          await settledKeyboardFocus(page, after);
          const next = await trace.jsonValue();
          expect(next.presses).toEqual([...presses, [expected + 1]]);
          expect(next.active).toBe(expected + 1);
          await trace.dispose();
        });
      }
    }

    if (tab !== 'Tab') {
      test('cold Back from About, releasing Option immediately keeps focus in view after PageUp at 375×667', async ({
        page,
      }) => {
        const contacts = page.locator('#mission').getByRole('list', { name: 'Contact links' });
        await checkPageUpAcrossDisclosure(page, 'Tab', contacts.getByRole('link'));
      });

      async function rapidPageUp(
        page: Page,
        ...keys: ('Tab' | 'Shift+Tab' | 'Alt+Tab' | 'Alt+Shift+Tab')[]
      ) {
        const trace = await traceTabOrder(page, true);
        // Concurrent press() calls overlap keydowns. Queue each release before the next stroke.
        const sent = [page.keyboard.down('PageUp'), page.keyboard.up('PageUp')];
        for (const key of keys) {
          const parts = key.split('+');
          for (const part of parts) sent.push(page.keyboard.down(part));
          for (const part of parts.reverse()) sent.push(page.keyboard.up(part));
        }
        await Promise.all(sent);
        return trace;
      }

      const pageUp = ['keydown PageUp', 'keyup PageUp'];
      const plainTab = ['keydown Tab', 'keyup Tab'];
      for (const [key, step] of [
        ['Tab', 1],
        ['Shift+Tab', -1],
      ] as const) {
        const stroke =
          step === 1
            ? plainTab
            : ['keydown Shift +Shift', 'keydown Tab +Shift', 'keyup Tab +Shift', 'keyup Shift'];
        const optionKey = step === 1 ? tab : reverseTab;
        test(`cold Back from About, one plain ${key} keeps focus in view after PageUp`, async ({
          page,
        }) => {
          const restored = await coldBackFromAbout(page);
          const trace = await rapidPageUp(page, key);
          const after = await settledKeyboardFocus(page, restored);
          const order = await trace.jsonValue();
          expect(order.stream).toEqual([...pageUp, ...stroke]);
          const { presses, bounds, positions, active, transfers, summary } = order;
          const stop =
            step === 1
              ? firstVisibleStop(bounds, after)
              : bounds.findLastIndex((box) => fullyInView(box, after));
          expect(summary).toBeGreaterThan(stop);
          expect(presses).toEqual([[summary, stop]]);
          expect(stop).toBeGreaterThanOrEqual(0);
          expect(restored.y - after.y).toBeGreaterThan(after.height / 2);
          expect(after.y).toBe(Math.min(...positions));
          expect(transfers).toHaveLength(1);
          expect(transfers[0].previousTop).toBeGreaterThanOrEqual(after.height);
          expect(transfers[0].y).toBe(after.y);
          expect(active).toBe(stop);
          await page.keyboard.press(optionKey);
          await waitForRestoration(page);
          const next = await trace.jsonValue();
          expect(next.presses).toEqual([...presses, [stop + step]]);
          expect(next.active).toBe(stop + step);
          const adjacent = await focusPosition(page);
          expectFullyVisible(adjacent);
          expect(adjacent.y).toBe(after.y);
          await trace.dispose();
        });

        test(`cold Back from About, three rapid plain ${key} presses return to Open science during PageUp`, async ({
          page,
        }) => checkNativeReturn(page));

        for (const option of ['Alt+Tab', 'Alt+Shift+Tab'] as const) {
          test(`cold Back from About, three rapid plain ${key} presses then immediate ${option} during PageUp`, async ({
            page,
          }) => checkNativeReturn(page, option));
        }

        const reversals = ['on return', 'before exit', 'while outside'] as const;
        type Reversal = (typeof reversals)[number];
        for (const reversal of reversals) {
          test(`cold Back from About, plain ${key} returns to Open science as PageUp reverses ${reversal}`, async ({
            page,
          }) => checkNativeReturn(page, { reversal }));
        }

        async function reversePageUp(page: Page, reversal: Reversal) {
          const now = Date.now();
          await page.clock.install({ time: now });
          await page.clock.pauseAt(now + 10000);
          const beforeExit = reversal === 'before exit';
          const trace = beforeExit
            ? await rapidPageUp(page, key)
            : await rapidPageUp(page, key, key);
          const { bounds, summary, starts } = await trace.jsonValue();
          const { top, bottom } = bounds[summary];
          const reveal = (edge: number) =>
            page.evaluate((edge) => {
              scrollTo({ top: Math.floor(edge - innerHeight), behavior: 'instant' });
              return scrollY;
            }, edge);
          const frame = async (edge: number) => {
            const y = await reveal(edge);
            await page.clock.runFor(16);
            expect(await trace.evaluate((state) => ({ y: scrollY, active: state.active }))).toEqual(
              {
                y,
                active: beforeExit ? summary : -1,
              },
            );
            return y;
          };
          const low = reversal === 'on return' ? undefined : await frame(top);
          const partial = await frame((top + bottom) / 2);
          if (low !== undefined) {
            expect(low).toBeLessThan(starts[0]);
            expect(partial).toBeGreaterThan(low);
          }
          if (beforeExit) await page.keyboard.press(key);
          await page.keyboard.press(key);
          expect((await trace.jsonValue()).starts[2]).toBe(partial);
          expect(await reveal(bottom)).toBeGreaterThan(partial);
          await page.clock.resume();
          return trace;
        }

        async function checkNativeReturn(
          page: Page,
          scenario?: 'Alt+Tab' | 'Alt+Shift+Tab' | { reversal: Reversal },
        ) {
          const option = typeof scenario === 'string' ? scenario : undefined;
          const reversal = typeof scenario === 'object' ? scenario.reversal : undefined;
          const restored = await coldBackFromAbout(page);
          const disclosure = page.locator('section#open-science > details > summary');
          await expect(disclosure).toHaveText('Open science');
          const nextKey = option ?? optionKey;
          const direction = nextKey === 'Alt+Tab' ? 1 : -1;
          const neighbor = direction === 1 ? 'Email me' : 'Spectral analysis on fractals';
          const target = option
            ? page.getByRole('link', { name: neighbor, exact: true })
            : disclosure;
          const optionStroke =
            direction === 1
              ? ['keydown Alt +Alt', 'keydown Tab +Alt', 'keyup Tab +Alt', 'keyup Alt']
              : [
                  'keydown Alt +Alt',
                  'keydown Shift +Shift +Alt',
                  'keydown Tab +Shift +Alt',
                  'keyup Tab +Shift +Alt',
                  'keyup Shift +Alt',
                  'keyup Alt',
                ];
          const trace = reversal
            ? await reversePageUp(page, reversal)
            : await rapidPageUp(page, key, key, key, ...(option ? [option] : []));
          await waitForRestoration(page, 15);
          const after = await focusPosition(page);
          const order = await trace.jsonValue();
          const ring = await target.evaluate((el) => {
            const { outlineWidth, outlineOffset } = getComputedStyle(el);
            const width = parseFloat(outlineWidth);
            const extent = width + parseFloat(outlineOffset);
            const box = el.getBoundingClientRect();
            return {
              width,
              extent,
              top: box.top - extent,
              bottom: box.bottom + extent,
              left: box.left - extent,
              right: box.right + extent,
              viewportWidth: innerWidth,
            };
          });
          await test.info().attach('Native keyboard reentry', {
            body: JSON.stringify({ restored, order, after, ring }),
            contentType: 'application/json',
          });
          const { summary, starts, presses, focusedAtStart, bounds, positions } = order;
          expect(summary).toBeGreaterThanOrEqual(0);
          const expected = option ? summary + direction : summary;
          const stream = [...pageUp, ...stroke, ...stroke, ...stroke];
          if (option) stream.push(...optionStroke);
          expect(order.stream).toEqual(stream);
          const releasedOn = [summary, 'body', summary];
          if (option) releasedOn.push(expected);
          expect(order.releasedOn).toEqual(releasedOn);
          expect(focusedAtStart).toEqual(option ? [-1, summary, -1, summary] : [-1, summary, -1]);
          expect(presses).toEqual(
            option ? [[summary], [], [summary], [expected]] : [[summary], [], [summary]],
          );
          expect(order.active).toBe(expected);
          if (reversal) {
            expect(starts[2]).toBeLessThan(restored.y);
            expect(after.y).toBeGreaterThan(starts[2]);
          } else {
            const destination = Math.min(...positions);
            expect(starts[2]).toBeGreaterThan(destination);
            if (option) expect(starts[3]).toBeGreaterThan(destination);
            expect(restored.y - destination).toBeGreaterThan(after.height / 2);
            expect(bounds[summary].top).toBeGreaterThan(destination + after.height);
          }
          await expect(target).toBeFocused();
          expect(await target.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
          expectFullyVisible(after);
          expect(ring.width).toBeGreaterThan(0);
          expect(ring.top).toBeGreaterThanOrEqual(0);
          expect(ring.bottom).toBeLessThanOrEqual(after.height);
          expect(ring.left).toBeGreaterThanOrEqual(0);
          expect(ring.right).toBeLessThanOrEqual(ring.viewportWidth);
          expect(
            Math.abs(after.y + after.height - (bounds[expected].bottom + ring.extent)),
          ).toBeLessThan(1);
          await page.keyboard.press(nextKey);
          await waitForRestoration(page, 15);
          const next = await trace.jsonValue();
          expect(next.stream).toEqual([...stream, ...optionStroke]);
          expect(next.releasedOn).toEqual([...releasedOn, expected + direction]);
          expect(next.presses).toEqual([...presses, [expected + direction]]);
          expect(next.active).toBe(expected + direction);
          await expect(page.locator('a:focus')).toBeInViewport();
          expectFullyVisible(await focusPosition(page));
          await trace.dispose();
        }

        test(`cold Back from About, plain ${key} skips links during PageUp`, async ({ page }) => {
          const restored = await coldBackFromAbout(page);
          const summary = page.locator('section#open-science > details > summary');
          await expect(summary).toHaveText('Open science');
          const trace = await rapidPageUp(page, key);
          await expect(summary).toBeFocused();
          await waitForAdjacentStopBelowViewport(trace, step);
          await page.keyboard.press(key);
          await waitForRestoration(page, 15);
          const order = await trace.jsonValue();
          expect(order.stream).toEqual([...pageUp, ...stroke, ...stroke]);
          const { presses, bounds, starts, focusedAtStart, active } = order;
          const first = presses[0][0];
          const link = firstVisibleStop(bounds, { y: starts[0], height: restored.height });
          expect(link).toBeGreaterThanOrEqual(0);
          expect(first).toBeGreaterThan(link);
          expect(focusedAtStart[1]).toBe(first);
          expect(starts[1]).toBeLessThan(restored.y);
          expect(bounds[first + step].top).toBeGreaterThanOrEqual(starts[1] + restored.height);
          expect(presses).toEqual([[first], []]);
          expect(active).toBe(-1);
          const outside = await focusPosition(page);
          expect(outside.tag).toBe('body');
          expect(restored.y - outside.y).toBeGreaterThan(restored.height / 2);
          await page.keyboard.press(key);
          await waitForRestoration(page, 15);
          await expect(summary).toBeFocused();
          await expect(summary).toBeInViewport();
          await trace.dispose();
        });
      }

      test('cold Back from About, releasing Option restores plain Tab during PageUp', async ({
        page,
      }) => {
        const restored = await coldBackFromAbout(page);
        const trace = await rapidPageUp(page, tab);
        await waitForAdjacentStopBelowViewport(trace, 1);
        await page.keyboard.press('Tab');
        await waitForRestoration(page, 15);
        await expect(page.locator('section#open-science > details > summary')).toBeFocused();
        expectFullyVisible(await focusPosition(page));
        const order = await trace.jsonValue();
        expect(order.stream).toEqual([
          ...pageUp,
          'keydown Alt +Alt',
          'keydown Tab +Alt',
          'keyup Tab +Alt',
          'keyup Alt',
          ...plainTab,
        ]);
        const { presses, bounds, starts, focusedAtStart, active } = order;
        const first = firstVisibleStop(bounds, { y: starts[0], height: restored.height });
        expect(first).toBeGreaterThanOrEqual(0);
        expect(focusedAtStart[1]).toBe(first);
        expect(bounds[first + 1].top).toBeGreaterThanOrEqual(starts[1] + restored.height);
        expect(active).toBeGreaterThan(first + 1);
        expect(presses).toEqual([[first], [active]]);
        await trace.dispose();
      });
    }

    for (const [width, height, earlyTabs, lateKey] of [
      [375, 667, 1, tab],
      [375, 667, 2, tab],
      [375, 667, 3, reverseTab],
      [1280, 600, 2, tab],
    ] as const) {
      test(`cold Back from About, PageUp and ${earlyTabs} Tabs then ${lateKey} after its target leaves view at ${width}×${height}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        const restored = await coldBackFromAbout(page);
        await page.keyboard.press('PageUp');
        await waitForRestoration(page, 15);
        const destination = await page.evaluate(() => scrollY);
        expect(restored.y - destination).toBeGreaterThan(height / 2);
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), restored.y);
        await waitForRestoration(page);
        const trace = await traceTabOrder(page);
        const input = await trace.evaluateHandle((order) => {
          const events: {
            key: string;
            time: number;
            now: number;
            y: number;
            active: number;
            transfers: number;
          }[] = [];
          for (const type of ['keydown', 'keyup'] as const) {
            window.addEventListener(
              type,
              (event) => {
                const now = performance.now();
                order.positions.push(scrollY);
                events.push({
                  key: [type, event.key, !event.isTrusted && 'untrusted', event.repeat && 'repeat']
                    .filter(Boolean)
                    .join(' '),
                  time: event.timeStamp,
                  now,
                  y: scrollY,
                  active: order.active,
                  transfers: order.transfers.length,
                });
              },
              true,
            );
          }
          const transferTimes: number[] = [];
          window.addEventListener(
            'focusin',
            (event) => {
              if (order.transfers.length > transferTimes.length)
                transferTimes.push(event.timeStamp);
            },
            true,
          );
          const evidence: {
            events: typeof events;
            transferTimes: typeof transferTimes;
            ready: { y: number; now: number } | null;
          } = { events, transferTimes, ready: null };
          return evidence;
        });
        const step = lateKey === tab ? 1 : -1;
        const expectedKeys: string[] = [];
        const sent: Promise<void>[] = [];
        const inputFailure = Promise.withResolvers<never>();
        const press = (key: string) => {
          const parts = key.split('+');
          expectedKeys.push(
            ...parts.map((part) => `keydown ${part}`),
            ...parts.reverse().map((part) => `keyup ${part}`),
          );
          const command = page.keyboard.press(key);
          command.catch(inputFailure.reject);
          sent.push(command);
        };
        const offset = earlyTabs - 1 + step;
        const runSequence = async () => {
          for (let i = 0; i < earlyTabs; i++) {
            press(i === 0 ? `PageUp+${tab}` : tab);
            // Playwright applies slowMo after keyup, before press() resolves.
            const released = page.waitForFunction(
              ({ input, count, release }) => input.events[count - 1]?.key === release,
              { input, count: expectedKeys.length, release: expectedKeys.at(-1) },
              { timeout: 5000 },
            );
            await Promise.race([released, inputFailure.promise]);
          }
          const before = await Promise.race([trace.jsonValue(), inputFailure.promise]);
          const start = { y: before.starts[0], height };
          const first = firstVisibleStop(before.bounds, start);
          expect(first).toBeGreaterThanOrEqual(0);
          const initial = Array.from({ length: earlyTabs }, (_, i) => [first + i]);
          expect(before.presses[0]?.[0], 'Wrong first Tab stop').toBe(first);
          if (!before.transfers.length)
            expect(before.presses, 'Wrong early Tab order').toEqual(initial);
          const target = first + offset;
          const box = before.bounds[target];
          expect(fullyInView(box, start)).toBe(true);
          expect(box.top, 'Target must leave view before PageUp ends').toBeGreaterThan(
            destination + height,
          );
          const targetLeftView = page.waitForFunction(
            ({ order, input, top, origin, destination }) => {
              const [transfer] = order.transfers;
              if (transfer)
                throw new Error(
                  transfer.y <= destination
                    ? 'Missed PageUp phase: focus transferred at the destination before late Tab'
                    : 'Focus transferred during PageUp before late Tab',
                );
              if (order.active !== origin) throw new Error('Wrong focus before late Tab');
              const y = scrollY;
              const ready = y + innerHeight <= top;
              if (ready) input.ready = { y, now: performance.now() };
              return ready;
            },
            { order: trace, input, top: box.top, origin: target - step, destination },
            { timeout: 5000 },
          );
          await Promise.race([targetLeftView, inputFailure.promise]);
          press(lateKey);
          await Promise.all(sent);
          await waitForRestoration(page, 15);
          return { initial, target };
        };
        const saveEvidence = async () => {
          const { events, transferTimes, ready, order } = await input.evaluate(
            (input, order) => ({ ...input, order }),
            trace,
          );
          const after = await focusPosition(page);
          for (const [name, body] of [
            ['PageUp input', { destination, events, transferTimes, ready }],
            ['Tab after target left view', { destination, order }],
            ['Keyboard scroll', { restored, after }],
          ] as const) {
            await test.info().attach(name, {
              body: JSON.stringify(body),
              contentType: 'application/json',
            });
          }
          await input.dispose();
          return { events, order, after, transferTimes };
        };
        const { initial, target } = await runSequence().catch(async (error) => {
          await Promise.allSettled(sent);
          await saveEvidence();
          throw error;
        });
        const { events, order, after, transferTimes } = await saveEvidence();
        expect(events.map((event) => event.key)).toEqual(expectedKeys);
        const late = events.filter((event) => event.key === 'keydown Tab')[earlyTabs];
        const { bounds, starts, presses, positions, transfers } = order;
        const motion = [...positions, after.y];
        expect(motion, 'PageUp reversed direction').toEqual(motion.toSorted((a, b) => b - a));
        expect(late.y, 'Missed PageUp phase: late Tab before motion').toBeLessThan(restored.y);
        expect(late.y, 'Missed PageUp phase: late Tab at or past destination').toBeGreaterThan(
          destination,
        );
        expect(late.y, 'Missed PageUp phase: no further upward scroll').toBeGreaterThan(after.y);
        expect(late.transfers, 'Focus transferred before late Tab').toBe(0);
        expect(order.focusedAtStart[earlyTabs]).toBe(target - step);
        expect(bounds[target].top).toBeGreaterThanOrEqual(starts[earlyTabs] + height);
        expect(Math.abs(positions[0] - restored.y)).toBeLessThanOrEqual(1);
        const expected = firstVisibleStop(bounds, { y: destination, height }) + offset;
        expect(presses).toEqual([...initial, [target, expected]]);
        expect(transfers).toHaveLength(1);
        expect(transferTimes).toHaveLength(1);
        expect(transferTimes[0]).toBeGreaterThanOrEqual(late.time);
        expect(transfers[0].y).toBe(after.y);
        expect(transfers[0].previousTop).toBeGreaterThanOrEqual(height);
        expectFullyVisible(after);
        await expect(page.locator(':focus-visible')).toBeInViewport();
        expect(order.active).toBe(expected);
        expect(Math.abs(after.y - destination)).toBeLessThanOrEqual(1);
        for (const [key, index] of [
          [reverseTab, expected - 1],
          [tab, expected],
        ] as const) {
          expect(fullyInView(bounds[index], after)).toBe(true);
          await page.keyboard.press(key);
          await waitForRestoration(page);
          const next = await trace.jsonValue();
          expect(next.presses.at(-1)).toEqual([index]);
          expect(next.active).toBe(index);
          const adjacent = await focusPosition(page);
          expectFullyVisible(adjacent);
          expect(adjacent.y).toBe(after.y);
        }
        await trace.dispose();
      });
    }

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
        await checkPageUp(page, restored, [tab, tab, tab]);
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
            const trace = await traceTabOrder(page);
            await page.keyboard.press(key);
            await page.keyboard.press(reverseTab);
            const after = await settledKeyboardFocus(page, restored);
            const { bounds, presses, transfers, positions, count, active } =
              await trace.jsonValue();
            await test.info().attach('Reverse Tab', {
              body: JSON.stringify({ bounds, presses, transfers, positions }),
              contentType: 'application/json',
            });
            expect(positions[0]).toBe(restored.y);
            const sourceIndex = count - 1;
            const sourceVisible = bounds[sourceIndex].top < after.y + height;
            const last = bounds.findLastIndex((box) => fullyInView(box, after));
            expect(last).toBeGreaterThan(0);
            expect(active).toBe(last);
            if (sourceVisible) {
              expect(presses).toEqual([[sourceIndex]]);
              await expect(source).toBeFocused();
              await expect(source).toBeInViewport();
              expect(after.y).toBeGreaterThanOrEqual(restored.y - 1);
              if (after.y > restored.y + 1) {
                expect(Math.min(...positions)).toBeLessThan(restored.y);
                expect(
                  await page.evaluate(
                    () =>
                      Math.round(scrollY) + innerHeight === document.documentElement.scrollHeight,
                  ),
                ).toBe(true);
              }
            } else {
              expect(presses).toEqual([[sourceIndex, last]]);
              expect(transfers[0].previousTop).toBeGreaterThanOrEqual(height);
              expect(transfers[0].y).toBe(after.y);
              if (restored.y - after.y > height / 2) {
                if (key === 'PageUp' && width === 375) expect(after.y).toBeGreaterThan(0);
                else if (key !== 'PageUp' || height === 800) expect(after.y).toBe(0);
                await expect(page.locator('#work a:focus')).toBeInViewport();
              }
            }
            await page.keyboard.press(reverseTab);
            await waitForRestoration(page, 15);
            const next = await trace.jsonValue();
            await trace.dispose();
            expect(next.presses).toEqual([...presses, [last - 1]]);
            expect(next.active).toBe(last - 1);
            await expect(page.locator('a:focus, summary:focus')).toBeInViewport();
            if (sourceVisible) {
              const about = footer.getByRole('link', { name: 'About', exact: true });
              await expect(about).toBeFocused();
              await expect(about).toBeInViewport();
            }
            const previous = await focusPosition(page);
            expectFullyVisible(previous);
            expect(previous.y).toBe(after.y);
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

    for (const height of [680, 800]) {
      const suffix = height === 800 ? ' at the top' : '';
      test(`cold Back from About, reversing the second Tab during PageUp returns to the first link${suffix}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 1280, height });
        const restored = await coldBackFromAbout(page);
        await checkPageUp(page, restored, [tab, tab, reverseTab]);
      });
    }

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
        const trace = await traceTabOrder(page);
        await page.keyboard.press('PageUp');
        for (const key of sequence) await page.keyboard.press(key);
        const choice = await cv.evaluate((link) => {
          const y = scrollY;
          link.focus({ preventScroll: true });
          return { y, focused: link === document.activeElement, moved: scrollY !== y };
        });
        expect(choice.focused).toBe(true);
        expect(choice.moved).toBe(false);
        await waitForRestoration(page, 15);
        const after = await focusPosition(page);
        const { positions, presses, count } = await trace.jsonValue();
        await trace.dispose();
        await test.info().attach('Deliberate focus', {
          body: JSON.stringify({ restored, choice, after, positions, presses }),
          contentType: 'application/json',
        });
        await expect(cv).toBeFocused();
        if (after.y === 0) expectFullyVisible(after);
        if (sequence[0] === reverseTab && Math.abs(restored.y - after.y) <= 1) {
          expect(presses[0][0]).toBe(count - 1);
          expect(Math.min(...positions, choice.y)).toBeLessThan(restored.y);
        } else {
          expect(restored.y - after.y).toBeGreaterThan(after.height / 2);
        }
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
        expect(Math.abs(restored.y - clickedAt.scrollY)).toBeLessThanOrEqual(1);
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

    async function prepareHistoryControl(page: Page, back: boolean) {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await openHomeForReturn(page);
      await page.goto(back ? '/#open-science' : '/#research');
      const summary = page.locator('section#open-science > details > summary');
      const overview = page.locator('#research a[href="/research/"]');
      await expect(back ? summary : overview).toBeInViewport();
      await waitForRestoration(page);
      if (back) {
        await expect(summary).toHaveText('Open science');
        await page.keyboard.press(tab);
        if (!(await summary.evaluate((el) => el === document.activeElement)))
          await page.keyboard.press(reverseTab);
        await expect(summary).toBeFocused();
      } else {
        await page.goBack();
        await expect(page).toHaveURL('/');
        await expect(page.locator('.wordmark')).toBeInViewport();
        await waitForRestoration(page);
        const theme = page.locator('.site-header button[data-theme-toggle]');
        await tabTo(page, tab, theme, (await page.locator('.site-header a, button').count()) + 1);
      }
      return overview;
    }

    for (const back of [true, false]) {
      const path = back ? 'Back from the Open science disclosure' : 'Forward from the theme button';
      test(`${path} preserves a visible focus choice and its next Tab stop`, async ({ page }) => {
        const overview = await prepareHistoryControl(page, back);
        const choice = page.locator(
          back ? '#mission a[href="/cv/"]' : '#research a[href="/research/water-quality/"]',
        );
        const next = page.locator(
          back ? '#work a[href="/garden/"]' : '#research a[href="/research/number-theory/"]',
        );
        await expect(choice).not.toBeInViewport();
        await choice.evaluate((link) => {
          function chooseWhenVisible() {
            const { top, bottom } = link.getBoundingClientRect();
            if (top < 0 || bottom > innerHeight) return;
            window.removeEventListener('scroll', chooseWhenVisible);
            link.focus({ preventScroll: true });
          }
          window.addEventListener('scroll', chooseWhenVisible);
        });
        if (back) await page.goBack();
        else await page.goForward();
        await expect(page).toHaveURL(back ? '/' : '/#research');
        await waitForRestoration(page, 15);
        await expect(choice).toBeFocused();
        expect(await choice.evaluate((link) => link.matches(':focus-visible'))).toBe(true);
        const first = await focusPosition(page);
        expectFullyVisible(first);
        if (back) expect(first.y).toBe(0);
        else await expect(overview).toBeInViewport();
        await page.keyboard.press(tab);
        await waitForRestoration(page, 15);
        await expect(next).toBeFocused();
        const adjacent = await focusPosition(page);
        expectFullyVisible(adjacent);
        expect(adjacent.y).toBe(first.y);
      });

      test(`${path} preserves reverse Tab order during traversal`, async ({ page }) => {
        await prepareHistoryControl(page, back);
        const trace = await traceTabOrder(page);
        const { active: origin } = await trace.jsonValue();
        expect(origin).toBeGreaterThan(0);
        const reverse = await page.evaluateHandle((altKey) => {
          const result: boolean[] = [];
          window.addEventListener(
            'popstate',
            () => {
              const start = document.activeElement!;
              for (const shiftKey of [true, false]) {
                const key = new KeyboardEvent('keydown', {
                  key: 'Tab',
                  bubbles: true,
                  cancelable: true,
                  shiftKey,
                  altKey,
                });
                result.push(start.dispatchEvent(key) && document.activeElement === start);
              }
            },
            { once: true },
          );
          return result;
        }, tab === 'Alt+Tab');
        if (back) await page.goBack();
        else await page.goForward();
        await trace.evaluate(async (order, origin) => {
          const previous = order.bounds[origin - 1];
          while (
            order.active === origin &&
            previous.bottom > scrollY &&
            previous.top < scrollY + innerHeight
          )
            await new Promise(requestAnimationFrame);
        }, origin);
        await page.keyboard.press(reverseTab);
        await expect(page).toHaveURL(back ? '/' : '/#research');
        expect(await reverse.jsonValue()).toEqual([true, true]);
        await reverse.dispose();
        await waitForRestoration(page, 15);
        const order = await trace.jsonValue();
        const from = order.focusedAtStart.at(-1);
        expect([-1, origin]).toContain(from);
        if (back && from === -1) {
          expect(order.starts.at(-1)).toBe(0);
          await page.keyboard.press(tab);
          await expect(page.locator('.skip-link')).toBeFocused();
          await expect(page.locator('.skip-link')).toBeInViewport();
        } else {
          const links = page.locator(
            back ? '#research li a' : from === origin ? '.site-nav a' : '#work li a',
          );
          await expect(links.last()).toBeFocused();
          await expect(links.last()).toBeInViewport();
          if (from === origin) expect(order.active).toBe(origin - 1);
          for (const step of [1, 2]) {
            await page.keyboard.press(reverseTab);
            await waitForRestoration(page);
            const next = await trace.jsonValue();
            expect(next.presses.at(-1)).toEqual([order.active - step]);
            expect(next.active).toBe(order.active - step);
            await expect(links.nth(-1 - step)).toBeFocused();
            await expect(links.nth(-1 - step)).toBeInViewport();
          }
        }
        await trace.dispose();
      });

      for (const timing of ['immediate', 'settled']) {
        test(`${path} keeps ${timing} Tab and the next stop in view`, async ({ page }) => {
          const overview = await prepareHistoryControl(page, back);
          if (back) await page.goBack();
          else await page.goForward();
          if (timing === 'settled') await page.waitForTimeout(1100);
          await page.keyboard.press(tab);
          await expect(page).toHaveURL(back ? '/' : '/#research');
          await waitForRestoration(page, 15);
          const first = await focusPosition(page);
          await expect(back ? page.locator('.skip-link') : overview).toBeFocused();
          expectFullyVisible(first);
          if (back) expect(first.y).toBe(0);
          else expect(first.y).toBeGreaterThan(0);
          await page.keyboard.press(tab);
          await waitForRestoration(page, 15);
          await expect(
            back ? page.locator('.wordmark') : page.locator('#research li a').first(),
          ).toBeFocused();
          const next = await focusPosition(page);
          expectFullyVisible(next);
          expect(next.y).toBe(first.y);
        });
      }
    }

    async function focusResearchOverview(page: Page) {
      await openHomeForReturn(page);
      const research = page
        .getByRole('navigation')
        .getByRole('link', { name: 'Research', exact: true });
      await tabTo(page, tab, research, 3);
      await enterLocalLink(page, research, '#research');
      const overview = page.locator('#research a[href="/research/"]');
      await expect(overview).toBeInViewport();
      await waitForRestoration(page);
      await page.keyboard.press(tab);
      await expect(overview).toBeFocused();
      return overview;
    }

    test('Back from Research at the top follows a delayed scroll before Tab', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const overview = await focusResearchOverview(page);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await waitForRestoration(page);
      await expect(overview).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(0);
      const start = await overview.evaluateHandle((link) => {
        const back = { y: -1, focused: false, time: 0 };
        window.addEventListener(
          'popstate',
          (event) => {
            back.y = scrollY;
            back.focused = document.activeElement === link;
            back.time = event.timeStamp;
          },
          { once: true, capture: true },
        );
        return back;
      });
      await page.goBack();
      await expect(page).toHaveURL('/');
      await waitForRestoration(page);
      const back = await start.jsonValue();
      await start.dispose();
      expect(back.time).toBeGreaterThan(0);
      expect(back).toMatchObject({ y: 0, focused: true });
      expect(await focusPosition(page)).toMatchObject({ y: 0, tag: 'body' });
      const elapsed = await page.evaluate((time) => {
        scrollTo({ top: 500, behavior: 'instant' });
        return performance.now() - time;
      }, back.time);
      await test.info().attach('Back from the top (ms)', {
        body: JSON.stringify({ back, elapsed }),
        contentType: 'application/json',
      });
      expect(elapsed).toBeGreaterThan(0);
      expect(elapsed).toBeLessThan(1000);
      await waitForRestoration(page);
      expect(await page.evaluate(() => scrollY)).toBe(500);
      for (const href of ['/garden/', '/rising-water/']) {
        await page.keyboard.press(tab);
        await waitForRestoration(page);
        await expect(page.locator(`#work a[href="${href}"]`)).toBeFocused();
        const stop = await focusPosition(page);
        expectFullyVisible(stop);
        expect(stop.y).toBe(500);
      }
    });

    if (browserName === 'chromium') {
      async function backFromResearch(
        page: Page,
        percent: number,
        motion: 'reduce' | 'no-preference',
      ) {
        await page.emulateMedia({ reducedMotion: motion });
        if (percent !== 100) await enlargeText(page, percent);
        await page.setViewportSize({ width: 320, height: 667 });
        await focusResearchOverview(page);
        await expect(page.locator('html')).toHaveCSS('font-size', `${(16 * percent) / 100}px`);
        const movement = await page.evaluateHandle(() => {
          const path = { from: scrollY, animated: false, startMs: 0, lastScrollMs: 0 };
          window.addEventListener(
            'popstate',
            (start) => {
              path.startMs = start.timeStamp;
              document.addEventListener('scroll', function record(event) {
                path.lastScrollMs = event.timeStamp - start.timeStamp;
                if (scrollY > 0 && scrollY < path.from) path.animated = true;
                if (scrollY === 0) document.removeEventListener('scroll', record);
              });
            },
            { once: true },
          );
          return path;
        });
        await page.goBack();
        await expect(page).toHaveURL('/');
        return movement;
      }

      async function settledResearchBack(
        page: Page,
        percent: number,
        motion: 'reduce' | 'no-preference',
      ) {
        const movement = await backFromResearch(page, percent, motion);
        await page.waitForFunction(() => scrollY === 0);
        await waitForRestoration(page, 15);
        const path = await movement.jsonValue();
        await movement.dispose();
        const before = await focusPosition(page);
        await test.info().attach('Back before input', {
          body: JSON.stringify({ path, before }),
          contentType: 'application/json',
        });
        expect(path.from).toBeGreaterThan(before.height);
        if (motion === 'no-preference') expect(path.animated).toBe(true);
        expect(before).toMatchObject({ y: 0, tag: 'body' });
      }

      for (const percent of [100, 200, 250]) {
        for (const motion of ['reduce', 'no-preference'] as const) {
          test(`long Back from Research at ${percent}% under ${motion} restores the top Tab order`, async ({
            page,
          }) => {
            await settledResearchBack(page, percent, motion);
            for (const selector of ['.skip-link', '.site-header .wordmark']) {
              await page.keyboard.press(tab);
              await waitForRestoration(page);
              await expect(page.locator(selector)).toBeFocused();
              const stop = await focusPosition(page);
              expectFullyVisible(stop);
              expect(stop.y).toBe(0);
            }
          });
        }

        if (percent === 100) continue;
        test(`long Back from Research at ${percent}% keeps both stops after wheel`, async ({
          page,
        }) => {
          await settledResearchBack(page, percent, 'no-preference');
          const checkWheel = await prepareWheel(page);
          await page.mouse.wheel(0, 500);
          await page.waitForFunction(() => scrollY > 0);
          await waitForRestoration(page, 15);
          await checkWheel();
          const moved = await focusPosition(page);
          expect(moved).toMatchObject({ y: 500, tag: 'body' });
          const trace = await traceTabOrder(page);
          const { bounds } = await trace.jsonValue();
          const visible = firstVisibleStop(bounds, moved);
          const first = visible >= 0 ? visible : bounds.findIndex((box) => box.bottom > moved.y);
          expect(first).toBeGreaterThan(1);
          await page.keyboard.press(tab);
          await waitForRestoration(page, 15);
          const { positions } = await trace.jsonValue();
          const box = bounds[first];
          const limit =
            visible >= 0 ? moved.y : Math.ceil((box.top + box.bottom - moved.height) / 2);
          expect(Math.min(...positions)).toBeGreaterThanOrEqual(moved.y);
          expect(Math.max(...positions)).toBeLessThanOrEqual(limit);
          await checkWheelStops(
            page,
            trace,
            first,
            await page.evaluate(() => scrollY),
            'allow reveal',
          );
        });
      }

      test('long Back from Research restores top focus after a wheel during motion', async ({
        page,
      }) => {
        const movement = await backFromResearch(page, 250, 'no-preference');
        const { from } = await movement.jsonValue();
        const checkWheel = await prepareWheel(page);
        const witness = await movement.evaluateHandle((path) => {
          const wheel = { ms: 0, y: 0, delta: 0, overview: false };
          window.addEventListener(
            'wheel',
            (event) => {
              wheel.ms = event.timeStamp - path.startMs;
              wheel.y = scrollY;
              wheel.delta = event.deltaY;
              wheel.overview = !!document.querySelector('#research a[href="/research/"]:focus');
            },
            { once: true, passive: true, capture: true },
          );
          return wheel;
        });
        await page.waitForFunction((y) => scrollY > 0 && scrollY < y * 0.95, from);
        await marginPoint(page, 300);
        await page.mouse.wheel(0, 100);
        await waitForRestoration(page, 15);
        const wheel = await witness.jsonValue();
        const path = await movement.jsonValue();
        await witness.dispose();
        await movement.dispose();
        const before = await focusPosition(page);
        await test.info().attach('Wheel during Back', {
          body: JSON.stringify({ path, wheel, before }),
          contentType: 'application/json',
        });
        await checkWheel();
        expect(wheel).toMatchObject({ delta: 100, overview: true });
        expect(wheel.ms).toBeGreaterThan(0);
        expect(wheel.ms).toBeLessThan(1000);
        expect(wheel.y).toBeGreaterThan(0);
        expect(wheel.y).toBeLessThan(from);
        expect(path.lastScrollMs).toBeGreaterThan(1000);
        expect(before).toMatchObject({ y: 0, tag: 'body' });
        for (const selector of ['.skip-link', '.site-header .wordmark']) {
          await page.keyboard.press(tab);
          expect(await expectFocusRing(page)).toBe(0);
          await expect(page.locator(selector)).toBeFocused();
        }
      });

      test('long Back from Research keeps a late scripted return to Overview', async ({ page }) => {
        const movement = await backFromResearch(page, 250, 'no-preference');
        await page.waitForFunction((path) => path.lastScrollMs > 1000, movement);
        await movement.dispose();
        const overview = page.locator('#research a[href="/research/"]');
        const choice = await overview.evaluate((link) => {
          const other = document.querySelector<HTMLElement>('#research li a')!;
          const initial = document.activeElement === link;
          other.focus({ preventScroll: true });
          const away = document.activeElement === other;
          link.focus({ preventScroll: true });
          return { initial, away, back: document.activeElement === link, y: scrollY };
        });
        expect(choice).toMatchObject({ initial: true, away: true, back: true });
        expect(choice.y).toBeGreaterThan(0);
        await page.waitForFunction(() => scrollY === 0);
        await waitForRestoration(page, 15);
        await expect(overview).toBeFocused();
      });

      test('long Back from Research preserves an explicit focus change during motion', async ({
        page,
      }) => {
        const movement = await backFromResearch(page, 250, 'no-preference');
        const { from } = await movement.jsonValue();
        await movement.dispose();
        await page.waitForFunction((y) => scrollY < y / 2, from);
        const choice = page.locator('#research li a').first();
        const y = await choice.evaluate((link) => {
          link.focus({ preventScroll: true });
          return scrollY;
        });
        expect(y).toBeGreaterThan(0);
        await page.waitForFunction(() => scrollY === 0);
        await waitForRestoration(page, 15);
        await expect(choice).toBeFocused();
      });
    }

    test('Back from Open science with reduced motion lets the wheel scroll before Tab', async ({
      page,
    }) => {
      await prepareHistoryControl(page, true);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const checkWheel = await prepareWheel(page);
      await page.goBack();
      await expect(page).toHaveURL('/');
      await page.waitForFunction(() => scrollY === 0);
      await page.evaluate(() => new Promise(requestAnimationFrame));
      await page.mouse.wheel(0, 500);
      await waitForRestoration(page, 15);
      await checkWheel();
      const before = await focusPosition(page);
      expect(before.y).toBeGreaterThan(0);
      const trace = await traceTabOrder(page);
      const { bounds } = await trace.jsonValue();
      const expected = firstVisibleStop(bounds, before);
      await page.keyboard.press(tab);
      await waitForRestoration(page, 15);
      await checkWheelStops(page, trace, expected, before.y);
    });

    for (const direction of ['Back', 'Forward']) {
      const back = direction === 'Back';
      async function traverseFromLink(
        page: Page,
        reducedMotion: 'reduce' | 'no-preference' = 'no-preference',
      ) {
        await page.emulateMedia({ reducedMotion });
        await openHomeForReturn(page);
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

      if (back) {
        async function settledBackFromOverview(page: Page, reducedMotion?: 'reduce') {
          await traverseFromLink(page, reducedMotion);
          await expect(page).toHaveURL('/');
          await page.waitForTimeout(1100);
          await waitForRestoration(page, 15);
          await expect(page.locator('body')).toBeFocused();
          expect(await page.evaluate(() => scrollY)).toBe(0);
        }

        async function settledPageUp(page: Page) {
          await page.setViewportSize({ width: 1280, height: 800 });
          await coldBackFromAbout(page);
          await page.waitForTimeout(1100);
          await page.keyboard.press('PageUp');
          await page.keyboard.press(tab);
          await expect(page.locator('.skip-link')).toBeFocused();
          await waitForRestoration(page, 15);
          expect(await page.evaluate(() => scrollY)).toBe(0);
        }

        async function wheelAtRest(
          page: Page,
          delta: number,
          outcome: 'moved' | 'blocked' | 'canceled' = 'moved',
        ) {
          const y = await page.evaluate(() => scrollY);
          const checkWheel = await prepareWheel(page);
          const focus = await page.evaluateHandle((outcome) => {
            const controller = new AbortController();
            const changes: string[] = [];
            const watched = ['focusin', 'focusout'];
            if (outcome !== 'moved') watched.push('scroll');
            for (const type of watched) {
              window.addEventListener(type, () => changes.push(type), {
                capture: true,
                signal: controller.signal,
              });
            }
            return { controller, changes, active: document.activeElement };
          }, outcome);
          try {
            await page.mouse.wheel(0, delta);
            if (outcome === 'moved') await page.waitForFunction((from) => scrollY !== from, y);
            await waitForRestoration(page, 15);
            await checkWheel({ down: delta > 0, prevented: outcome === 'canceled' });
            const position = await focusPosition(page);
            if (outcome === 'moved')
              expect(Math.round(position.y)).toBe(Math.max(0, Math.round(y + delta)));
            else expect(position.y).toBe(y);
            expect(
              await focus.evaluate(({ changes, active }) => ({
                changes,
                unchanged: active === document.activeElement,
              })),
            ).toEqual({ changes: [], unchanged: true });
            return position;
          } finally {
            await focus.evaluate(({ controller }) => controller.abort());
            await focus.dispose();
          }
        }

        async function checkLateWheelStops(
          page: Page,
          before: Awaited<ReturnType<typeof focusPosition>>,
        ) {
          const trace = await traceTabOrder(page);
          const { bounds } = await trace.jsonValue();
          const expected = firstVisibleStop(bounds, before);
          if (before.y === 0) expect(expected).toBe(0);
          else expect(expected).toBeGreaterThan(1);
          await page.keyboard.press(tab);
          await waitForRestoration(page, 15);
          const order = await checkWheelStops(page, trace, expected, before.y);
          expect(order.presses).toEqual([[expected], [expected + 1]]);
          expect(order.positions.every((y) => y === before.y)).toBe(true);
        }

        for (const height of [640, 360]) {
          test(`late wheel after PageUp keeps the same link at 375×${height} until Tab`, async ({
            page,
          }) => {
            await page.setViewportSize({ width: 375, height });
            const restored = await coldBackFromAbout(page);
            await page.waitForTimeout(1100);
            const trace = await traceTabOrder(page);
            await page.keyboard.press('PageUp');
            await page.keyboard.press(tab);
            const settled = await settledKeyboardFocus(page, restored);
            const { presses, active } = await trace.jsonValue();
            await trace.dispose();
            expect(restored.y - settled.y).toBeGreaterThan(height / 2);
            expect(active).toBeGreaterThan(1);
            expect(presses).toEqual([[active]]);
            await expect(page.locator('a:focus')).toBeInViewport();
            const before = await wheelAtRest(page, -600);
            expect(before.y === 0).toBe(height === 640);
            expect(before.top).toBeGreaterThanOrEqual(height);
            await checkLateWheelStops(page, before);
          });
        }

        async function prepareEarlyWheelAfterBack(page: Page) {
          await page.addInitScript(() => {
            window.addEventListener('popstate', () => {
              if (!location.hash) performance.mark('back');
            });
            window.addEventListener(
              'wheel',
              (event) => {
                if (event.isTrusted) performance.mark('wheel');
              },
              { once: true, passive: true },
            );
          });
          await traverseFromLink(page, 'reduce');
          await expect(page).toHaveURL('/');
          await expect(page.locator('body')).toBeFocused();
          await waitForRestoration(page);
          expect(await focusPosition(page)).toMatchObject({ tag: 'body', y: 0 });
        }

        async function earlyWheelAtRest(page: Page, delta: number) {
          try {
            return await wheelAtRest(page, delta);
          } finally {
            const elapsed = await page.evaluate(
              () => performance.measure('Back to wheel', 'back', 'wheel').duration,
            );
            await test.info().attach('Back to wheel (ms)', { body: String(elapsed) });
            expect(elapsed).toBeGreaterThan(0);
            expect(elapsed).toBeLessThan(1000);
          }
        }

        for (const delta of [30, 500]) {
          test(`early wheel of ${delta}px after settled Back leaves body focused until Tab`, async ({
            page,
          }) => {
            await prepareEarlyWheelAfterBack(page);
            const before = await earlyWheelAtRest(page, delta);
            expect(before.tag).toBe('body');
            if (delta === 500) return checkLateWheelStops(page, before);

            const trace = await traceTabOrder(page);
            for (const selector of ['.skip-link', '.site-header .wordmark']) {
              await page.keyboard.press(tab);
              await waitForRestoration(page);
              await expect(page.locator(selector)).toBeFocused();
            }
            expect((await trace.jsonValue()).presses).toEqual([[0], [1]]);
            await trace.dispose();
          });
        }

        async function pressEscape(page: Page, thenTab = false) {
          const trace = await page.evaluateHandle((thenTab) => {
            const keys: { key: string; frame: number }[] = [];
            let frame = 0;
            const countFrame = () => {
              frame++;
              if (keys.length < 2) requestAnimationFrame(countFrame);
            };
            function onKey(event: KeyboardEvent) {
              if (!event.isTrusted || event.key === 'Alt') return;
              keys.push({ key: event.key, frame });
              if (thenTab && keys.length === 1) requestAnimationFrame(countFrame);
              else window.removeEventListener('keydown', onKey);
            }
            window.addEventListener('keydown', onKey);
            return keys;
          }, thenTab);
          await page.keyboard.press('Escape');
          if (thenTab) await page.keyboard.press(tab);
          const keys = await trace.jsonValue();
          await trace.dispose();
          await test.info().attach('Keydown frames after Back', {
            body: JSON.stringify(keys),
            contentType: 'application/json',
          });
          expect(keys.map(({ key }) => key)).toEqual(thenTab ? ['Escape', 'Tab'] : ['Escape']);
          if (thenTab) expect(keys[1].frame - keys[0].frame).toBeLessThan(3);
        }

        test('Escape before an early wheel keeps body focused until Tab after Back', async ({
          page,
        }) => {
          await prepareEarlyWheelAfterBack(page);
          await pressEscape(page);
          const before = await earlyWheelAtRest(page, 500);
          expect(before.tag).toBe('body');
          await checkLateWheelStops(page, before);
        });

        for (const [kind, escape] of [
          ['canceled', false],
          ['nonmoving', false],
          ['canceled', true],
          ['nonmoving', true],
        ] as const) {
          test(`a ${kind} early wheel${escape ? ' after Escape' : ''} preserves delayed restoration after Back`, async ({
            page,
          }) => {
            await prepareEarlyWheelAfterBack(page);
            if (escape) await pressEscape(page);
            const canceled = kind === 'canceled';
            if (canceled) await cancelWheel(page, 1);
            const checkWheel = await prepareWheel(page);
            await page.mouse.wheel(0, canceled ? 500 : -500);
            await page.waitForFunction(() => performance.getEntriesByName('wheel').length > 0);
            await waitForRestoration(page, 16);
            await checkWheel({ down: canceled, prevented: canceled });
            expect(await focusPosition(page)).toMatchObject({ tag: 'body', y: 0 });

            const timing = await page.evaluate(() => {
              scrollTo({ top: 500, behavior: 'instant' });
              return {
                wheel: performance.measure('Back to wheel', 'back', 'wheel').duration,
                scroll: performance.measure('Back to scroll', 'back').duration,
              };
            });
            await test.info().attach('Delayed restoration after Back (ms)', {
              body: JSON.stringify(timing),
              contentType: 'application/json',
            });
            expect(timing.wheel).toBeGreaterThan(0);
            expect(timing.scroll).toBeGreaterThan(timing.wheel);
            expect(timing.scroll).toBeLessThan(1000);
            await waitForRestoration(page);
            const before = await focusPosition(page);
            expect(before.y).toBe(500);
            await checkLateWheelStops(page, before);
            await expect(page.locator('#work a[href="/rising-water/"]')).toBeFocused();
          });
        }

        for (const input of ['Tab', 'Escape then Tab']) {
          test(`early wheel of 500px after settled Back keeps Skip selected by ${input}`, async ({
            page,
          }) => {
            await prepareEarlyWheelAfterBack(page);
            const trace = await traceTabOrder(page);
            const skip = page.locator('.skip-link');
            if (input === 'Tab') await page.keyboard.press(tab);
            else await pressEscape(page, true);
            await expect(skip).toBeFocused();

            const before = await earlyWheelAtRest(page, 500);
            expect(before.bottom).toBeLessThan(0);
            await expect(skip).toBeFocused();
            await page.keyboard.press(tab);
            await waitForRestoration(page);
            await expect(page.locator('.site-header .wordmark')).toBeFocused();
            expect((await trace.jsonValue()).presses).toEqual([[0], [1]]);
            await trace.dispose();
          });
        }

        test('late wheel with the header still visible keeps Skip and the wordmark', async ({
          page,
        }) => {
          await settledBackFromOverview(page);
          await wheelAtRest(page, 30);
          const wordmark = page.locator('.wordmark');
          await expect(wordmark).toBeInViewport();
          await page.keyboard.press(tab);
          await expect(page.locator('.skip-link')).toBeFocused();
          await page.keyboard.press(tab);
          await expect(wordmark).toBeFocused();
        });

        async function checkWrappedFooter(page: Page, history: 'fragment' | 'cold') {
          const footer = page.getByRole('contentinfo');
          const about = footer.getByRole('link', { name: 'About', exact: true });
          const source = footer.getByRole('link', { name: 'Source', exact: true });
          await expect(about).toBeInViewport();
          await expect(about).not.toBeInViewport({ ratio: 1 });
          await expect(source).toBeInViewport({ ratio: 1 });
          expect(
            await page.evaluate(() => document.activeElement?.matches('a, button, summary')),
          ).toBe(false);
          const trace = await traceTabOrder(page);
          const before = await focusPosition(page);
          await page.keyboard.press(tab);
          await waitForRestoration(page);
          await expect(source).toBeFocused();
          expect(
            await source.evaluate((link) => {
              const style = getComputedStyle(link);
              const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
              const { top, bottom } = link.getBoundingClientRect();
              return (
                link.matches(':focus-visible') &&
                ring > 0 &&
                top >= ring &&
                bottom + ring <= innerHeight
              );
            }),
          ).toBe(true);
          const { count, presses, positions } = await trace.jsonValue();
          await trace.dispose();
          expect(presses).toEqual([[count - 1]]);
          expect(positions.every((y) => y === before.y)).toBe(true);
          await checkNativeExit(page, history, 'source');
        }

        test('wrapped footer after fragment Back leaves About unfocused until reverse Tab', async ({
          page,
        }) => {
          await enlargeText(page, 300);
          await page.setViewportSize({ width: 320, height: 240 });
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await openHomeForReturn(page);
          await page.evaluate(() =>
            scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
          );
          await waitForRestoration(page);
          const end = await page.evaluate(() => scrollY);
          await page.goto('/#research');
          await expect(page.locator('#research')).toBeInViewport();
          await waitForRestoration(page);
          const links = await page.evaluateHandle(() => {
            const focused: string[] = [];
            document.addEventListener('focusin', ({ target }) => {
              if (target instanceof HTMLAnchorElement) focused.push(target.textContent!.trim());
            });
            return focused;
          });
          await returnHome(page, '/');
          await page.waitForTimeout(1100);
          await waitForRestoration(page);
          expect(await page.evaluate(() => scrollY)).toBe(end);
          expect(await links.jsonValue()).toEqual([]);
          await links.dispose();
          await checkWrappedFooter(page, 'fragment');
        });

        test('late wheel to a wrapped footer after cold Back from About starts at Source', async ({
          page,
        }) => {
          await enlargeText(page, 250);
          await page.setViewportSize({ width: 320, height: 667 });
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await openHomeForReturn(page);
          const about = page
            .getByRole('contentinfo')
            .getByRole('link', { name: 'About', exact: true });
          await clickLocalLink(page, about, '/about/', 'end');
          await returnHome(page, '/');
          expect(await focusPosition(page)).toMatchObject({
            persisted: 'false',
            navigation: 'back_forward',
            tag: 'body',
          });
          await page.setViewportSize({ width: 320, height: 240 });
          await waitForRestoration(page);
          const end = await page.evaluate(
            () => document.documentElement.scrollHeight - innerHeight,
          );
          await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), end - 1500);
          await waitForRestoration(page);
          const before = await wheelAtRest(page, 1500);
          expect(Math.round(before.y)).toBe(end);
          await checkWrappedFooter(page, 'cold');
        });

        test('late wheel to a wrapped footer reaches Source when About is clipped', async ({
          page,
        }) => {
          await enlargeText(page, 300);
          await page.setViewportSize({ width: 320, height: 667 });
          await settledBackFromOverview(page, 'reduce');
          await page.setViewportSize({ width: 320, height: 180 });
          await waitForRestoration(page);
          const footer = page.getByRole('contentinfo');
          const source = footer.getByRole('link', { name: 'Source', exact: true });
          const delta = await source.evaluate((link) => {
            const { top, height } = link.getBoundingClientRect();
            return Math.round(top - (innerHeight - height) / 2);
          });
          await wheelAtRest(page, delta);
          await checkWrappedFooter(page, 'fragment');
        });

        test('late wheel up after an earlier scroll keeps both stops at the wheel destination', async ({
          page,
        }) => {
          await settledBackFromOverview(page);
          await page.evaluate(() => scrollTo({ top: 650, behavior: 'instant' }));
          await waitForRestoration(page);
          expect(await page.evaluate(() => scrollY)).toBe(650);
          const before = await wheelAtRest(page, -150);
          await checkLateWheelStops(page, before);
        });

        for (const [destination, wheel] of [
          [500, false],
          ['bottom', false],
          ['bottom', true],
        ] as const) {
          test(`earlier scroll to ${destination} ${wheel ? 'with a blocked' : 'without a'} late wheel keeps native Skip access`, async ({
            page,
          }) => {
            await settledBackFromOverview(page);
            await page.evaluate((destination) => {
              const top =
                destination === 'bottom' ? document.documentElement.scrollHeight : destination;
              scrollTo({ top, behavior: 'instant' });
            }, destination);
            await waitForRestoration(page);
            const y = await page.evaluate(() => scrollY);
            if (destination === 'bottom') {
              const end = await page.evaluate(
                () => document.documentElement.scrollHeight - innerHeight,
              );
              expect(Math.abs(y - end)).toBeLessThan(1);
            } else expect(y).toBe(destination);
            if (wheel) expect((await wheelAtRest(page, 500, 'blocked')).y).toBe(y);
            await expect(page.locator('body')).toBeFocused();
            await page.keyboard.press(tab);
            await expect(page.locator('.skip-link')).toBeFocused();
            await waitForRestoration(page);
            await page.keyboard.press(tab);
            await expect(page.locator('.wordmark')).toBeFocused();
            await waitForRestoration(page);
            expect(await page.evaluate(() => scrollY)).toBe(0);
          });
        }

        for (const [kind, delta] of [
          ['nonmoving', -300],
          ['canceled', 500],
        ] as const) {
          test(`a ${kind} late wheel cannot claim a later script scroll`, async ({ page }) => {
            await settledBackFromOverview(page);
            const checkWheel = await prepareWheel(page);
            if (kind === 'canceled') await cancelWheel(page, 1);
            await page.mouse.wheel(0, delta);
            await waitForRestoration(page, 15);
            await checkWheel({ down: delta > 0, prevented: kind === 'canceled' });
            expect(await page.evaluate(() => scrollY)).toBe(0);
            await page.evaluate(() => scrollTo({ top: 500, behavior: 'instant' }));
            await waitForRestoration(page);
            expect(await page.evaluate(() => scrollY)).toBe(500);
            await page.keyboard.press(tab);
            await expect(page.locator('.skip-link')).toBeFocused();
          });
        }

        async function cancelWheel(page: Page, ordinal: 1 | 2) {
          await page.evaluate((ordinal) => {
            let count = 0;
            function cancel(event: WheelEvent) {
              if (!event.isTrusted || ++count !== ordinal) return;
              event.preventDefault();
              window.removeEventListener('wheel', cancel, true);
            }
            window.addEventListener('wheel', cancel, { capture: true, passive: false });
          }, ordinal);
          await waitForRestoration(page);
        }

        test('a canceled wheel preserves an earlier late wheel scroll', async ({ page }) => {
          await settledBackFromOverview(page);
          await cancelWheel(page, 2);
          const before = await wheelAtRest(page, 500);
          const after = await wheelAtRest(page, 100, 'canceled');
          expect(after).toMatchObject({ tag: 'body', y: before.y });
          await checkLateWheelStops(page, before);
        });

        for (const [path, restore, delta] of [
          ['Back from Overview', settledBackFromOverview, 500],
          ['cold Back from About and PageUp then Tab', settledPageUp, 300],
        ] as const) {
          test(`late wheel after settled ${path} keeps both Tab stops in view`, async ({
            page,
          }) => {
            await restore(page);
            const before = await wheelAtRest(page, delta);
            await checkLateWheelStops(page, before);
          });

          test(`without a late wheel, settled ${path} keeps the top link order`, async ({
            page,
          }) => {
            await restore(page);
            if (restore === settledBackFromOverview) await page.keyboard.press(tab);
            await expect(page.locator('.skip-link')).toBeFocused();
            await page.keyboard.press(tab);
            await expect(page.locator('.wordmark')).toBeFocused();
            expect(await page.evaluate(() => scrollY)).toBe(0);
          });
        }

        test('late wheel on an ordinary visit preserves native Skip access', async ({ page }) => {
          await openHomeForReturn(page);
          await wheelAtRest(page, 500);
          await page.keyboard.press(tab);
          await expect(page.locator('.skip-link')).toBeFocused();
          await page.keyboard.press(tab);
          await expect(page.locator('.wordmark')).toBeFocused();
        });

        test('late wheel preserves a reader-selected Skip link after Back', async ({ page }) => {
          await settledBackFromOverview(page);
          const skip = page.locator('.skip-link');
          await skip.focus();
          await expect(skip).toBeFocused();
          const before = await wheelAtRest(page, 500);
          expect(before.bottom).toBeLessThan(0);
          await page.keyboard.press(tab);
          await expect(page.locator('.wordmark')).toBeFocused();
        });

        test('a reader choice after a late wheel takes priority over the visible links', async ({
          page,
        }) => {
          await settledBackFromOverview(page);
          const before = await wheelAtRest(page, 500);
          const wordmark = page.locator('.wordmark');
          const research = page
            .getByRole('navigation')
            .getByRole('link', { name: 'Research', exact: true });
          await wordmark.evaluate((link) => link.focus({ preventScroll: true }));
          await expect(wordmark).toBeFocused();
          await expect(research).not.toBeInViewport();
          expect(await page.evaluate(() => scrollY)).toBe(before.y);
          const trace = await traceTabOrder(page);
          await page.keyboard.press(tab);
          await waitForRestoration(page, 15);
          await expect(research).toBeFocused();
          const { active, presses } = await trace.jsonValue();
          await trace.dispose();
          expect(presses).toEqual([[active]]);
        });

        async function checkNativeExit(
          page: Page,
          history: 'ordinary' | 'fragment' | 'cold',
          from: 'body' | 'source',
        ) {
          const reverse = await page.evaluateHandle(() => {
            const controller = new AbortController();
            const keys: { event: KeyboardEvent; fromBody: boolean }[] = [];
            const entries: (EventTarget | null)[] = [];
            window.addEventListener(
              'keydown',
              (event) => {
                if (event.key === 'Tab')
                  keys.push({ event, fromBody: document.activeElement === document.body });
              },
              { signal: controller.signal },
            );
            window.addEventListener('focusin', (event) => entries.push(event.target), {
              capture: true,
              signal: controller.signal,
            });
            return {
              controller,
              read() {
                return {
                  hasFocus: document.hasFocus(),
                  onBody: document.activeElement === document.body,
                  transfers: entries.splice(0).map((target) => target === document.activeElement),
                  keys: keys.splice(0).map(({ event, fromBody }) => ({
                    fromBody,
                    native: event.isTrusted && !event.defaultPrevented,
                    reverse: event.shiftKey,
                    alt: event.altKey,
                  })),
                };
              },
            };
          });
          const fromFooter = from === 'source';
          const [first, previous] =
            browserName === 'firefox' && history === 'fragment'
              ? [
                  page.locator('#work [data-id="project-nyc-subway"] a'),
                  page.locator('#work [data-id="project-owlpath"] a'),
                ]
              : [
                  page.getByRole('contentinfo').getByRole('link', { name: 'Source', exact: true }),
                  page.getByRole('contentinfo').getByRole('link', { name: 'About', exact: true }),
                ];
          const stops = fromFooter
            ? [null, first, previous]
            : [null, browserName === 'webkit' ? null : first];
          for (const [step, expected] of stops.entries()) {
            const backwards = !fromFooter || step > 0;
            await page.keyboard.press(backwards ? reverseTab : tab);
            await waitForRestoration(page, 15);
            const { hasFocus, onBody, transfers, keys } = await reverse.evaluate((state) =>
              state.read(),
            );
            if (step !== 1 || !expected || keys.length) {
              expect(keys).toEqual([
                {
                  fromBody: !fromFooter || step === 1,
                  native: true,
                  reverse: backwards,
                  alt: tab === 'Alt+Tab',
                },
              ]);
            }
            expect(onBody).toBe(expected === null);
            expect(hasFocus).toBe(expected !== null || browserName === 'firefox');
            if (expected) await expect(expected).toBeFocused();
            expect(transfers).toEqual(onBody ? [] : [true]);
          }
          await reverse.evaluate(({ controller }) => controller.abort());
          await reverse.dispose();
        }

        async function reverseAfterWheel(page: Page, history: 'ordinary' | 'fragment') {
          await expect(page.locator('body')).toBeFocused();
          expect((await wheelAtRest(page, 500)).y).toBe(500);
          await checkNativeExit(page, history, 'body');
        }

        test('late wheel after Back leaves reverse Tab to the browser', async ({ page }) => {
          await openHomeForReturn(page, '/?ordinary');
          await page.evaluate(() => {
            document.body.tabIndex = -1;
            document.body.focus({ preventScroll: true });
            document.body.removeAttribute('tabindex');
          });
          await reverseAfterWheel(page, 'ordinary');
          await settledBackFromOverview(page);
          await reverseAfterWheel(page, 'fragment');
        });

        for (const modifier of ['ctrlKey', 'metaKey']) {
          for (const shortcut of new Set(['Tab', tab])) {
            test(`late wheel after Back leaves ${modifier} ${shortcut} to the browser`, async ({
              page,
            }) => {
              await settledBackFromOverview(page);
              await wheelAtRest(page, 500);
              const untouched = await page.evaluate(
                ({ modifier, altKey }) => {
                  const event = new KeyboardEvent('keydown', {
                    key: 'Tab',
                    bubbles: true,
                    cancelable: true,
                    altKey,
                    [modifier]: true,
                  });
                  return (
                    document.body.dispatchEvent(event) && document.activeElement === document.body
                  );
                },
                { modifier, altKey: shortcut === 'Alt+Tab' },
              );
              expect(untouched).toBe(true);
            });
          }
        }

        for (const delay of [0, 100]) {
          test(`Back from Overview then wheel after ${delay} ms keeps both Tab stops in view`, async ({
            page,
          }) => {
            const { overview } = await traverseFromLink(page);
            if (delay) await page.waitForTimeout(delay);
            await page.mouse.wheel(0, 500);
            await page.waitForTimeout(1500);
            await expect(page).toHaveURL('/');
            await waitForRestoration(page);
            const before = await focusPosition(page);
            const trace = await traceTabOrder(page);
            const { active, bounds } = await trace.jsonValue();
            if (active >= 0) {
              await expect(overview).toBeFocused();
              expectFullyVisible(before);
            }
            const expected = active >= 0 ? active + 1 : firstVisibleStop(bounds, before);
            await page.keyboard.press(tab);
            await waitForRestoration(page, 15);
            await checkWheelStops(page, trace, expected, before.y, 'allow reveal');
          });
        }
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
              const before = await focusPosition(page);
              const trace = await traceTabOrder(page);
              const { bounds } = await trace.jsonValue();
              await page.keyboard.press(tab);
              await waitForRestoration(page);
              return checkWheelStops(page, trace, firstVisibleStop(bounds, before), before.y);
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
      const links = page.locator('#mission li a');
      const top = await cv.evaluate((link) => link.getBoundingClientRect().top);
      const firstInRow = await links.evaluateAll(
        (links, top) => links.findIndex((link) => link.getBoundingClientRect().top === top),
        top,
      );
      expect(firstInRow).toBeGreaterThanOrEqual(0);
      const clickedAt = await clickLocalLink(page, cv, '/cv/', 'start');
      await checkReturn(page, '/', cv, { clickedAt, expected: links.nth(firstInRow) });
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

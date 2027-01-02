import { expect, test, type Locator, type Page } from '@playwright/test';

const terrain = '/rising-water/terrain/?seed=42';
test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

async function openTerrain(page: Page, url = terrain) {
  await page.goto(url);
  const hero = page.locator('[data-hero-ready]');
  await expect(hero).toBeVisible();
  return hero;
}

async function freezeClock(page: Page) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:05Z'));
}

for (const action of ['enter seed', 'new terrain']) {
  test(`Back and Forward restore the terrain after ${action}`, async ({ page }) => {
    const url = terrain + '&from=a&from=b';
    const hero = await openTerrain(page, url);
    const seed = page.locator('#hero-seed');
    const summary = page.locator('[data-hero-summary]');
    const length = await page.evaluate(() => history.length);
    await page.locator('.skip-link').press('Enter');
    await expect(page).toHaveURL(url + '#main');
    await page.locator('[data-settings-toggle]').click();
    if (action === 'enter seed') {
      await seed.fill('777');
      await seed.press('Enter');
    } else {
      await page.evaluate(() => {
        Math.random = () => 0.0007775;
      });
      await hero.locator('[data-hero-new]').click();
    }

    const check = async (value: string, lakes: number, fragment: string) => {
      await expect(page).toHaveURL(url.replace('42', value) + fragment);
      await expect(hero).toHaveAttribute('data-seed', value);
      await expect(seed).toHaveValue(value);
      await expect(summary).toContainText('Paused. Terrain ' + value + '.');
      await expect(summary).toContainText(`${lakes} lakes are present`);
      await expect(page.locator('[data-hero-readout]')).toHaveText(`Level 450 m · ${lakes} lakes`);
      expect(await page.evaluate(() => history.length)).toBe(length + 1);
    };
    await check('777', 5, '#main');
    await page.goBack();
    await check('42', 2, '');
    await page.goForward();
    await check('777', 5, '#main');
  });
}

async function playIntoHold(page: Page) {
  await freezeClock(page);
  const hero = await openTerrain(page);
  await page.locator('[data-settings-toggle]').click();
  const level = page.locator('#hero-level');
  await level.press('End');
  await level.press('ArrowLeft');
  await page.locator('#hero-settings [data-hero-play]').press('Enter');
  await page.clock.runFor(400);
  expect(await hero.evaluate((el) => (el as HTMLElement).__hero!.progress)).toBe(1);
  await expect(level).toHaveValue('100');
  await expect(hero).toHaveAttribute('data-running', 'true');
  return hero;
}

test('a seed submitted during the hold gets a full rise', async ({ page }) => {
  const hero = await playIntoHold(page);
  const seed = page.locator('#hero-seed');
  await seed.fill('777');
  await seed.press('Enter');
  await page.clock.runFor(3000);
  await expect(page).toHaveURL(terrain.replace('42', '777'));
  await expect(hero).toHaveAttribute('data-seed', '777');
  await expect(seed).toHaveValue('777');
  await expect(page.locator('[data-hero-summary]')).toContainText('Playing. Terrain 777.');
  const progress = await hero.evaluate((el) => (el as HTMLElement).__hero!.progress);
  expect(progress).toBeGreaterThan(0.2);
  expect(progress).toBeLessThan(0.22);
});

for (const edited of [false, true]) {
  test(`looping with a focused ${edited ? 'edited' : 'untouched'} seed`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const hero = await playIntoHold(page);
    const seed = page.locator('#hero-seed');
    await seed.focus();
    if (edited) await seed.fill('777');
    await page.evaluate(() => {
      Math.random = () => 0.0001235;
    });
    await page.clock.runFor(3000);
    await expect(hero).toHaveAttribute('data-seed', '123');
    await expect(page).toHaveURL(terrain.replace('42', '123'));
    await expect(seed).toBeFocused();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(hero).toHaveAttribute('data-state', 'paused');
    if (edited) await expect(seed).toHaveValue('777');
    await page.keyboard.press('Tab');
    await page.clock.runFor(400);
    const active = edited ? '777' : '123';
    await expect(seed).toHaveValue(active);
    await expect(hero).toHaveAttribute('data-seed', active);
    await expect(page.locator('[data-hero-summary]')).toContainText(
      'Paused. Terrain ' + active + '.',
    );
  });
}

test('keyboard inspection replaces a stationary pointer until the mouse moves again', async ({
  page,
}) => {
  const hero = await openTerrain(page);
  const map = page.locator('[data-hero-map]');
  const readout = page.locator('[data-hero-readout]');
  await map.click();
  await expect(hero).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(readout).toHaveText(/^Lake 2 · born/);
  await expect(page.locator('[data-hero-summary]')).toHaveText(/^Selected Lake 2:/);
  expect(await hero.evaluate((el) => (el as HTMLElement).__hero!.highlightedRow)).toBe(2);
  await map.hover({ position: { x: 60, y: 40 } });
  await expect(readout).toHaveText(/^Height .*Lake 1$/);
});

test('hover cannot replace a pending selection or leave it announced after exit', async ({
  page,
}) => {
  await freezeClock(page);
  const hero = await openTerrain(page);
  await hero.press('End');
  await page.clock.runFor(400);
  const strip = page.locator('[data-hero-strip]');
  const summary = page.locator('[data-hero-summary]');
  const first = { position: { x: 120, y: 9 } };
  await strip.click(first);
  await strip.hover({ position: { x: 50, y: 16 } });
  await page.clock.runFor(300);
  await expect(summary).toHaveText(/^Selected Lake 1:/);
  await strip.click(first);
  await page.clock.runFor(400);
  await expect(summary).toHaveText(/^Selected Lake 1:/);
  await page.mouse.move(5, 5);
  await page.clock.runFor(300);
  await expect(summary).toHaveText(/^Paused\./);
  await expect(summary).not.toContainText('Selected');
  await strip.hover(first);
  await page.clock.runFor(300);
  await expect(page.locator('[data-hero-readout]')).toHaveText(/^Lake 1 · born/);
  await expect(summary).not.toContainText('Selected');
});

async function guardTerrainLinks(page: Page) {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /(\shref\s*=\s*)(?!["']?(?:\/(?![\/\\])|#))(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
      '$1"#inert"',
    );
    await route.fulfill({ response, body });
  });
  await page.addInitScript(() => {
    for (const type of ['click', 'auxclick']) {
      window.addEventListener(
        type,
        (event) => {
          if (!(event.target instanceof Element)) return;
          const link = event.target.closest<HTMLAnchorElement>('a[href], area[href]');
          if (link && (link.origin !== location.origin || link.protocol !== location.protocol))
            event.preventDefault();
        },
        true,
      );
    }
  });
}

async function expectLocalLinks(page: Page) {
  expect(
    await page.evaluate(() =>
      [...document.links].every(
        (link) => link.origin === location.origin && link.protocol === location.protocol,
      ),
    ),
  ).toBe(true);
}

async function openDesktopSettings(page: Page) {
  await guardTerrainLinks(page);
  const hero = await openTerrain(page);
  await expectLocalLinks(page);
  const settings = page.getByRole('button', { name: 'Art settings', exact: true });
  const gridWidth = () => hero.evaluate((el) => (el as HTMLElement).__hero!.grid.W);
  const closedGridWidth = await gridWidth();
  await settings.focus();
  await expect(settings).toBeFocused();
  await settings.press('Space');
  await expect.poll(gridWidth).toBeLessThan(closedGridWidth);
  return { hero, settings };
}

for (const { target, key, progress, expected } of [
  { target: 'dry land', key: 'Home', progress: 0, expected: /^Height .*dry land$/ },
  { target: 'a lake', key: 'End', progress: 100, expected: /^Height .*Lake \d+$/ },
]) {
  test(`Escape closes desktop settings on the first press while hovering over ${target}`, async ({
    page,
  }) => {
    const { hero, settings } = await openDesktopSettings(page);
    await hero.press(key);
    await page.locator('[data-hero-map]').hover();
    const readout = page.locator('[data-hero-readout]');
    const summary = page.locator('[data-hero-summary]');
    await expect(readout).toHaveText(expected);
    await expect(summary).toContainText(`, ${progress}% through playback.`);
    await expect(summary).not.toContainText('Selected');
    await expect(hero).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(settings).toHaveAttribute('aria-expanded', 'false');
    await expect(settings).toBeFocused();
    await expect(readout).toHaveText(/^Level /);
  });
}

async function lowerBelowSelection(page: Page, overMap: boolean) {
  const { hero, settings } = await openDesktopSettings(page);
  const readout = hero.locator('[data-hero-readout]');
  const summary = hero.locator('[data-hero-summary]');
  await hero.focus();
  await expect(hero).toBeFocused();
  await hero.press('End');
  await hero.press('ArrowDown');
  await hero.press('ArrowDown');
  await expect(summary).toHaveText(/^Selected Lake 5:/);
  await hero.press('Home');
  if (overMap) await hero.locator('[data-hero-map]').hover();
  await expect(readout).toHaveText(overMap ? /dry land$/ : 'Level 0 m · 1 lake');
  await expect(summary).toContainText(', 0% through playback.');
  await expect(summary).not.toContainText('Selected');
  await expect(hero).toBeFocused();
  return { hero, settings, readout, summary };
}

for (const overMap of [false, true]) {
  test(`#198 dropping below birth clears the selection with the pointer ${overMap ? 'over dry land' : 'away'}`, async ({
    page,
  }) => {
    const { hero, settings } = await lowerBelowSelection(page, overMap);
    await hero.press('Escape');
    await expect(settings).toBeFocused();
    await expect(settings).toHaveAttribute('aria-expanded', 'false');
  });

  test(`#198 raising the water leaves ${overMap ? 'a passive hover' : 'no keyboard selection'}`, async ({
    page,
  }) => {
    const { hero, settings, readout, summary } = await lowerBelowSelection(page, overMap);
    await hero.press('End');
    await expect(summary).toContainText(', 100% through playback.');
    await expect(summary).not.toContainText('Selected');
    await expect(readout).toHaveText(overMap ? /^Height .*Lake 1$/ : 'Level 1000 m · 1 lake');
    if (!overMap) {
      await hero.press('ArrowDown');
      await expect(summary).toHaveText(/^Selected Lake 1:/);
      await hero.press('Escape');
      await expect(hero).toBeFocused();
    }
    await hero.press('Escape');
    await expect(settings).toBeFocused();
  });
}

for (const { filter, key } of [
  { filter: 'Min persistence', key: 'End' },
  { filter: 'Max bars', key: 'Home' },
]) {
  async function applyFilter(page: Page) {
    const slider = page.getByRole('slider', { name: filter, exact: true });
    await slider.focus();
    await expect(slider).toBeFocused();
    await slider.press(key);
  }

  for (const target of ['map', 'strip']) {
    test(`#199 Escape clears a selection after ${filter} removes the hovered bar on the ${target}`, async ({
      page,
    }) => {
      const { hero, settings } = await openDesktopSettings(page);
      const map = hero.locator('[data-hero-map]');
      const readout = hero.locator('[data-hero-readout]');
      const summary = hero.locator('[data-hero-summary]');
      const position = await hero.evaluate((el, target) => {
        const h = (el as HTMLElement).__hero!;
        const level = h.level();
        const row = h.drawnRows.findIndex(
          ({ birth, death }) => birth <= level && level < death && death - birth < 200,
        );
        if (row < 0) throw new Error('Expected a second lake below the persistence cutoff');
        if (target === 'strip') {
          const bar = h.barRect(row)!;
          return { x: bar.x + bar.w / 2, y: bar.y + bar.h / 2 };
        }
        const { W, H } = h.grid;
        const { width, height } = el
          .querySelector('canvas[data-hero-map]')!
          .getBoundingClientRect();
        const { birthCell } = h.drawnRows[row];
        return {
          x: (((birthCell % W) + 0.5) * width) / W,
          y: ((Math.floor(birthCell / W) + 0.5) * height) / H,
        };
      }, target);

      await hero.focus();
      await expect(hero).toBeFocused();
      await hero.press('ArrowDown');
      await expect(summary).toHaveText(/^Selected Lake 1:/);
      const selectedMap = await map.evaluateHandle((el) => (el as HTMLCanvasElement).toDataURL());
      await hero.locator(`[data-hero-${target}]`).hover({ position });
      await expect(readout).toHaveText(target === 'map' ? /^Height .*Lake 7$/ : /^Lake 7 · born/);
      const highlightedRow = () =>
        hero.evaluate((el) => (el as HTMLElement).__hero!.highlightedRow);
      expect(await highlightedRow()).toBeGreaterThan(0);
      await applyFilter(page);
      await hero.focus();
      await expect(summary).toHaveText(/^Paused\..*Selected Lake 1:/);
      expect(await highlightedRow()).toBe(0);
      await expect(readout).toHaveText(/^Lake 1 · born/);
      expect(
        await map.evaluate(
          (el, before) => (el as HTMLCanvasElement).toDataURL() === before,
          selectedMap,
        ),
      ).toBe(true);
      await selectedMap.dispose();
      await expect(hero).toBeFocused();

      await hero.press('Escape');
      await expect(hero).toBeFocused();
      await expect(settings).toHaveAttribute('aria-expanded', 'true');
      await expect(readout).toHaveText(/^Level /);
      await expect(summary).not.toContainText('Selected');
      await expect(summary).toHaveText(/^Paused\./);
      await hero.press('Escape');
      await expect(settings).toHaveAttribute('aria-expanded', 'false');
      await expect(settings).toBeFocused();
    });
  }

  test(`#199 ${filter} removes the selected lake without selecting the hovered lake`, async ({
    page,
  }) => {
    const { hero, settings } = await openDesktopSettings(page);
    const summary = hero.locator('[data-hero-summary]');
    await hero.focus();
    await expect(hero).toBeFocused();
    await hero.press('ArrowUp');
    await expect(summary).toHaveText(/^Selected Lake 7:/);
    await hero.locator('[data-hero-strip]').hover({ position: { x: 120, y: 9 } });
    await expect(hero.locator('[data-hero-readout]')).toHaveText(/^Lake 1 · born/);
    await applyFilter(page);
    await hero.focus();
    await expect(summary).toHaveText(/^Paused\./);
    await expect(summary).not.toContainText('Selected');
    await expect(hero).toBeFocused();
    await hero.press('Escape');
    await expect(settings).toBeFocused();
    await expect(settings).toHaveAttribute('aria-expanded', 'false');
  });
}

test('Escape clears a selection made by clicking a lake before closing settings', async ({
  page,
}) => {
  const { hero, settings } = await openDesktopSettings(page);
  const summary = hero.locator('[data-hero-summary]');
  await hero.press('End');
  await hero.locator('[data-hero-map]').click();
  await expect(summary).toHaveText(/^Selected Lake 1:/);
  await expect(hero).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(summary).toHaveText(/^Paused\./);
  await expect(summary).not.toContainText('Selected');
  await expect(settings).toHaveAttribute('aria-expanded', 'true');
  await expect(hero).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(settings).toHaveAttribute('aria-expanded', 'false');
  await expect(settings).toBeFocused();
});

test('Escape clears a selection before closing desktop settings', async ({ page }) => {
  const { hero, settings } = await openDesktopSettings(page);
  await hero.press('End');
  await hero.press('ArrowDown');
  await expect(page.locator('[data-hero-readout]')).toHaveText(/^Lake 1 · born/);
  await page.keyboard.press('Escape');
  await expect(hero).toBeFocused();
  await expect(settings).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('[data-hero-readout]')).toHaveText(/^Level /);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-hero-summary]')).toHaveText(/^Selected Lake 1:/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(settings).toHaveAttribute('aria-expanded', 'false');
  await expect(settings).toBeFocused();
});

test.describe('#180 keyboard selection while Art settings resizes the terrain', () => {
  test.beforeEach(async ({ page }) => {
    await guardTerrainLinks(page);
    await freezeClock(page);
  });

  async function openDrawer(page: Page) {
    const hero = await openTerrain(page);
    await expectLocalLinks(page);
    const settings = page.getByRole('button', { name: 'Art settings', exact: true });
    const readout = hero.locator('[data-hero-readout]');
    const summary = hero.locator('[data-hero-summary]');
    const map = hero.locator('[data-hero-map]');
    const canvasWidth = () => map.evaluate((el) => (el as HTMLCanvasElement).width);
    const gridWidth = () => hero.evaluate((el) => (el as HTMLElement).__hero!.grid.W);
    const closedCanvas = await canvasWidth();
    const closedGrid = await gridWidth();
    await settings.focus();
    await expect(settings).toBeFocused();
    await settings.press('Space');
    await expect.poll(canvasWidth).toBeLessThan(closedCanvas);
    expect(await gridWidth()).toBe(closedGrid);
    await hero.focus();
    await expect(hero).toBeFocused();
    await hero.press('End');
    const narrowGrid = async () => (await gridWidth()) < closedGrid;
    const expectSelection = async (row: number) => {
      await page.clock.runFor(600);
      await expect(settings).toHaveAttribute('aria-expanded', 'true');
      expect(await narrowGrid()).toBe(true);
      expect(await hero.evaluate((el) => (el as HTMLElement).__hero!.highlightedRow)).toBe(row);
    };
    const expectRestoredSize = async () => {
      await expect.poll(canvasWidth).toBe(closedCanvas);
      await page.clock.runFor(600);
      expect(await gridWidth()).toBe(closedGrid);
    };
    return { hero, settings, readout, summary, narrowGrid, expectSelection, expectRestoredSize };
  }

  test('keys before the first resize notification select on the narrower map', async ({ page }) => {
    const hero = await openTerrain(page);
    const settings = page.getByRole('button', { name: 'Art settings', exact: true });
    await settings.focus();
    await expect(settings).toBeFocused();

    const closedGrid = await hero.evaluate(async (root) => {
      for (const link of document.links) {
        if (link.origin !== location.origin || link.protocol !== location.protocol)
          throw new Error('Unexpected external link on the terrain page');
      }
      const toggle = document.activeElement;
      if (
        !(toggle instanceof HTMLButtonElement) ||
        !toggle.matches('[data-settings-toggle][aria-controls="settings-panel"]')
      )
        throw new Error('Expected focus on the Art settings button');
      const map = root.querySelector('[data-hero-map]');
      if (!(root instanceof HTMLElement) || !(map instanceof HTMLCanvasElement))
        throw new Error('Expected the terrain and its map canvas');

      const gridWidth = root.__hero!.grid.W;
      const cssWidth = map.getBoundingClientRect().width;
      const canvasWidth = map.width;
      const narrowed = new Promise<void>((resolve) => {
        const observer = new ResizeObserver(([entry]) => {
          if (entry.contentRect.width >= cssWidth) return;
          observer.disconnect();
          resolve();
        });
        observer.observe(map);
      });

      toggle.click();
      root.focus();
      if (map.getBoundingClientRect().width >= cssWidth || map.width !== canvasWidth)
        throw new Error('Expected a narrower layout with the original canvas width');
      for (const key of ['End', 'ArrowDown']) {
        if (document.activeElement !== root) throw new Error('Expected focus on the terrain');
        root.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      }
      await narrowed;
      return gridWidth;
    });

    await page.clock.runFor(600);
    await expect(settings).toHaveAttribute('aria-expanded', 'true');
    await expect(hero).toBeFocused();
    const settledGrid = await hero.evaluate((el) => (el as HTMLElement).__hero!.grid.W);
    expect(settledGrid).toBeLessThan(closedGrid);
    expect(await hero.evaluate((el) => (el as HTMLElement).__hero!.highlightedRow)).toBe(0);
    await expect(hero.locator('[data-hero-readout]')).toHaveText(/^Lake 1 · born/);
    await expect(hero.locator('[data-hero-summary]')).toHaveText(/^Selected Lake 1:/);
  });

  test('the first Escape clears the lake and the second restores the wide map', async ({
    page,
  }) => {
    const { hero, settings, readout, summary, expectSelection, expectRestoredSize } =
      await openDrawer(page);
    await hero.press('ArrowDown');
    await expect(readout).toHaveText(/^Lake 1 · born/);
    await expectSelection(0);
    await expect(readout).toHaveText(/^Lake 1 · born/);
    await expect(summary).toHaveText(/^Selected Lake 1:/);
    await hero.press('Escape');
    await expect(hero).toBeFocused();
    await expect(settings).toHaveAttribute('aria-expanded', 'true');
    await expect(readout).toHaveText(/^Level /);
    await hero.press('Escape');
    await expect(settings).toBeFocused();
    await expect(settings).toHaveAttribute('aria-expanded', 'false');
    await expectRestoredSize();
  });

  for (const delay of [199, 201]) {
    test(`repeated arrows at ${delay} ms describe the lake on the narrower map`, async ({
      page,
    }) => {
      const { hero, readout, summary, narrowGrid, expectSelection } = await openDrawer(page);
      await page.clock.runFor(delay);
      expect(await narrowGrid()).toBe(delay > 200);
      await hero.press('ArrowDown');
      await hero.press('ArrowDown');
      await expectSelection(1);
      await expect(readout).toHaveText(
        'Lake 5 · born 41 m · spills into Lake 1 at 163 m · persistence 121 m',
      );
      await expect(summary).toHaveText(
        'Selected Lake 5: born at 41 m, spills into Lake 1 at 163 m, persistence 121 m.',
      );
    });
  }

  for (const action of ['Escape', 'n']) {
    test(`${action} before the timer leaves the map unselected`, async ({ page }) => {
      const { hero, readout, summary, expectSelection } = await openDrawer(page);
      await hero.press('ArrowDown');
      await expect(readout).toHaveText(/^Lake 1 · born/);
      if (action === 'n') {
        await page.evaluate(() => {
          Math.random = () => 0.0007775;
        });
      }
      await hero.press(action);
      await expectSelection(-1);
      await expect(hero).toBeFocused();
      await expect(readout).toHaveText('Level 1000 m · 1 lake');
      await expect(summary).toContainText(`Paused. Terrain ${action === 'n' ? 777 : 42}.`);
      await expect(summary).not.toContainText('Selected');
    });
  }
});

test.describe('touch selection', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
  });

  for (const target of ['map', 'strip']) {
    test(`a canceled ${target} swipe leaves the selection unchanged and a tap toggles it`, async ({
      page,
    }) => {
      const hero = await openTerrain(page);
      const canvas = page.locator(`[data-hero-${target}]`);
      const summary = page.locator('[data-hero-summary]');
      const cdp = await page.context().newCDPSession(page);
      await hero.press('End');
      await expect(summary).toContainText('100% through playback');
      const touchPoint = async () => {
        const box = (await canvas.boundingBox())!;
        return {
          x: box.x + box.width / 2,
          y: box.y + (target === 'map' ? box.height / 2 : 9),
        };
      };
      const tap = async () => {
        const { x, y } = await touchPoint();
        await page.touchscreen.tap(x, y);
      };
      const swipe = async (row: number) => {
        const before = await summary.textContent();
        const canceled = await canvas.evaluateHandle((el) => {
          const events: string[] = [];
          el.addEventListener('pointercancel', (event) => events.push(event.type), { once: true });
          return events;
        });
        const { x, y } = await touchPoint();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (const dy of [40, 90, 150]) {
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: y - dy }],
          });
        }
        await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.evaluate(async () => {
          let last = scrollY;
          let stableSince = performance.now();
          while (performance.now() - stableSince < 300) {
            await new Promise(requestAnimationFrame);
            if (scrollY !== last) {
              last = scrollY;
              stableSince = performance.now();
            }
          }
        });
        expect(await canceled.jsonValue()).toEqual(['pointercancel']);
        await canceled.dispose();
        expect(await hero.evaluate((el) => (el as HTMLElement).__hero!.highlightedRow)).toBe(row);
        expect(await summary.textContent()).toBe(before);
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
      };

      await swipe(-1);
      await tap();
      await expect(summary).toHaveText(/^Selected Lake 1:/);
      await tap();
      await expect(summary).toHaveText(/^Paused\./);
      await hero.press('ArrowDown');
      await hero.press('ArrowDown');
      await expect(summary).toHaveText(/^Selected Lake (?!1:)/);
      await swipe(1);
    });
  }
});

for (const showStrip of [true, false]) {
  test(`playback stops beyond the last canvas with the strip ${showStrip ? 'visible' : 'hidden'}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 630 });
    const hero = await openTerrain(page);
    if (!showStrip) {
      await page.locator('[data-settings-toggle]').click();
      await page.locator('#hero-show-barcode').uncheck();
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-hero-strip]')).toBeHidden();
    }
    await page.evaluate(() => {
      document.querySelector('main')!.style.paddingBottom = '120vh';
    });
    const scrollPast = async (selector: string, offset: number) => {
      await page.locator(selector).evaluate((el, dy) => {
        scrollBy({ top: el.getBoundingClientRect().bottom + dy, behavior: 'instant' });
      }, offset);
    };
    const state = () =>
      hero.evaluate((el) => {
        const { frames, progress } = (el as HTMLElement).__hero!;
        return { frames, progress };
      });
    await hero.press('Space');
    await expect(hero).toHaveAttribute('data-running', 'true');
    if (showStrip) {
      await scrollPast('[data-hero-map]', 5);
      await expect(page.locator('[data-hero-strip]')).toBeInViewport();
      const before = await state();
      await expect.poll(async () => (await state()).progress).toBeGreaterThan(before.progress);
    }
    await scrollPast('[data-hero]', -5);
    await expect(hero).toBeInViewport();
    await expect(hero).toHaveAttribute('data-running', 'false');
    const stopped = await state();
    await page.waitForTimeout(350);
    expect(await state()).toEqual(stopped);
    await scrollPast('[data-hero]', 10);
    await expect(hero).not.toBeInViewport();
    await page.waitForTimeout(350);
    expect(await state()).toEqual(stopped);
    const firstProgress = await hero.evaluate(
      (el) =>
        new Promise<number>((resolve) => {
          const observer = new MutationObserver(() => {
            observer.disconnect();
            resolve((el as HTMLElement).__hero!.progress);
          });
          observer.observe(el, { attributes: true, attributeFilter: ['data-running'] });
          scrollTo({ top: 0, behavior: 'instant' });
        }),
    );
    expect(firstProgress).toBe(stopped.progress);
    await expect.poll(async () => (await state()).progress).toBeGreaterThan(stopped.progress);
    await hero.press('Space');
    await expect(hero).toHaveAttribute('data-state', 'paused');
    await scrollPast('[data-hero]', -5);
    await expect(page.locator('[data-hero-map]')).not.toBeInViewport();
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(page.locator('[data-hero-map]')).toBeInViewport();
    await expect(hero).toHaveAttribute('data-running', 'false');
  });
}

test('destroy releases the history and playback listeners', async ({ page }) => {
  const hero = await openTerrain(page);
  await page.locator('.skip-link').press('Enter');
  await expect(page).toHaveURL(terrain + '#main');
  await hero.press('n');
  const seed = await hero.getAttribute('data-seed');
  await hero.evaluate((el) => (el as HTMLElement).__hero!.destroy());
  await page.goBack();
  await expect(page).toHaveURL(terrain);
  await hero.press('Space');
  await expect(hero).toHaveAttribute('data-state', 'paused');
  await hero.locator('[data-hero-play]').click();
  await expect(hero).toHaveAttribute('data-state', 'paused');
  await expect(hero).toHaveAttribute('data-seed', seed!);
});

test.describe('#201 pointer selection while Art settings resizes the terrain', () => {
  async function press(control: Locator, key: string) {
    await control.focus();
    await expect(control).toBeFocused();
    await control.press(key);
  }

  test.beforeEach(async ({ page }) => {
    await guardTerrainLinks(page);
    await freezeClock(page);
    const hero = await openTerrain(page);
    await expectLocalLinks(page);
    await press(hero, 'End');
    await page.clock.runFor(600);
  });

  const map = { canvas: 'map', x: 80, y: 60, row: 0, lake: 1, readout: /^Height .*Lake 1$/ };
  const barcode = { canvas: 'strip', x: 120, y: 9, row: 0, lake: 1, readout: /^Lake 1 · born/ };
  const finite = {
    canvas: 'strip',
    x: 50,
    y: 16,
    row: 1,
    lake: 5,
    readout: /^Lake 5 · born 41\sm · spills into Lake 1 at 163\sm · persistence 121\sm$/,
  };

  async function choose(page: Page, point: typeof map, delay: 'before notification' | number) {
    const hero = page.locator('[data-hero-ready]');
    const settings = page.getByRole('button', { name: 'Art settings', exact: true });
    const canvas = hero.locator(`canvas[data-hero-${point.canvas}]`);
    const mapWidth = () =>
      hero.locator('canvas[data-hero-map]').evaluate((el) => (el as HTMLCanvasElement).width);
    const grid = () => hero.evaluate((el) => (el as HTMLElement).__hero!.grid.W);
    const wide = await grid();
    const original = await mapWidth();
    if (delay === 'before notification') {
      await settings.focus();
      await expect(settings).toBeFocused();
      await canvas.evaluate((el, { x, y }) => {
        const toggle = document.activeElement;
        if (!(toggle instanceof HTMLButtonElement) || !toggle.matches('[data-settings-toggle]'))
          throw new Error('Expected focus on Art settings');
        if (!(el instanceof HTMLCanvasElement)) throw new Error('Expected a terrain canvas');
        const width = el.width;
        const cssWidth = el.getBoundingClientRect().width;
        toggle.click();
        const rect = el.getBoundingClientRect();
        if (rect.width >= cssWidth || el.width !== width)
          throw new Error('Expected a narrower layout before canvas resize');
        const clientX = rect.left + x;
        const clientY = rect.top + y;
        if (document.elementFromPoint(clientX, clientY) !== el) throw new Error('Canvas obscured');
        el.dispatchEvent(
          new PointerEvent('pointerup', {
            clientX,
            clientY,
            isPrimary: true,
            pointerType: 'mouse',
          }),
        );
      }, point);
      await expect.poll(mapWidth).toBeLessThan(original);
    } else {
      await press(settings, 'Space');
      await expect.poll(mapWidth).toBeLessThan(original);
      await page.clock.runFor(delay);
      expect((await grid()) < wide).toBe(delay > 200);
      const { x, y } = await canvas.evaluate((el, point) => {
        const rect = el.getBoundingClientRect();
        const x = rect.left + point.x;
        const y = rect.top + point.y;
        if (document.elementFromPoint(x, y) !== el) throw new Error('Canvas obscured');
        return { x, y };
      }, point);
      await page.mouse.click(x, y);
    }
    const row = () => hero.evaluate((el) => (el as HTMLElement).__hero!.highlightedRow);
    expect(await row()).toBe(point.row);
    return { hero, settings, grid, wide, row };
  }

  for (const point of [map, barcode, finite]) {
    for (const delay of ['before notification', 0, 199, 201, 600] as const) {
      test(`#201 ${point.canvas} Lake ${point.lake} survives resize at ${delay}`, async ({
        page,
      }) => {
        const { hero, row, grid, wide } = await choose(page, point, delay);
        await page.clock.runFor(800);
        expect(await grid()).toBeLessThan(wide);
        expect(await row()).toBe(point.row);
        await expect(hero.locator('[data-hero-readout]')).toHaveText(point.readout);
        await expect(hero.locator('[data-hero-summary]')).toContainText(
          `Selected Lake ${point.lake}:`,
        );
      });
    }
  }

  for (const key of ['Escape', 'n']) {
    test(`#201 ${key} clears a click before the resize timer expires`, async ({ page }) => {
      const { hero, settings, row } = await choose(page, key === 'Escape' ? map : barcode, 199);
      if (key === 'n')
        await page.evaluate(() => {
          Math.random = () => 0.0007775;
        });
      await press(hero, key);
      await page.clock.runFor(800);
      expect(await row()).toBe(-1);
      await expect(settings).toHaveAttribute('aria-expanded', 'true');
      await expect(hero.locator('[data-hero-readout]')).toHaveText('Level 1000 m · 1 lake');
      const summary = hero.locator('[data-hero-summary]');
      await expect(summary).toContainText(`Paused. Terrain ${key === 'n' ? 777 : 42}.`);
      await expect(summary).not.toContainText('Selected');
    });
  }
});

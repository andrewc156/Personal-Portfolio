import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** F5 synthetic hero (spec §6.3, §10/F5). Deterministic terrain via ?seed=. */

const TERRAIN = '/rising-water/terrain/';
const URL = `${TERRAIN}?seed=42`;

interface HeroState {
  state: string;
  running: string;
  frames: number;
  progress: number;
  seed: string;
}

async function heroState(page: Page): Promise<HeroState> {
  return page.evaluate(() => {
    const r = document.querySelector<HTMLElement>('[data-hero]')!;
    const h = r.__hero!;
    return {
      state: r.dataset.state ?? '',
      running: r.dataset.running ?? '',
      frames: h.frames,
      progress: h.progress,
      seed: r.dataset.seed ?? '',
    };
  });
}

/** Approved Rising water caption rendered by Hero.astro. */
const RISING_CAPTION =
  'Water rises over a random landscape. Lakes form in the valleys, and when two meet, the older one carries on. The barcode gives each lake a bar from the level where it forms to the level where it merges.';

/**
 * Wait until a frame counter stops moving (two equal reads 250 ms apart, up to 5 s). Startup
 * can paint a few settle frames (first paint, resize, theme) after the controller exists; tests
 * that prove "no autoplay" measure only after these.
 */
async function framesSettled(page: Page, read: () => Promise<number>): Promise<void> {
  let prev = await read();
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(250);
    const cur = await read();
    if (cur === prev) return;
    prev = cur;
  }
  throw new Error('Reduced-motion startup frames did not settle within 5 seconds');
}

async function waitForHero(page: Page): Promise<void> {
  await page.waitForFunction(() => !!document.querySelector<HTMLElement>('[data-hero]')?.__hero);
}

/** Luminance variance of the map canvas, sampled at 64×32. */
async function mapVariance(page: Page): Promise<number> {
  return page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('[data-hero-map]')!;
    const x = document.createElement('canvas');
    x.width = 64;
    x.height = 32;
    const g = x.getContext('2d')!;
    g.drawImage(c, 0, 0, 64, 32);
    const d = g.getImageData(0, 0, 64, 32).data;
    let m = 0;
    let m2 = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const v = d[i] + d[i + 1] + d[i + 2];
      m += v;
      m2 += v * v;
      n++;
    }
    return m2 / n - (m / n) ** 2;
  });
}

/** The readout's true text when no bar or map cell is highlighted. */
async function expectedLevelReadout(page: Page): Promise<string> {
  return page.evaluate(() => {
    const h = document.querySelector<HTMLElement>('[data-hero]')!.__hero!;
    const n = h.lakeCount;
    return `Level ${Math.round(h.level())}\u00a0m · ${n === 1 ? '1 lake' : `${n} lakes`}`;
  });
}

async function readout(page: Page): Promise<string> {
  return (await page.locator('[data-hero-readout]').textContent()) ?? '';
}

async function noSmoothScroll(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
  });
}

async function animationsSettled(page: Page, selector: string): Promise<void> {
  await page.locator(selector).evaluate(async (el) => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (let i = 0; i < 5; i++) {
      const running = el
        .getAnimations({ subtree: true })
        .filter((a) => a.timeline instanceof DocumentTimeline && a.playState !== 'finished');
      if (running.length === 0) return;
      await Promise.all(running.map((a) => a.finished.catch(() => undefined)));
    }
  });
}

test.describe('hero canvas', () => {
  test('non-blank within 500 ms of hydration, and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    // From document start, poll the map canvas every frame and record when it first has
    // non-trivial pixel variance (performance.now() is measured from navigation start).
    await page.addInitScript(() => {
      const w = window as unknown as { __firstNonBlank?: number };
      const probe = document.createElement('canvas');
      probe.width = 32;
      probe.height = 16;
      const poll = () => {
        const c = document.querySelector<HTMLCanvasElement>('[data-hero-map]');
        if (c && c.width > 0 && c.height > 0) {
          const g = probe.getContext('2d')!;
          g.clearRect(0, 0, 32, 16);
          g.drawImage(c, 0, 0, 32, 16);
          const d = g.getImageData(0, 0, 32, 16).data;
          let m = 0;
          let m2 = 0;
          for (let i = 0; i < d.length; i += 4) {
            const v = d[i] + d[i + 1] + d[i + 2];
            m += v;
            m2 += v * v;
          }
          const n = d.length / 4;
          if (m2 / n - (m / n) ** 2 > 50) {
            w.__firstNonBlank = performance.now();
            return;
          }
        }
        requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    });
    await page.goto(URL);
    await page.waitForFunction(
      () => (window as unknown as { __firstNonBlank?: number }).__firstNonBlank !== undefined,
      undefined,
      { timeout: 5000 },
    );
    const t = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      return {
        // Hydration (module scripts) starts once the document is parsed: domInteractive.
        hydration: nav.domInteractive,
        firstNonBlank: (window as unknown as { __firstNonBlank: number }).__firstNonBlank,
      };
    });
    expect(t.firstNonBlank - t.hydration).toBeLessThan(500);
    expect(await mapVariance(page)).toBeGreaterThan(50);
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });

  test('canvas has role="img" and a label; caption and link are exact', async ({ page }) => {
    await page.goto(URL);
    const map = page.locator('[data-hero-map]');
    await expect(map).toHaveAttribute('role', 'img');
    expect((await map.getAttribute('aria-label'))?.length).toBeGreaterThan(20);
    const cap = page.locator('.hero__caption');
    await expect(cap.getByRole('heading', { name: 'Keyboard controls' })).toBeVisible();
    await expect(page.locator('[data-hero]')).toHaveAttribute('aria-describedby', 'hero-keys');
    await expect(cap).toContainText(RISING_CAPTION);
    await expect(
      cap.getByRole('link', { name: 'Explore the Colorado River Basin →' }),
    ).toHaveAttribute('href', '/rising-water/');
  });

  test('same seed gives the same terrain and barcode', async ({ page }) => {
    const grab = async () => {
      await page.goto(URL);
      await waitForHero(page);
      return page.evaluate(() => {
        const h = document.querySelector<HTMLElement>('[data-hero]')!.__hero!;
        return JSON.stringify(h.drawnRows.map((b) => [b.birthCell, b.deathCell, b.birth, b.death]));
      });
    };
    expect(await grab()).toBe(await grab());
  });

  for (const { seed, width, height } of [
    { seed: 42, width: 1280, height: 800 },
    { seed: 25, width: 375, height: 812 },
  ]) {
    test(`first frame has several lakes for seed ${seed} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.addInitScript(() => {
        const observer = new MutationObserver(() => {
          const root = document.querySelector<HTMLElement>('[data-hero]');
          const h = root?.__hero;
          if (!root || !h) return;
          // The controller paints synchronously. Observe its state mutation before rAF can
          // advance the water, rather than checking after navigation has settled.
          const level = h.level();
          const meaningful = h.drawnRows.filter((b) => b.birth + 15 <= level && level < b.death);
          root.dataset.testFirstFrame = JSON.stringify({
            frames: h.frames,
            progress: h.progress,
            lakes: h.lakeCount,
            meaningful: meaningful.length,
          });
          observer.disconnect();
        });
        observer.observe(document, {
          attributes: true,
          attributeFilter: ['data-state'],
          subtree: true,
        });
      });
      const start = async () => {
        await page.goto(`${TERRAIN}?seed=${seed}`);
        const root = page.locator('[data-hero]');
        await expect(root).toHaveAttribute('data-test-first-frame', /.+/);
        return JSON.parse((await root.getAttribute('data-test-first-frame'))!) as {
          frames: number;
          progress: number;
          lakes: number;
          meaningful: number;
        };
      };
      const first = await start();
      expect(first.frames).toBe(1);
      expect(first.progress).toBeGreaterThan(0);
      expect(first.progress).toBeLessThan(1);
      expect(first.lakes).toBeGreaterThanOrEqual(3);
      expect(first.meaningful).toBeGreaterThanOrEqual(seed === 25 ? 3 : 2);
      expect(await start()).toEqual(first);
    });
  }
});

test.describe('controls', () => {
  test('mouse: Play/Pause and New terrain buttons', async ({ page }) => {
    await page.goto(URL);
    await waitForHero(page);
    const bar = page.locator('.hero__bar');
    expect((await heroState(page)).state).toBe('playing');
    await bar.getByRole('button', { name: 'Pause', exact: true }).click();
    expect((await heroState(page)).state).toBe('paused');
    await expect(bar.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    const before = (await heroState(page)).seed;
    await bar.getByRole('button', { name: 'New terrain', exact: true }).click();
    expect((await heroState(page)).seed).not.toBe(before);
  });

  test('mouse: hovering a bar highlights its lake (readout names the lake)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);
    await waitForHero(page);
    await page.evaluate(() =>
      document.querySelector<HTMLElement>('[data-hero]')!.__hero!.scrubTo(1),
    );
    const box = (await page.locator('[data-hero-strip]').boundingBox())!;
    await page.mouse.move(box.x + 40, box.y + 10);
    await expect(page.locator('[data-hero-readout]')).toContainText(/^Lake \d+ · born/);
    const map = (await page.locator('[data-hero-map]').boundingBox())!;
    await page.mouse.move(map.x + map.width / 2, map.y + map.height / 2);
    await expect(page.locator('[data-hero-readout]')).toContainText(/^Height \d+\u00a0m · /);
  });

  test('mouse: the hovered lake highlights its bar, including after a merge', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);
    await waitForHero(page);
    // Find a drawn lake that will merge (the essential lake is row 0), then hover it.
    const target = await page.evaluate(() => {
      const h = document.querySelector<HTMLElement>('[data-hero]')!.__hero!;
      h.scrubTo(0.2);
      const { W, H } = h.grid;
      for (let i = 0; i < W * H; i++) {
        const k = h.lakeRowAt(i);
        if (k > 0) return { fx: ((i % W) + 0.5) / W, fy: (Math.floor(i / W) + 0.5) / H, k };
      }
      return null;
    });
    expect(target).not.toBeNull();
    const map = (await page.locator('[data-hero-map]').boundingBox())!;
    await page.mouse.move(map.x + target!.fx * map.width, map.y + target!.fy * map.height);
    await expect
      .poll(() =>
        page.evaluate(
          () => document.querySelector<HTMLElement>('[data-hero]')!.__hero!.highlightedRow,
        ),
      )
      .toBe(target!.k);
    await page.evaluate(() =>
      document.querySelector<HTMLElement>('[data-hero]')!.__hero!.scrubTo(1),
    );
    await expect
      .poll(() =>
        page.evaluate(
          () => document.querySelector<HTMLElement>('[data-hero]')!.__hero!.highlightedRow,
        ),
      )
      .toBe(0);
    await page.mouse.move(map.x - 20, map.y - 20);
    await expect
      .poll(() =>
        page.evaluate(
          () => document.querySelector<HTMLElement>('[data-hero]')!.__hero!.highlightedRow,
        ),
      )
      .toBe(-1);
  });

  test('keyboard: Space, arrows and N act only when the hero is focused', async ({ page }) => {
    await page.goto(URL);
    await waitForHero(page);
    await noSmoothScroll(page);
    const hero = page.locator('[data-hero]');
    await page.evaluate(() => document.fonts.ready);
    await hero.focus();
    // Browsers can scroll to reveal the entire focus ring. Only subsequent
    // keyboard shortcuts are expected to leave the page in place.
    await animationsSettled(page, '[data-hero]');
    const focusedY = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('Space');
    expect((await heroState(page)).state).toBe('paused');
    const p0 = (await heroState(page)).progress;
    await page.keyboard.press('ArrowRight');
    expect((await heroState(page)).progress).toBeGreaterThan(p0);
    await page.keyboard.press('ArrowLeft');
    expect((await heroState(page)).progress).toBeCloseTo(p0, 6);
    const seed = (await heroState(page)).seed;
    await page.keyboard.press('n');
    expect((await heroState(page)).seed).not.toBe(seed);
    await animationsSettled(page, '[data-hero]');
    expect(await page.evaluate(() => window.scrollY)).toBe(focusedY);
    await page.keyboard.press('Space');
    expect((await heroState(page)).state).toBe('playing');
    // The summary for screen readers updates on pause.
    await page.keyboard.press('Space');
    await expect(page.locator('[data-hero-summary]')).toContainText('Paused.');

    // Typing in a form control must not trigger hero shortcuts.
    await page.getByRole('button', { name: 'Art settings', exact: true }).click();
    const seedInput = page.locator('#hero-seed');
    const s1 = (await heroState(page)).seed;
    await seedInput.focus();
    await page.keyboard.press('n');
    await page.keyboard.press('Space');
    expect((await heroState(page)).seed).toBe(s1);
    expect((await heroState(page)).state).toBe('paused');
  });

  test('touch: tap Play and tap a bar', async ({ browser }) => {
    const ctx = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    const page = await ctx.newPage();
    await page.goto(URL);
    await waitForHero(page);
    await page.locator('.hero__bar [data-hero-play]').tap();
    expect((await heroState(page)).state).toBe('paused');
    await page.evaluate(() =>
      document.querySelector<HTMLElement>('[data-hero]')!.__hero!.scrubTo(1),
    );
    const box = (await page.locator('[data-hero-strip]').boundingBox())!;
    await page.touchscreen.tap(box.x + 30, box.y + 10);
    await expect(page.locator('[data-hero-readout]')).toContainText(/^Lake \d+ · born/);
    await ctx.close();
  });

  // F28c plan 09 (DECISIONS #91): iOS Safari zooms into fields under 16 px on focus. Touch
  // devices (pointer: coarse) get 16 px; a mouse keeps the 14 px look.
  test('touch: hero fields are at least 16px (no iOS focus zoom) (F28)', async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    await page.goto(TERRAIN);
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    for (const sel of ['#hero-view', '#hero-seed']) {
      const px = await page.$eval(sel, (e) => parseFloat(getComputedStyle(e).fontSize));
      expect(px, sel).toBeGreaterThanOrEqual(16);
    }
    await ctx.close();
  });

  test('desktop: hero fields keep their 14px size (F28)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(TERRAIN);
    for (const sel of ['#hero-view', '#hero-seed']) {
      const px = await page.$eval(sel, (e) => parseFloat(getComputedStyle(e).fontSize));
      expect(px, sel).toBe(14);
    }
  });

  test('settings live in the F1 panel and drive the hero', async ({ page }) => {
    await page.goto(URL);
    await waitForHero(page);
    await page.getByRole('button', { name: 'Art settings', exact: true }).click();
    const panel = page.locator('#settings-panel');
    await expect(panel).toBeVisible();
    for (const g of ['Terrain', 'Water', 'Barcode', 'Color']) {
      await expect(panel.getByRole('group', { name: g, exact: true })).toBeVisible();
    }
    await panel.locator('#hero-seed').fill('777');
    await panel.locator('#hero-seed').press('Enter');
    expect((await heroState(page)).seed).toBe('777');
    await panel.getByRole('button', { name: /^(Play|Pause)$/ }).click();
    const st = (await heroState(page)).state;
    await panel.getByRole('button', { name: /^(Play|Pause)$/ }).click();
    expect((await heroState(page)).state).not.toBe(st);
    await panel.locator('#hero-level').fill('50');
    await expect.poll(async () => (await heroState(page)).progress).toBeCloseTo(0.5, 3);
    expect((await heroState(page)).state).toBe('paused');
    const rows = () =>
      page.evaluate(
        () => document.querySelector<HTMLElement>('[data-hero]')!.__hero!.drawnRows.length,
      );
    await panel.locator('#hero-max-bars').fill('5');
    expect(await rows()).toBeLessThanOrEqual(5);
    await panel.locator('#hero-view').selectOption('diagram');
    await panel.locator('#hero-palette').selectOption('mono');
    await panel.locator('#hero-color-by').selectOption('depth');
    // Reset changes both terrain and visibility in one controller update.
    const roughness = panel.locator('#hero-roughness');
    const defaultRoughness = await roughness.inputValue();
    await roughness.fill('0.75');
    const showBarcode = panel.locator('#hero-show-barcode');
    await showBarcode.uncheck();
    await expect(page.locator('[data-hero-strip-box]')).toBeHidden();
    await panel.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(roughness).toHaveValue(defaultRoughness);
    await expect(showBarcode).toBeChecked();
    await expect(panel.locator('#hero-view')).toHaveValue('barcode');
    const strip = page.locator('[data-hero-strip]');
    await expect(strip).toBeVisible();
    const hasBitmap = await strip.evaluate(
      (el) => el instanceof HTMLCanvasElement && el.width > 1 && el.height > 1,
    );
    expect(hasBitmap).toBe(true);
    expect((await heroState(page)).seed).toBe('777');
  });
});

test('islands barcode shares the strip and supports keyboard inspection', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL);
  await waitForHero(page);
  const strip = page.locator('[data-hero-strip]');
  const originalHeight = await strip.evaluate((el) => el.getBoundingClientRect().height);
  await expect(strip).toHaveAttribute('aria-label', /^Barcode:/);

  await page.getByRole('button', { name: 'Art settings', exact: true }).click();
  const panel = page.locator('#settings-panel');
  const view = panel.getByLabel('View', { exact: true });
  await view.selectOption('islands');
  await panel.locator('#hero-min-persistence').fill('0');
  await panel.locator('#hero-max-bars').fill('5');
  await expect(panel.locator('[data-hero-islands-copy]')).toBeVisible();
  await expect(strip).toHaveAttribute('aria-label', 'Islands barcode');
  await expect(strip).toHaveAttribute('aria-describedby', 'hero-islands-explainer');
  expect(await strip.evaluate((el) => el.getBoundingClientRect().height)).toBe(originalHeight);
  const shown = await page.evaluate(() =>
    document.querySelector<HTMLElement>('[data-hero]')!.__hero!.drawnIslandRows.map((bar) => ({
      birth: bar.birth,
      death: bar.death,
    })),
  );
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.length).toBeLessThanOrEqual(5);
  expect(shown.every((bar) => bar.death > bar.birth)).toBe(true);

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  const hero = page.locator('[data-hero]');
  await hero.focus();
  await hero.press('End');
  await expect(page.locator('[data-hero-summary]')).toContainText(
    `0 islands are present. The islands barcode shows ${shown.length} of ${shown.length} bars so far.`,
  );
  await hero.press('ArrowDown');
  await expect(page.locator('[data-hero-readout]')).toContainText(
    `Island · appears at ${Math.round(shown[0].birth)}\u00a0m · goes underwater at ${Math.round(shown[0].death)}\u00a0m`,
  );
  await hero.press('Escape');
  await expect(page.locator('[data-hero-readout]')).toContainText('0 islands');

  await page.getByRole('button', { name: 'Art settings', exact: true }).click();
  await view.selectOption('diagram');
  await expect(panel.locator('[data-hero-islands-copy]')).toBeHidden();
  await expect(strip).toHaveAttribute('aria-label', /^Persistence diagram:/);
  await view.selectOption('barcode');
  await expect(strip).toHaveAttribute('aria-label', /^Barcode:/);
});

test('terrain caption and keyboard guide follow the visible view with the drawer open and closed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL);
  await waitForHero(page);
  const caption = page.locator('[data-hero-caption]');
  const hint = page.locator('[data-hero-select]');
  const link = page.locator('.hero__caption').getByRole('link');
  const islands =
    'An island appears when rising water cuts a hill off from land connected to the edge of the grid. A new island can also form when water splits an existing island in two. An island disappears when its last dry cell goes underwater.';
  const islandBars = `${islands} Each bar spans the water levels where one island appears and disappears.`;
  const settings = page.getByRole('button', { name: 'Art settings', exact: true });
  const panel = page.locator('#settings-panel');
  const view = panel.getByLabel('View', { exact: true });
  const show = panel.getByLabel('Show barcode', { exact: true });
  const note = panel.locator('[data-hero-islands-copy]');
  const lakes =
    'Water rises over a random landscape. Lakes form in the valleys, and when two meet, the older one carries on.';
  await expect(caption).toHaveText(RISING_CAPTION);
  for (const [mode, visible, text, action] of [
    ['diagram', true, /dot.*persistence diagram.*ring/i, 'Select a dot'],
    ['diagram', false, lakes, 'Select a lake'],
    ['barcode', false, lakes, 'Select a lake'],
    ['barcode', true, RISING_CAPTION, 'Select a lake bar'],
    ['islands', true, islandBars, 'Select an island bar'],
    ['islands', false, islands, 'Select an island'],
  ] as const) {
    await settings.click();
    await view.selectOption(mode);
    await show.setChecked(visible);
    await expect(caption).toHaveText(text);
    await expect(hint).toHaveText(action);
    if (mode === 'islands') {
      await expect(note).toBeVisible();
      await expect(note).toHaveText(text);
    } else await expect(note).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(caption).toBeVisible();
    await expect(caption).toHaveText(text);
    await expect(hint).toBeVisible();
    await expect(hint).toHaveText(action);
    await expect(page.locator('[data-hero-strip]')).toBeVisible({ visible });
  }
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', /\/rising-water\/$/);
  const hero = page.locator('[data-hero]');
  await hero.press('End');
  await hero.press('ArrowDown');
  await expect(page.locator('[data-hero-summary]')).toContainText('Selected island');
  await expect(page.locator('[data-hero-readout]')).toContainText('Island');
  await settings.click();
  await show.check();
  await expect(caption).toHaveText(islandBars);
  await expect(note).toHaveText(islandBars);
  await view.selectOption('diagram');
  await expect(caption).toContainText('persistence diagram');
  await expect(hint).toHaveText('Select a dot');
  await view.selectOption('islands');
  await show.uncheck();
  await panel.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(view).toHaveValue('barcode');
  await expect(show).toBeChecked();
  await expect(caption).toHaveText(RISING_CAPTION);
  await expect(hint).toHaveText('Select a lake bar');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(caption).toHaveText(RISING_CAPTION);
  await expect(hint).toHaveText('Select a lake bar');
});

test.describe('readout', () => {
  test('matches the true level and lake count after rapid ← presses', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);
    await waitForHero(page);
    await noSmoothScroll(page);
    const hero = page.locator('[data-hero]');
    await hero.focus();
    await page.keyboard.press('End');
    for (let i = 0; i < 13; i++) {
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(33);
    }
    expect((await heroState(page)).state).toBe('paused');
    const want = await expectedLevelReadout(page);
    await expect.poll(() => readout(page), { timeout: 1000 }).toBe(want);
    // And it stays correct (no stale trailing update overwrites it).
    await page.waitForTimeout(400);
    expect(await readout(page)).toBe(want);
  });

  test('matches the truth after dragging the level slider', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);
    await waitForHero(page);
    await page.getByRole('button', { name: 'Art settings', exact: true }).click();
    await animationsSettled(page, '#settings-panel');
    const slider = page.locator('#hero-level');
    await slider.scrollIntoViewIfNeeded();
    const box = (await slider.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.9, y);
    await page.mouse.down();
    for (let i = 0; i <= 12; i++) {
      await page.mouse.move(box.x + box.width * (0.9 - (0.6 * i) / 12), y);
      await page.waitForTimeout(16);
    }
    await page.mouse.up();
    const p = (await heroState(page)).progress;
    expect(p).toBeGreaterThan(0.2);
    expect(p).toBeLessThan(0.4);
    const want = await expectedLevelReadout(page);
    await expect.poll(() => readout(page), { timeout: 1000 }).toBe(want);
    await page.waitForTimeout(400);
    expect(await readout(page)).toBe(want);
  });

  test('reduced-motion static frame has a correct, non-empty readout', async ({ browser }) => {
    for (const width of [375, 1280]) {
      const ctx = await browser.newContext({
        reducedMotion: 'reduce',
        viewport: { width, height: 800 },
      });
      const page = await ctx.newPage();
      await page.goto(URL);
      await waitForHero(page);
      const want = await expectedLevelReadout(page);
      expect(want).toMatch(/^Level 450\u00a0m · /);
      await expect.poll(() => readout(page), { timeout: 1000 }).toBe(want);
      await page.waitForTimeout(1000);
      expect(await readout(page)).toBe(want);
      await ctx.close();
    }
  });

  for (const width of [375, 768, 1280]) {
    test(`bar highlight readout is not clipped at ${width}px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true });
      const page = await ctx.newPage();
      await page.goto(URL);
      await waitForHero(page);
      await page.evaluate(() =>
        document.querySelector<HTMLElement>('[data-hero]')!.__hero!.scrubTo(0.62),
      );
      const before = (await page.locator('.hero__bar').boundingBox())!.height;
      // Pick the longest-text case: a finite bar ("… spills into Lake N at … · persistence …").
      await page.locator('[data-hero]').focus();
      let text = '';
      for (let i = 0; i < 12 && !text.includes('spills into'); i++) {
        await page.keyboard.press('ArrowDown');
        text = await readout(page);
      }
      expect(text).toMatch(/^Lake \d+ · born .* · persistence \d+\u00a0m$/);
      const fit = await page.locator('[data-hero-readout]').evaluate((el) => ({
        sw: el.scrollWidth,
        cw: el.clientWidth,
        sh: el.scrollHeight,
        ch: el.clientHeight,
      }));
      expect(fit.sw).toBeLessThanOrEqual(fit.cw);
      expect(fit.sh).toBeLessThanOrEqual(fit.ch);
      // Reserved height: highlighting doesn't change the control row's height.
      expect((await page.locator('.hero__bar').boundingBox())!.height).toBe(before);
      await ctx.close();
    });
  }
});

test.describe('motion and pausing', () => {
  // F28c plan 12 (DECISIONS #90): the readout is per-frame-derived text, so it changes as plain
  // text at once. A CSS/WAAPI animation or any child element (e.g. <number-flow>) fails here.
  test('the readout updates as plain text with no animation during play (F28)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);
    await waitForHero(page);
    expect((await heroState(page)).state).toBe('playing');
    const r = await page.locator('[data-hero-readout]').evaluate(async (el) => {
      let writes = 0;
      let anims = 0;
      const seen = new Set<string>([el.textContent ?? '']);
      const mo = new MutationObserver(() => {
        writes++;
        seen.add(el.textContent ?? '');
        anims += el.getAnimations({ subtree: true }).length;
      });
      mo.observe(el, { childList: true, characterData: true, subtree: true });
      await new Promise((res) => setTimeout(res, 1500));
      mo.disconnect();
      return {
        writes,
        distinct: seen.size,
        anims: anims + el.getAnimations({ subtree: true }).length,
        children: el.children.length,
      };
    });
    expect(r.writes).toBeGreaterThan(0); // it kept updating while playing
    expect(r.distinct).toBeGreaterThan(1);
    expect(r.anims).toBe(0); // no CSS or WAAPI animation on the readout
    expect(r.children).toBe(0); // plain text: no custom element or wrapper inside it
  });

  test('reduced motion: no autoplay, static frame at ~45 %, Play button', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(URL);
    await waitForHero(page);
    await framesSettled(page, async () => (await heroState(page)).frames);
    const a = await heroState(page);
    expect(a.state).toBe('paused');
    expect(a.running).toBe('false');
    expect(a.progress).toBeCloseTo(0.45, 6);
    await page.waitForTimeout(800);
    const b = await heroState(page);
    expect(b.running).toBe('false');
    expect(b.frames - a.frames).toBeLessThanOrEqual(2);
    expect(b.progress).toBeCloseTo(0.45, 6);
    expect(await mapVariance(page)).toBeGreaterThan(50);
    await expect(
      page.locator('.hero__bar').getByRole('button', { name: 'Play', exact: true }),
    ).toBeVisible();
    await ctx.close();
  });

  test('pauses when off-screen and resumes when back', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);
    await waitForHero(page);
    await noSmoothScroll(page);
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
    // The dedicated terrain page fits on a laptop. Add scroll room only for this check.
    await page.evaluate(() => {
      document.querySelector('main')!.style.paddingBottom = '110vh';
      window.scrollTo(0, document.body.scrollHeight);
    });
    await expect(page.locator('[data-hero]')).not.toBeInViewport();
    await expect.poll(async () => (await heroState(page)).running).toBe('false');
    const f0 = (await heroState(page)).frames;
    await page.waitForTimeout(600);
    expect((await heroState(page)).frames).toBe(f0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
  });

  test('pauses in a hidden tab', async ({ page }) => {
    await page.goto(URL);
    await waitForHero(page);
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
    const setVis = (v: string) =>
      page.evaluate((vis) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => vis });
        document.dispatchEvent(new Event('visibilitychange'));
      }, v);
    await setVis('hidden');
    await expect.poll(async () => (await heroState(page)).running).toBe('false');
    const f0 = (await heroState(page)).frames;
    await page.waitForTimeout(400);
    expect((await heroState(page)).frames).toBe(f0);
    await setVis('visible');
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
  });

  test('p95 frame time ≤ 22 ms during play at 1280×800', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);
    await waitForHero(page);
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
    await page.waitForTimeout(500);
    const deltas = await page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const d: number[] = [];
          let last = performance.now();
          const f = (t: number) => {
            d.push(t - last);
            last = t;
            if (d.length < 240) requestAnimationFrame(f);
            else resolve(d);
          };
          requestAnimationFrame(f);
        }),
    );
    expect((await heroState(page)).state).toBe('playing');
    const sorted = deltas.slice(1).sort((a, b) => a - b);
    const p95 = sorted[Math.floor(0.95 * (sorted.length - 1))];
    expect(p95).toBeLessThanOrEqual(22);
  });
});

test.describe('lifecycle', () => {
  test('destroy() clears every pending timer: no callback runs afterwards', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);
    await waitForHero(page);
    const r = await page.evaluate(async () => {
      const root = document.querySelector<HTMLElement>('[data-hero]')!;
      const h = root.__hero!;
      const readoutEl = root.querySelector<HTMLElement>('[data-hero-readout]')!;
      const summaryEl = root.querySelector<HTMLElement>('[data-hero-summary]')!;
      const raf = () => new Promise<void>((res) => requestAnimationFrame(() => res()));
      // While playing (so the readout's trailing timer is usually pending): the summary debounce
      // (300 ms, from a view change), then the resize-settle timer (200 ms, from a size change).
      h.setPlaying(true);
      await raf();
      await raf();
      h.update({ view: 'diagram' });
      root.style.setProperty('max-width', '24rem');
      await raf();
      await raf();
      const before = h.pendingTimers;
      const grid = h.grid;
      h.destroy();
      const after = h.pendingTimers;
      // Sentinels: any summary, readout or rebuild callback would overwrite or change these.
      readoutEl.textContent = 'sentinel-readout';
      summaryEl.textContent = 'sentinel-summary';
      const frames = h.frames;
      await new Promise((res) => setTimeout(res, 700));
      return {
        before,
        after,
        readout: readoutEl.textContent,
        summary: summaryEl.textContent,
        framesDelta: h.frames - frames,
        gridSame: h.grid.W === grid.W && h.grid.H === grid.H,
        running: root.dataset.running,
      };
    });
    expect(r.before).toBeGreaterThanOrEqual(2);
    expect(r.after).toBe(0);
    expect(r.readout).toBe('sentinel-readout');
    expect(r.summary).toBe('sentinel-summary');
    expect(r.framesDelta).toBe(0);
    expect(r.gridSame).toBe(true);
    expect(r.running).toBe('false');
  });
});

test.describe('accessibility', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`axe: 0 serious/critical on ${TERRAIN} (${colorScheme}), settings closed and open`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({ colorScheme });
      const page = await ctx.newPage();
      await page.goto(URL);
      await waitForHero(page);
      const check = async (label: string) => {
        const r = await new AxeBuilder({ page }).analyze();
        const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(
          bad.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target).join(', ')}`),
        ).toEqual([]);
      };
      await check('closed');
      await page.getByRole('button', { name: 'Art settings', exact: true }).click();
      await expect(page.locator('#settings-panel')).toBeVisible();
      await animationsSettled(page, '#settings-panel');
      await check('open');
      await ctx.close();
    });
  }
});

const heroPlay = (page: Page) => page.locator('.hero__bar [data-hero-play]');

test.describe('F26 playback and accessibility', () => {
  test('QA-04: turning on reduced motion mid-play pauses; Play still works', async ({ page }) => {
    await page.goto(URL);
    await waitForHero(page);
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(async () => (await heroState(page)).state).toBe('paused');
    await expect(heroPlay(page)).toHaveText('Play');
    await framesSettled(page, async () => (await heroState(page)).frames);
    const a = await heroState(page);
    await page.waitForTimeout(600);
    const b = await heroState(page);
    expect(b.frames).toBe(a.frames);
    expect(b.progress).toBe(a.progress);
    // Explicit Play opts in.
    await heroPlay(page).click();
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
    await expect(heroPlay(page)).toHaveText('Pause');
  });

  test('reaching the end with loop disabled pauses until explicit replay', async ({ page }) => {
    await page.goto(URL);
    await waitForHero(page);
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
    await page.evaluate(() => {
      const h = document.querySelector<HTMLElement>('[data-hero]')!.__hero!;
      h.update({ loop: false });
      h.progress = 0.995;
    });
    // Holds about 2.5 s at the top, then stops by itself.
    await expect
      .poll(async () => (await heroState(page)).state, { timeout: 10_000 })
      .toBe('paused');
    expect((await heroState(page)).progress).toBe(1);
    await heroPlay(page).click();
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
    expect((await heroState(page)).progress).toBeLessThan(1);
  });

  test('QA-09: the live summary follows playback at milestones, not every frame', async ({
    page,
  }) => {
    await page.goto(URL);
    await waitForHero(page);
    await expect.poll(async () => (await heroState(page)).running).toBe('true');
    const summary = page.locator('[data-hero-summary]');
    await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-hero]')!;
      const el = root.querySelector<HTMLElement>('[data-hero-summary]')!;
      const w = window as unknown as { __summaryChanges: string[] };
      w.__summaryChanges = [];
      new MutationObserver((recs) => {
        // One record per textContent assignment.
        for (let i = 0; i < recs.length; i++) w.__summaryChanges.push(el.textContent ?? '');
      }).observe(el, {
        childList: true,
        characterData: true,
        subtree: true,
      });
      const h = root.__hero!;
      h.update({ loop: false, speed: 3 });
      h.progress = 0.05;
    });
    // While still playing, the summary reports a level past the start.
    await expect
      .poll(
        async () => {
          const t = (await summary.textContent()) ?? '';
          const pct = Number(/(\d+(?:\.5)?)% through playback/.exec(t)?.[1] ?? -1);
          return t.startsWith('Playing.') && pct >= 25;
        },
        { timeout: 10_000 },
      )
      .toBe(true);
    // Ends with an accurate paused summary.
    await expect
      .poll(async () => (await heroState(page)).state, { timeout: 15_000 })
      .toBe('paused');
    await expect(summary).toContainText('Paused.');
    await expect(summary).toContainText('100% through playback');
    const changes = await page.evaluate(
      () => (window as unknown as { __summaryChanges: string[] }).__summaryChanges,
    );
    // A run at 3× takes ~4.4 s of frames: a handful of updates, not one per frame.
    expect(changes.length).toBeGreaterThanOrEqual(2);
    expect(changes.length).toBeLessThanOrEqual(8);
  });

  test('QA-09: keyboard and pointer selection of a bar is announced', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL);
    await waitForHero(page);
    const hero = page.locator('[data-hero]');
    const summary = page.locator('[data-hero-summary]');
    await hero.focus();
    await hero.press('End');
    await hero.press('ArrowDown');
    await hero.press('ArrowDown');
    const label = await page.evaluate(() => {
      const t = document.querySelector('[data-hero-readout]')!.textContent ?? '';
      return /^Lake (\d+)/.exec(t)?.[1] ?? '';
    });
    expect(label).not.toBe('');
    await expect(summary).toHaveText(new RegExp(`^Selected Lake ${label}: born at \\d+`));
    // Escape returns to the level summary.
    await hero.press('Escape');
    await expect(summary).toContainText('Paused.');

    // A click on a drawn bar is announced too.
    const box = (await page.locator('[data-hero-strip]').boundingBox())!;
    const r = await page.evaluate(() =>
      document.querySelector<HTMLElement>('[data-hero]')!.__hero!.barRect(0),
    );
    await page.mouse.click(box.x + r!.x + r!.w / 2, box.y + r!.y + r!.h / 2);
    await expect(summary).toHaveText(/^Selected Lake \d+: born at/);

    // Islands view: the island is announced.
    await page.evaluate(() =>
      document.querySelector<HTMLElement>('[data-hero]')!.__hero!.update({
        view: 'islands',
        minPersistence: 0,
      }),
    );
    await hero.focus();
    await hero.press('ArrowDown');
    await expect(summary).toHaveText(/^Selected island: appears at \d+/);
  });

  test('QA-14: blank barcode space does not select a distant bar', async ({ browser }) => {
    for (const touch of [false, true]) {
      const ctx = await browser.newContext({
        viewport: touch ? { width: 390, height: 950 } : { width: 1200, height: 1000 },
        hasTouch: touch,
        isMobile: touch,
        reducedMotion: 'reduce',
      });
      const page = await ctx.newPage();
      await page.goto(`${TERRAIN}?seed=123456`);
      await waitForHero(page);
      await page.evaluate(() => {
        const h = document.querySelector<HTMLElement>('[data-hero]')!.__hero!;
        h.update({ maxBars: 32 });
        h.scrubTo(1);
      });
      const strip = page.locator('[data-hero-strip]');
      await strip.scrollIntoViewIfNeeded();
      const box = (await strip.boundingBox())!;
      // A finite bar that ends well before the right edge.
      const target = await page.evaluate(() => {
        const h = document.querySelector<HTMLElement>('[data-hero]')!.__hero!;
        const w = h.stripSize.w;
        for (let k = 0; k < h.drawnRows.length; k++) {
          const r = h.barRect(k);
          if (r && Number.isFinite(h.drawnRows[k].death) && r.x + r.w < w - 80) return { k, r };
        }
        return null;
      });
      expect(target).not.toBeNull();
      const { k, r } = target!;
      const yMid = box.y + r.y + r.h / 2;
      const hl = () =>
        page.evaluate(
          () => document.querySelector<HTMLElement>('[data-hero]')!.__hero!.highlightedRow,
        );
      const act = async (x: number) =>
        touch ? page.touchscreen.tap(x, yMid) : page.mouse.move(x, yMid);
      await act(box.x + r.x + r.w / 2);
      await expect.poll(hl).toBe(k);
      // Far to the right of the bar, same row: clears (mouse) or leaves no distant pick (touch).
      await act(box.x + r.x + r.w + 60);
      await expect.poll(hl).toBe(-1);
      await act(box.x + r.x + r.w + 4); // within the small tolerance
      await expect.poll(hl).toBe(k);
      await ctx.close();
    }
  });
});

test('legacy animation links open the seeded Rising water scene and preserve their history entry', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  const modeRequests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/\/modes(?:\/|\.)/.test(request.url())) modeRequests.push(request.url());
  });
  await page.addInitScript(() => {
    history.replaceState({ shared: true, originalLength: history.length }, '');
  });
  await page.goto('/about/');
  for (const mode of ['dye', 'pond', 'rivers', 'collatz', 'unknown']) {
    const length = await page.evaluate(() => history.length);
    await page.goto(`/?mode=${mode}&seed=42&from=shared#hero-title`, { waitUntil: 'commit' });
    await expect(page).toHaveURL(`${TERRAIN}?seed=42&from=shared#hero-title`);
    await waitForHero(page);
    expect((await heroState(page)).seed).toBe('42');
    expect(await page.evaluate(() => history.length)).toBe(length + 1);
    expect(
      await page.evaluate(
        () => history.state.shared && history.state.originalLength === history.length,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
  expect(modeRequests).toEqual([]);
});

test('a shared home seed opens the same terrain and leaves one history entry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/rising-water/');
  await page.goto('/?seed=25&from=shared', { waitUntil: 'commit' });
  await expect(page).toHaveURL(`${TERRAIN}?seed=25&from=shared`);
  await waitForHero(page);
  expect((await heroState(page)).seed).toBe('25');
  await page.goBack();
  await expect(page).toHaveURL('/rising-water/');
  await page.goForward();
  await expect(page).toHaveURL(`${TERRAIN}?seed=25&from=shared`);
  await waitForHero(page);
  expect((await heroState(page)).seed).toBe('25');
});

test('seed changes and Research navigation preserve the paused terrain and history', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${TERRAIN}?from=shared`);
  await waitForHero(page);
  await expect(page).toHaveURL(`${TERRAIN}?from=shared`);
  const length = await page.evaluate(() => history.length);
  const root = page.locator('[data-hero]');
  await root.focus();
  await root.press('n');
  const chosen = await heroState(page);
  const terrain = page.url();
  const url = new globalThis.URL(terrain);
  expect(url.searchParams.get('seed')).toBe(chosen.seed);
  expect(url.searchParams.get('from')).toBe('shared');
  expect(await page.evaluate(() => history.length)).toBe(length);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Research', exact: true })
    .click();
  await expect(page).toHaveURL('/research/');
  await page.goBack();
  await expect(page).toHaveURL(terrain);
  await waitForHero(page);
  expect(await heroState(page)).toMatchObject({
    seed: chosen.seed,
    progress: chosen.progress,
    state: 'paused',
  });
  await page.goForward();
  await expect(page).toHaveURL('/research/');
});

for (const javaScriptEnabled of [true, false]) {
  test(`the two landscape links support keyboard navigation and Back (JS ${javaScriptEnabled})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/rising-water/');
    const landscapes = page.getByRole('navigation', { name: 'Landscape' });
    const colorado = landscapes.getByRole('link', { name: 'Colorado River Basin' });
    const terrain = landscapes.getByRole('link', { name: 'Generated terrain' });
    await expect(colorado).toHaveAttribute('aria-current', 'page');
    await expect(terrain).not.toHaveAttribute('aria-current');
    await terrain.press('Enter');
    await expect(page).toHaveURL(TERRAIN);
    await expect(page.locator('#hero-title')).toHaveText('Rising water');
    await expect(terrain).toHaveAttribute('aria-current', 'page');
    await expect(colorado).not.toHaveAttribute('aria-current');
    await colorado.press('Enter');
    await expect(page).toHaveURL('/rising-water/');
    await page.goBack();
    await expect(page).toHaveURL(TERRAIN);
    await page.goBack();
    await expect(page).toHaveURL('/rising-water/');
    await context.close();
  });
}

for (const fallback of ['no JavaScript', 'no canvas'] as const) {
  test(`the hero provides a static illustrated fallback with ${fallback}`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: fallback !== 'no JavaScript' });
    const page = await context.newPage();
    if (fallback === 'no canvas') {
      await page.addInitScript(() => {
        Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null });
      });
    }
    await page.goto(URL);
    const figure = page.locator('.hero__figure');
    await expect(
      figure.getByRole('img', { name: 'Still illustration of hills and water.' }),
    ).toBeVisible();
    const readout = figure.locator('[data-hero-readout]');
    await expect(readout).toBeVisible();
    await expect(readout).toHaveText(
      fallback === 'no JavaScript'
        ? 'A still picture. The animation needs JavaScript.'
        : 'A still picture. The interactive canvas is unavailable.',
      { useInnerText: true },
    );
    await expect(figure.locator('[data-hero-strip-box]')).toBeHidden();
    await expect(figure.locator('#hero-keys')).toBeHidden();
    await expect(figure.locator('[data-hero-play]')).toBeHidden();
    await expect(figure.locator('[data-hero-new]')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Art settings', exact: true })).toBeDisabled();
    expect(await figure.locator('[data-hero]').getAttribute('tabindex')).toBeNull();
    expect(await figure.locator('[data-hero]').getAttribute('aria-keyshortcuts')).toBeNull();
    await expect(figure.getByRole('link', { name: /Colorado River Basin/ })).toHaveAttribute(
      'href',
      '/rising-water/',
    );
    await context.close();
  });
}

test('focused water-level range follows playback before a keyboard step', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(URL);
  await waitForHero(page);
  await page.getByRole('button', { name: 'Art settings', exact: true }).click();
  const level = page.locator('#hero-level');
  await level.focus();
  const initial = Number(await level.inputValue());
  await expect.poll(async () => Number(await level.inputValue())).toBeGreaterThan(initial + 4);
  const current = Number(await level.inputValue());
  await level.press('ArrowRight');
  expect(await heroState(page)).toMatchObject({ state: 'paused' });
  expect((await heroState(page)).progress * 100).toBeGreaterThan(current);
});

test('paused terrain rebuilds update the counts and rewinding clears the unborn lake and its markers', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL);
  await waitForHero(page);
  const hero = page.locator('[data-hero]');
  const gridSize = () => hero.evaluate((el) => (el as HTMLElement).__hero!.grid);
  const closedGrid = await gridSize();
  await page.getByRole('button', { name: 'Art settings', exact: true }).click();
  const summary = page.locator('[data-hero-summary]');
  for (const [field, value] of [
    ['#hero-scale', '0.5'],
    ['#hero-roughness', '0.75'],
  ]) {
    await page.locator(field).fill(value);
    const n = await hero.evaluate((el) => (el as HTMLElement).__hero!.lakeCount);
    await expect(summary).toContainText(n === 1 ? '1 lake is present' : `${n} lakes are present`);
  }
  await page.keyboard.press('Escape');
  await expect.poll(gridSize).toEqual(closedGrid);
  await hero.focus();
  await hero.press('Home');
  const readout = page.locator('[data-hero-readout]');
  await expect(readout).toHaveText(await expectedLevelReadout(page));
  const map = hero.locator('canvas[data-hero-map]');
  const unselected = await map.evaluateHandle((el) => (el as HTMLCanvasElement).toDataURL());
  await hero.press('End');
  await hero.press('ArrowDown');
  await hero.press('ArrowDown');
  await expect(readout).toContainText('spills into');
  await hero.press('Home');
  await expect(readout).toHaveText(await expectedLevelReadout(page));
  expect(
    await map.evaluate(
      (el, before) => (el as HTMLCanvasElement).toDataURL() === before,
      unselected,
    ),
  ).toBe(true);
  await unselected.dispose();
});

test('the inline settings opener remains reachable at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(URL);
  await waitForHero(page);
  const settings = page.locator('.hero__bar').getByRole('button', { name: 'Animation settings' });
  await expect(settings).toBeEnabled();
  await expect(settings).toHaveCSS('min-height', '44px');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await settings.click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
});

test('the hero reserves its interactive layout before initialization', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() === 'script') await gate;
    await route.continue();
  });
  await page.goto(URL, { waitUntil: 'commit' });
  const boxes = () =>
    page.locator('.hero__figure').evaluate((figure) => {
      const origin = figure.getBoundingClientRect();
      return ['.hero__map', '.hero__strip', '.hero__bar', '.hero__caption'].map((selector) => {
        const rect = figure.querySelector(selector)!.getBoundingClientRect();
        return [rect.x - origin.x, rect.y - origin.y, rect.width, rect.height].map(Math.round);
      });
    });
  let before;
  try {
    await expect(page.locator('.hero__strip')).toHaveCSS('height', '104px');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    before = await boxes();
  } finally {
    release();
  }
  await waitForHero(page);
  expect(await boxes()).toEqual(before);
});

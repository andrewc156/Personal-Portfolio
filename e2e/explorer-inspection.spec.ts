import { expect, test } from '@playwright/test';
import { contrast, type RGB } from '../src/lib/viz/common/color.ts';
import { diagramPoint, levelToX, stripLayout } from '../src/lib/viz/explorer/strip.ts';

test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

test.beforeEach(async ({ page }) => {
  await page.goto('/rising-water/');
  await expect(page.locator('[data-explorer]')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => document.fonts.ready);
});

for (const [width, height] of [
  [1280, 800],
  [375, 812],
  [1024, 350],
]) {
  test(`cursor and readout stay together at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const stage = page.locator('[data-ex-stage]');
    await stage.focus();
    for (const key of ['Enter', 'Shift+End', 'Shift+Home', 'PageDown']) {
      await page.keyboard.press(key);
      await expect(stage).toBeFocused();
      const reading = page.locator('[data-ex-hover]');
      await expect(reading).toContainText('Cursor at column');
      await expect(reading).toBeInViewport({ ratio: 1 });
      const cell = await page.locator('[data-explorer]').evaluate((root: HTMLElement) => {
        const { cursor, geo, els } = root.__explorer!;
        const box = els.map.getBoundingClientRect();
        const row = Math.floor(cursor / geo.W);
        const y =
          box.top +
          (box.height * (row * geo.block + Math.min((row + 1) * geo.block, geo.nativeH))) /
            (2 * geo.nativeH);
        return {
          cursor,
          last: geo.W * geo.H - 1,
          y,
          readout: els.hover.getBoundingClientRect().top,
        };
      });
      if (key === 'Shift+End') expect(cell.cursor).toBe(cell.last);
      if (key === 'Shift+Home') expect(cell.cursor).toBe(0);
      expect(cell.y).toBeGreaterThan(0);
      expect(cell.y).toBeLessThan(cell.readout);
    }
  });
}

test('the stationary cursor announces the current water, units and basin only at rest', async ({
  page,
}) => {
  const stage = page.locator('[data-ex-stage]');
  const slider = page.locator('#ex-level');
  const live = page.locator('[data-ex-cell-live]');
  const hover = page.locator('[data-ex-hover]');
  const synced = async (text: string) => {
    await expect(hover).toContainText(text);
    await expect(live).toContainText(await hover.innerText());
  };
  await stage.press('Home');
  await stage.press('Enter');
  await synced('dry');
  await slider.press('End');
  await synced('under water');
  await page.locator('[data-ex-units=ft]').click();
  await synced('ft (');
  await page.locator('#ex-basin').check();
  await synced('basin mask');
  await slider.press('Home');
  await synced('dry');
  await page.locator('[data-explorer]').evaluate((el: HTMLElement) => {
    const ex = el.__explorer!;
    ex.scrubTo(ex.scale.progressAt(ex.heights[ex.cursor], ex.settings.pacing) - 0.015);
  });
  await live.evaluate((el) => {
    const observer = new MutationObserver(() => {
      if (el.textContent) el.setAttribute('data-announced', 'true');
    });
    observer.observe(el, { childList: true, subtree: true });
  });
  await page.locator('[data-ex-play]').click();
  await expect(hover).toContainText('under water');
  await expect(live).toBeEmpty();
  await expect(live).not.toHaveAttribute('data-announced', 'true');
  await page.locator('[data-ex-play]').click();
  await synced('under water');
  const paused = await live.innerText();
  await page.locator('[data-ex-map]').hover({ position: { x: 30, y: 30 } });
  await expect(hover).not.toHaveText(paused);
  await expect(live).toHaveText(paused);
});

test.describe('touch inspection', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });
  test('pen hover previews silently and only a completed tap replaces the pin', async ({
    page,
  }) => {
    const map = page.locator('[data-ex-map]');
    const hover = page.locator('[data-ex-hover]');
    const live = page.locator('[data-ex-cell-live]');
    await map.tap();
    await expect(hover).toContainText('Elevation');
    const pinned = await hover.innerText();
    await expect(live).toHaveText(pinned);
    const box = (await map.boundingBox())!;
    const pen = {
      pointerType: 'pen',
      pointerId: 8,
      isPrimary: true,
      clientX: box.x + box.width / 3,
      clientY: box.y + box.height / 3,
    };
    await map.dispatchEvent('pointermove', { ...pen, buttons: 0 });
    await expect(hover).toContainText('Elevation');
    await expect(hover).not.toHaveText(pinned);
    const preview = await hover.innerText();
    await expect(live).toHaveText(pinned);
    await map.dispatchEvent('pointerleave', pen);
    await expect(hover).toHaveText(pinned);

    await map.dispatchEvent('pointerdown', { ...pen, buttons: 1 });
    await map.dispatchEvent('pointermove', { ...pen, buttons: 1 });
    await map.dispatchEvent('pointercancel', pen);
    await expect(hover).toHaveText(pinned);
    await expect(live).toHaveText(pinned);

    await map.dispatchEvent('pointerdown', { ...pen, buttons: 1 });
    await map.dispatchEvent('pointerup', { ...pen, button: 0 });
    await map.dispatchEvent('pointerleave', pen);
    await expect(hover).toHaveText(preview);
    await expect(live).toHaveText(preview);
  });

  test('keyboard changes keep the tapped reading until an outside click', async ({ page }) => {
    const hover = page.locator('[data-ex-hover]');
    const live = page.locator('[data-ex-cell-live]');
    await page.locator('[data-ex-map]').tap();
    await expect(hover).toContainText('Elevation');
    const pinned = await hover.innerText();
    await expect(live).toHaveText(pinned);
    await page.locator('[data-ex-units=ft]').press('Enter');
    await expect(hover).toContainText('ft (');
    await expect(live).toHaveText(await hover.innerText());
    await page.locator('[data-ex-units=m]').press('Space');
    await expect(hover).toHaveText(pinned);
    await expect(live).toHaveText(pinned);
    await page.locator('h1').click();
    await expect(hover).toContainText('Point or tap');
    await expect(live).toBeEmpty();
  });

  test('swiping on or off the map leaves the tapped cell and announcement alone', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch scrolling uses the Chromium input protocol.');
    const session = await page.context().newCDPSession(page);
    const map = page.locator('[data-ex-map]');
    const live = page.locator('[data-ex-cell-live]');
    const hover = page.locator('[data-ex-hover]');
    await map.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const box = (await map.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 3, box.y + box.height / 3);
    await expect(hover).toContainText('Elevation');
    const pinned = await hover.innerText();
    await expect(live).toHaveText(pinned);
    for (const x of [box.x + box.width * 0.75, box.x / 2]) {
      const start = await page.evaluate(() => scrollY);
      const y = box.height * 0.7;
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y - 90 }],
      });
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start);
      await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await expect(hover).toHaveText(pinned);
      await expect(live).toHaveText(pinned);
    }
    await map.tap();
    await expect(hover).not.toHaveText(pinned);
    await page.locator('h1').tap();
    await expect(live).toBeEmpty();
    await expect(hover).toContainText('Point or tap');
  });
});

test.describe('precise strip selection', () => {
  test.use({ deviceScaleFactor: 2, hasTouch: true });
  test('a rounded click would miss Lake 3 or select a neighbour of Lake 10', async ({ page }) => {
    await page.locator('#ex-topn').press('End');
    await page.locator('#ex-minp').press('Home');
    await page.locator('#ex-level').press('End');
    await page.locator('[data-ex-stage]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const root = page.locator('[data-explorer]');
    const strip = page.locator('[data-ex-strip]');
    for (const rank of [3, 10]) {
      const row = await root.evaluate((el: HTMLElement, rank) => {
        const e = el.__explorer!;
        const b = e.index.ranked[rank - 1];
        return {
          count: e.rows.length,
          cell: b.birthCell,
          y: e.rowCenterCss(e.rows.indexOf(b)),
          mid: (b.birth + b.death) / 2,
          min: e.scale.minH,
          max: e.scale.maxH,
        };
      }, rank);
      expect(row.count).toBe(600);
      const box = (await strip.boundingBox())!;
      const x =
        box.x + levelToX(row.mid, row.min, row.max, stripLayout(box.width, box.height, 2)) / 2;
      const y = box.y + row.y;
      await page.mouse.move(x, y);
      await expect(strip).toHaveCSS('cursor', 'pointer');
      await page.mouse.click(x, y);
      await expect(root).toHaveAttribute('data-selected', String(row.cell));
    }
    await page.locator('[data-ex-stage]').press('ArrowDown');
    await expect(page.locator('[data-ex-card-title]')).not.toHaveText(/^Lake\s10 ·/);
  });

  test('a cancelled press leaves the diagram alone and a tap selects its final dot', async ({
    page,
  }) => {
    await page.locator('[data-ex-view=diagram]').click();
    const strip = page.locator('[data-ex-strip]');
    await strip.scrollIntoViewIfNeeded();
    const root = page.locator('[data-explorer]');
    const { bar, min, max } = await root.evaluate((el: HTMLElement) => {
      const e = el.__explorer!;
      return { bar: e.index.ranked[0], min: e.scale.minH, max: e.scale.maxH };
    });
    const box = (await strip.boundingBox())!;
    const [x, y] = diagramPoint(
      bar,
      bar.death,
      min,
      max,
      stripLayout(box.width, box.height, 2),
      new Float64Array(2),
    );
    const point = {
      clientX: box.x + x / 2,
      clientY: box.y + y / 2,
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 8,
    };
    await strip.dispatchEvent('pointerdown', point);
    await strip.dispatchEvent('pointercancel', point);
    await expect(page.locator('[data-ex-card-title]')).toHaveText('No lake selected');
    await page.touchscreen.tap(point.clientX, point.clientY);
    await expect(root).toHaveAttribute('data-selected', String(bar.birthCell));
  });
});

for (const width of [375, 1280]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`future barcode pixels meet 3:1 contrast in ${colorScheme} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 812 });
      await page.emulateMedia({ colorScheme });
      for (const progress of [0, 0.45]) {
        const { samples, background } = await page
          .locator('[data-explorer]')
          .evaluate(async (root: HTMLElement, progress) => {
            const ex = root.__explorer!;
            ex.scrubTo(progress);
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
            const { strip } = ex.els;
            const panel = document.createElement('canvas');
            panel.width = strip.width;
            panel.height = strip.height;
            const ctx = panel.getContext('2d')!;
            ctx.fillStyle = getComputedStyle(strip.parentElement!).backgroundColor;
            ctx.fillRect(0, 0, panel.width, panel.height);
            ctx.drawImage(strip, 0, 0);
            const pixel = (x: number, y: number): RGB => {
              const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
              return [r, g, b];
            };
            const dpr = Math.min(2, devicePixelRatio);
            const x = (h: number) =>
              10 * dpr +
              ((panel.width - 26 * dpr) * (h - ex.scale.minH)) / (ex.scale.maxH - ex.scale.minH);
            const samples: RGB[] = [];
            for (const [i, b] of ex.rows.entries()) {
              const start = Math.max(x(b.birth), x(ex.level) + dpr);
              const end = Math.min(x(b.death), x(ex.scale.maxH));
              if (end - start >= 2)
                samples.push(
                  pixel(Math.floor((start + end) / 2), Math.floor(ex.rowCenterCss(i) * dpr)),
                );
            }
            return { background: pixel(0, 0), samples };
          }, progress);
        expect(samples.length).toBeGreaterThan(0);
        for (const sample of samples)
          expect(contrast(sample, background)).toBeGreaterThanOrEqual(3);
      }
    });
  }
}

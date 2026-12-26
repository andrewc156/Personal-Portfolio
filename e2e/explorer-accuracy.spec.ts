import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce', viewport: { width: 375, height: 812 } });

test.beforeEach(async ({ page }) => {
  await page.goto('/rising-water/');
  await expect(page.locator('[data-explorer]')).toHaveAttribute('data-ready', 'true');
});

test('the focused slider follows playback and its next key starts at the displayed level', async ({
  page,
}) => {
  const slider = page.locator('#ex-level');
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(slider).toHaveValue('0');
  await page
    .locator('[data-explorer]')
    .evaluate((root: HTMLElement) => root.__explorer!.setPlaying(true));
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(15);
  await page
    .locator('[data-explorer]')
    .evaluate((root: HTMLElement) => root.__explorer!.setPlaying(false));
  const paused = Number(await slider.inputValue());
  await expect(slider).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue(String(paused + 1));
  const progress = await page
    .locator('[data-explorer]')
    .evaluate((root: HTMLElement) => root.__explorer!.progress);
  expect(Math.round(progress * 1000)).toBe(paused + 1);
  await expect(slider).toHaveAttribute(
    'aria-valuetext',
    await page.locator('[data-ex-level-out]').innerText(),
  );
});

test('a held range thumb keeps its position until release, including release outside the input', async ({
  page,
}) => {
  const slider = page.locator('#ex-level');
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const held = await slider.inputValue();
  await page
    .locator('[data-explorer]')
    .evaluate((root: HTMLElement) => root.__explorer!.scrubTo(0.8));
  await expect(slider).toHaveValue(held);
  // Lift outside the track without changing its x-position.
  await page.mouse.move(box.x + box.width / 2, box.y - 20);
  await page.mouse.up();
  const progress = await page
    .locator('[data-explorer]')
    .evaluate((root: HTMLElement) => root.__explorer!.progress);
  await expect(slider).toHaveValue(String(Math.round(progress * 1000)));
  await page
    .locator('[data-explorer]')
    .evaluate((root: HTMLElement) => root.__explorer!.scrubTo(0.25));
  await expect(slider).toHaveValue('250');
});

test.describe('lake ranking on phones', () => {
  test.use({ hasTouch: true });

  for (const width of [320, 375]) {
    test(`the lake and Show action fit together at ${width}px before horizontal scrolling`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 812 });
      await page.locator('#lakes summary').tap();
      const region = page.getByRole('region', { name: 'Table of the longest-lived lakes' });
      const heading = region.getByRole('rowheader', { name: 'Lake 5', exact: true });
      const show = region.getByRole('button', { name: 'Show lake 5 on the map' });
      // Scroll vertically to the lake name. Tapping Show first could scroll it into view.
      await heading.scrollIntoViewIfNeeded();
      expect(await region.evaluate((el) => el.scrollLeft)).toBe(0);
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(show).toBeInViewport({ ratio: 1 });

      await show.tap();
      await expect(page.locator('[data-ex-stage]')).toBeFocused();
      await expect(page.locator('#ex-card-title')).toHaveText(/^Lake\s5 · birth cell\s\d+$/);
    });
  }
});

test('keyboard Show immediately lands on the selected map during ordinary page motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('#lakes summary').click();
  const show = page.getByRole('button', { name: 'Show lake 5 on the map' });
  await show.scrollIntoViewIfNeeded();
  await show.focus();
  const stage = page.locator('[data-ex-stage]');
  await expect(stage).not.toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(stage).toBeFocused();
  const top = await stage.evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(top)).toBeLessThan(50);
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-ex-play]')).toBeFocused();
});

test('an edge pit and its pass keep their centre dots and label leaders on the measured cells', async ({
  page,
}) => {
  await page.locator('#lakes summary').click();
  await page.getByRole('button', { name: 'Show lake 1 on the map' }).click();
  const marks = await page.locator('[data-explorer]').evaluate(async (root: HTMLElement) => {
    const e = root.__explorer!;
    const { W, block, nativeW, nativeH } = e.geo;
    const { map } = e.els;
    const ctx = map.getContext('2d')!;
    const bar = e.selected!;
    const center = (i: number, size: number, pixels: number) =>
      (size * (i * block + Math.min((i + 1) * block, pixels))) / (2 * pixels);
    const anchors = [bar.birthCell, bar.deathCell].map((cell) => ({
      x: center(cell % W, map.width, nativeW),
      y: center(Math.floor(cell / W), map.height, nativeH),
      dot: false,
      leader: false,
    }));
    const arc = ctx.arc.bind(ctx);
    const moveTo = ctx.moveTo.bind(ctx);
    const lineTo = ctx.lineTo.bind(ctx);
    let from = -1;
    const near = (x: number, y: number) =>
      anchors.findIndex((a) => Math.hypot(x - a.x, y - a.y) < 0.001);
    ctx.arc = (x, y, r, ...angles) => {
      const i = near(x, y);
      if (i >= 0 && r === 2 * Math.min(2, window.devicePixelRatio)) anchors[i].dot = true;
      arc(x, y, r, ...angles);
    };
    ctx.moveTo = (x, y) => {
      from = near(x, y);
      moveTo(x, y);
    };
    ctx.lineTo = (x, y) => {
      if (from >= 0 && Math.hypot(x - anchors[from].x, y - anchors[from].y) > 4) {
        anchors[from].leader = true;
      }
      from = -1;
      lineTo(x, y);
    };
    try {
      e.update({});
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      return { eastEdgePit: bar.birthCell % W === W - 1, anchors };
    } finally {
      ctx.arc = arc;
      ctx.moveTo = moveTo;
      ctx.lineTo = lineTo;
    }
  });
  expect(marks.eastEdgePit).toBe(true);
  for (const anchor of marks.anchors) expect(anchor).toMatchObject({ dot: true, leader: true });
});

test('the mask status identifies the WBD regions used for the cell count', async ({ page }) => {
  await page.getByRole('checkbox', { name: 'Basin mask' }).check();
  await expect(page.locator('[data-ex-basin-status]')).toContainText(
    'fall within USGS Watershed Boundary Dataset regions 14–15',
  );
});

for (const [rank, width, height, place] of [
  [6, 1280, 800, 'Salt Lake City'],
  [14, 375, 812, 'Mount Graham'],
] as const) {
  test(`Lake ${rank} takes priority over ${place} and releases it on clear`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.getByRole('checkbox', { name: 'Place labels' }).check();
    await page.evaluate(() => document.fonts.ready);
    const label = page.locator('[data-place-id]').filter({ hasText: place });
    await expect(label).toBeVisible();
    await page.locator('#lakes summary').click();
    await page.getByRole('button', { name: `Show lake ${rank} on the map` }).click();
    const root = page.locator('[data-explorer]');
    const level = await root.evaluate((el: HTMLElement) => el.__explorer!.level);
    await expect(label).toBeHidden();
    await expect(page.locator('[data-place-id][data-placed]').first()).toBeVisible();
    await page.setViewportSize({ width: width === 375 ? 1280 : 375, height });
    await expect(label).toBeHidden();
    await page.setViewportSize({ width, height });
    await expect(label).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(label).toBeVisible();
    expect(await root.evaluate((el: HTMLElement) => el.__explorer!.level)).toBe(level);
  });
}

for (const width of [375, 1280]) {
  test(`adjacent, separated and edge markers have distinct rendered centres at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.locator('#lakes summary').click();
    for (const rank of [6, 14, 3, 1]) {
      await page.getByRole('button', { name: `Show lake ${rank} on the map` }).click();
      const marks = await page.locator('[data-explorer]').evaluate(async (root: HTMLElement) => {
        const e = root.__explorer!;
        const { map } = e.els;
        const ctx = map.getContext('2d')!;
        const d = Math.min(2, devicePixelRatio);
        const dots: { x: number; y: number }[] = [];
        const arc = ctx.arc.bind(ctx);
        ctx.arc = (x, y, r, ...angles) => {
          if (r === 2 * d) dots.push({ x, y });
          arc(x, y, r, ...angles);
        };
        try {
          e.update({});
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        } finally {
          ctx.arc = arc;
        }
        const pixel = (x: number, y: number) =>
          Array.from(ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data);
        const [a, b] = dots;
        return {
          distance: Math.hypot(a.x - b.x, a.y - b.y) / d,
          symbols: [a, b].map(({ x, y }) => ({
            center: pixel(x, y),
            inset: pixel(x + (x > map.width / 2 ? -3 : 3) * d, y),
          })),
        };
      });
      expect(marks.distance).toBeGreaterThanOrEqual(13);
      for (const { center, inset } of marks.symbols) {
        expect(center[3]).toBe(255);
        expect(center).not.toEqual(inset);
      }
    }
  });
}

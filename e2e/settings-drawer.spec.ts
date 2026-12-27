import { expect, test, type Locator, type Page } from '@playwright/test';

async function waitForOpen(panel: Locator): Promise<void> {
  await expect(panel.locator('#settings-title')).toBeFocused();
  await panel.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((animation) => animation.finished));
  });
}

async function holdNextExit(panel: Locator): Promise<void> {
  await panel.evaluate((el) => {
    // Pause in the close event's task so the exit cannot finish before the next input.
    el.addEventListener(
      'settings:toggle',
      () => {
        for (const animation of el.getAnimations()) {
          animation.pause();
          animation.currentTime = Number(animation.effect?.getTiming().duration) / 2;
        }
      },
      { once: true },
    );
  });
}

async function expectMidExit(panel: Locator): Promise<void> {
  expect(
    await panel.evaluate((el) => ({
      hidden: (el as HTMLElement).hidden,
      display: getComputedStyle(el).display,
      sliding: el
        .getAnimations()
        .some(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === 'transform' &&
            animation.playState === 'paused',
        ),
    })),
  ).toEqual({ hidden: true, display: 'flex', sliding: true });
}

async function resumeExit(panel: Locator): Promise<void> {
  await panel.evaluate((el) => {
    for (const animation of el.getAnimations()) animation.play();
  });
  await expect(panel).toHaveCSS('display', 'none');
}

for (const { width, height } of [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
]) {
  test(`closing Settings keeps Tab outside the visible exit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/rising-water/terrain/');
    const gear = page.getByRole('button', { name: 'Art settings', exact: true });
    const panel = page.locator('#settings-panel');
    await expect(gear).toBeEnabled();
    await expect(panel).toHaveJSProperty('inert', true);

    // The sheet makes the gear inert while open, so only the drawer closes via the gear.
    const methods = width === 1280 ? ['Escape', 'close', 'gear'] : ['Escape', 'close'];
    for (const method of methods) {
      await gear.click();
      await waitForOpen(panel);
      await expect(panel).toHaveJSProperty('inert', false);
      await holdNextExit(panel);
      if (method === 'Escape') await page.keyboard.press('Escape');
      else if (method === 'gear') await gear.click();
      else await panel.getByRole('button', { name: 'Close art settings' }).click();
      await expect(gear).toBeFocused();

      await expectMidExit(panel);
      await page.keyboard.press('Tab');
      await expectMidExit(panel);
      await expect(panel).toHaveJSProperty('inert', true);
      await expect(gear).not.toBeFocused();

      // Native tab order can vary by browser. Focus must land outside the exiting drawer
      // and stay there even if a control in the drawer is focused programmatically.
      const focus = await panel.locator('#hero-seed').evaluate((input: HTMLInputElement) => {
        const { ownerDocument } = input;
        const before = ownerDocument.activeElement;
        const outside =
          before !== null &&
          before !== ownerDocument.body &&
          !input.closest('#settings-panel')?.contains(before);
        input.focus();
        return { outside, preserved: ownerDocument.activeElement === before };
      });
      expect(focus).toEqual({ outside: true, preserved: true });
      await resumeExit(panel);
    }
  });
}

async function beginScrolledExit(page: Page) {
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.goto('/rising-water/terrain/');
  const gear = page.getByRole('button', { name: 'Art settings', exact: true });
  const panel = page.locator('#settings-panel');
  const header = page.locator('.site-header');
  await expect(gear).toBeEnabled();
  await gear.press('Enter');
  await waitForOpen(panel);
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
  );
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(
    (await header.boundingBox())!.height,
  );
  await expect(header).toBeInViewport();
  await holdNextExit(panel);

  await page.keyboard.press('Escape');
  await expectMidExit(panel);
  await expect(gear).toHaveAttribute('aria-expanded', 'false');
  await expect(gear).toBeFocused();
  await expect(header).toHaveCSS('position', 'sticky');
  await expect(header).toBeInViewport();
  return { gear, panel, header };
}

test('the scrolled header stays pinned until the wide drawer finishes closing', async ({
  page,
}) => {
  const { gear, panel, header } = await beginScrolledExit(page);
  await resumeExit(panel);
  await expect(header).toHaveCSS('position', 'static');
  await expect(gear).toBeFocused();
  await expect(gear).toBeInViewport({ ratio: 1 });

  // Scrolling again must move the released header offscreen.
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
  );
  await expect(header).not.toBeInViewport();
});

test('releasing the header respects focus that moved during the exit', async ({ page }) => {
  const { panel, header } = await beginScrolledExit(page);
  const about = page.getByRole('contentinfo').getByRole('link', { name: 'About' });
  await about.focus();
  await expect(about).toBeInViewport({ ratio: 1 });
  await resumeExit(panel);
  await expect(header).toHaveCSS('position', 'static');
  await expect(about).toBeFocused();
  await expect(about).toBeInViewport({ ratio: 1 });
  await expect(header).not.toBeInViewport();
});

test('releasing the header respects a new scroll position during the exit', async ({ page }) => {
  const { gear, panel, header } = await beginScrolledExit(page);
  const position = await page.evaluate(() => {
    window.scrollTo({ top: window.scrollY / 2, behavior: 'instant' });
    return window.scrollY;
  });
  expect(position).toBeGreaterThan((await header.boundingBox())!.height);
  await resumeExit(panel);
  await expect(header).toHaveCSS('position', 'static');
  await expect(gear).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(position);
});

test('reopening the drawer retains the pin and a theme change ends a later exit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/rising-water/terrain/');
  const gear = page.getByRole('button', { name: 'Art settings', exact: true });
  const panel = page.locator('#settings-panel');
  const header = page.locator('.site-header');
  await gear.click();
  await waitForOpen(panel);
  await holdNextExit(panel);

  await page.keyboard.press('Escape');
  await expectMidExit(panel);
  await gear.click();
  await waitForOpen(panel);
  await expect(header).toHaveCSS('position', 'sticky');

  await holdNextExit(panel);
  await page.keyboard.press('Escape');
  await expectMidExit(panel);
  await page.locator('[data-theme-toggle]').click();
  await expect(panel).toHaveCSS('display', 'none');
  await expect(header).toHaveCSS('position', 'static');
});

test('reduced motion releases the header immediately on close', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/rising-water/terrain/');
  const gear = page.getByRole('button', { name: 'Art settings', exact: true });
  await gear.click();
  await expect(page.locator('.site-header')).toHaveCSS('position', 'sticky');
  const closed = await page.evaluate(() => {
    const trigger = document.querySelector<HTMLButtonElement>('[data-settings-toggle]')!;
    const panel = document.querySelector('#settings-panel')!;
    const header = document.querySelector('.site-header')!;
    trigger.click();
    return {
      display: getComputedStyle(panel).display,
      position: getComputedStyle(header).position,
    };
  });
  expect(closed).toEqual({ display: 'none', position: 'static' });
});

test.describe('enlarged text on phones', () => {
  test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme: 'light' });

  for (const [width, percent] of [
    [320, 200],
    [320, 300],
    [375, 300],
  ] as const) {
    test(`header and sheet controls fit at ${width}px and ${percent}% text`, async ({ page }) => {
      await page.setViewportSize({ width, height: 568 });
      await page.goto('/rising-water/terrain/');
      const nav = page.getByRole('navigation', { name: 'Main' });
      const risingWater = nav.getByRole('link', { name: 'Rising water' });
      const checkNavigation = async () => {
        await page.evaluate(async (scale) => {
          document.documentElement.style.fontSize = scale + '%';
          await document.fonts.ready;
        }, percent);
        expect(await nav.getByRole('list').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
          0,
        );
      };
      await checkNavigation();
      const theme = page.getByRole('button', { name: 'Dark theme' });
      const gear = page.getByRole('button', { name: 'Art settings', exact: true });
      const panel = page.locator('#settings-panel');
      const close = panel.getByRole('button', { name: 'Close art settings' });
      const mark = page.getByRole('banner').getByRole('link', { name: 'Andrew Chincea' });

      const markBox = (await mark.boundingBox())!;
      expect(markBox.width).toBeGreaterThan(0);
      expect(markBox.x + markBox.width).toBeLessThanOrEqual((await theme.boundingBox())!.x);
      for (const control of [theme, gear]) {
        await expect(control).toBeInViewport({ ratio: 1 });
        const box = (await control.boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      await theme.tap();
      await expect(theme).toHaveAttribute('aria-pressed', 'true');
      await gear.tap();
      await waitForOpen(panel);
      const title = panel.getByRole('heading', { name: 'Art settings' });
      await expect(title).toBeInViewport({ ratio: 1 });
      await expect(close).toBeInViewport({ ratio: 1 });
      const titleBox = (await title.boundingBox())!;
      const closeBox = (await close.boundingBox())!;
      expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(closeBox.x);
      expect(closeBox.width).toBeGreaterThanOrEqual(40);
      expect(closeBox.height).toBeGreaterThanOrEqual(40);
      expect(closeBox.x + closeBox.width).toBeLessThanOrEqual(width);
      await close.tap();
      await expect(panel).toBeHidden();
      await expect(gear).toBeFocused();
      await page.keyboard.press('Enter');
      await waitForOpen(panel);
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(panel).toBeHidden();
      await expect(gear).toBeFocused();

      await risingWater.tap();
      await expect(page).toHaveURL('/rising-water/');
      await page.waitForLoadState();
      await checkNavigation();
      await risingWater.scrollIntoViewIfNeeded();
      await expect(risingWater).toBeInViewport({ ratio: 1 });
    });
  }
});

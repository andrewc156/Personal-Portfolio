import { expect, test, type Locator } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

const controls = [
  '[data-settings-close]',
  '#hero-seed',
  '[data-hero-new]',
  '#hero-scale',
  '#hero-roughness',
  '[data-hero-play]',
  '#hero-speed',
  '#hero-level',
  '#hero-pacing',
  '#hero-loop',
  '#hero-show-barcode',
  '#hero-min-persistence',
  '#hero-max-bars',
  '#hero-view',
  '#hero-palette',
  '#hero-color-by',
  '#hero-shoreline',
  'button[type="reset"]',
];

for (const opener of ['Art settings', 'Animation settings']) {
  test(`modal Settings tab order wraps in both directions from ${opener}`, async ({ page }) => {
    await page.goto('/rising-water/terrain/');
    const button = page.getByRole('button', { name: opener, exact: true });
    const panel = page.getByRole('dialog', { name: 'Art settings' });
    await expect(button).toBeEnabled();
    await button.focus();
    await page.keyboard.press('Enter');
    const title = panel.getByRole('heading', { name: 'Art settings' });
    await expect(title).toBeFocused();

    // The first keyboard move can start in either direction from the title.
    await page.keyboard.press('Shift+Tab');
    await expect(panel.getByRole('button', { name: 'Reset' })).toBeFocused();
    await title.focus();

    // Check each stop so a loop that skips buttons or enters hidden controls fails.
    for (const selector of [...controls, controls[0]]) {
      await page.keyboard.press('Tab');
      await expect(panel.locator(selector)).toBeFocused();
    }
    for (const selector of [...controls].reverse()) {
      await page.keyboard.press('Shift+Tab');
      await expect(panel.locator(selector)).toBeFocused();
    }

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  });
}

async function expectUncovered(target: Locator) {
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport({ ratio: 0.98 });
  // Neither focus nor viewport intersection detects an opaque drawer in front.
  await expect
    .poll(() =>
      target.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }),
    )
    .toBe(true);
}

for (const width of [768, 880, 1280]) {
  test(`Settings keeps keyboard focus in view at ${width}px, including after reload`, async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/rising-water/terrain/');
    const gear = page.locator('[data-settings-toggle]');
    const panel = page.locator('#settings-panel');
    const reset = panel.getByRole('button', { name: 'Reset' });
    const sheet = width < 1184;
    // macOS WebKit uses Option+Tab to reach links outside the modal sheet.
    const tab =
      !sheet && browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(gear).toBeEnabled();
      if (!reload || sheet) {
        // A remembered drawer never opens a modal over a fresh page.
        await expect(panel).toBeHidden();
        await gear.press('Enter');
      }
      await expect(panel).toBeVisible();
      await reset.focus();
      if (sheet) {
        await expect(panel).toHaveAttribute('aria-modal', 'true');
        await page.keyboard.press(tab);
        await expectUncovered(panel.locator('[data-settings-close]'));
        await page.keyboard.press('Shift+Tab');
        await expectUncovered(reset);
      } else {
        const map = (await page.locator('[data-hero-map]').boundingBox())!;
        expect(map.x + map.width).toBeLessThanOrEqual((await panel.boundingBox())!.x);
        const hero = page.locator('.hero__bar');
        await hero.locator('[data-hero-new]').focus();
        await page.keyboard.press(tab);
        await expectUncovered(hero.getByRole('button', { name: 'Animation settings' }));
        await page.keyboard.press(`Shift+${tab}`);
        await expectUncovered(hero.locator('[data-hero-new]'));

        const footer = page.getByRole('contentinfo');
        await page.locator('.hero__caption a').focus();
        for (const name of ['About', 'Source']) {
          await page.keyboard.press(tab);
          await expectUncovered(footer.getByRole('link', { name }));
        }
        await page.keyboard.press(`Shift+${tab}`);
        await expectUncovered(footer.getByRole('link', { name: 'About' }));
      }
    }
    await page.keyboard.press('Escape');
    await expectUncovered(gear);
  });
}

import { expect, test, type Page } from '@playwright/test';

// Sample through the fragment scroll animation. Checking only the first frame can
// pass while the browser is still about to scroll away from the hero.
async function expectTopAfterReload(page: Page): Promise<void> {
  await page.reload();
  const maxScroll = await page.evaluate(async () => {
    const start = performance.now();
    let maxY = 0;
    do {
      await new Promise(requestAnimationFrame);
      maxY = Math.max(maxY, window.scrollY);
    } while (performance.now() - start < 600);
    return maxY;
  });
  expect(maxScroll).toBe(0);
}

async function expectMissionAtTop(page: Page): Promise<void> {
  const offset = () =>
    page
      .locator('#mission')
      .evaluate((el) =>
        Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop)),
      );
  await expect.poll(offset).toBeLessThan(2);
}

test('reload keeps the hero at the top of the homepage', async ({ page }) => {
  await page.goto('/');
  await expectTopAfterReload(page);
});

test('reload keeps the hero visible after scrolling back from Mission', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link', { name: 'Mission' }).click();
  await expectMissionAtTop(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expectTopAfterReload(page);
  await expect(page).toHaveURL(/\/#mission$/);
});

test('a Mission deep link still opens and reloads at Mission', async ({ page }) => {
  await page.goto('/#mission');
  await expectMissionAtTop(page);
  await page.reload();
  await expectMissionAtTop(page);
});

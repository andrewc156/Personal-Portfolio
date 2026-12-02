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

async function scrollDown(page: Page): Promise<number> {
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }));
  const position = await page.evaluate(() => window.scrollY);
  expect(position).toBeGreaterThan(0);
  return position;
}

for (const path of ['/', '/cv/']) {
  test(`reload returns ${path} to the top after scrolling`, async ({ page }) => {
    await page.goto(path);
    await scrollDown(page);
    await expectTopAfterReload(page);
  });
}

test('reload keeps the hero visible after scrolling back from Mission', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link', { name: 'Mission' }).click();
  await expectMissionAtTop(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expectTopAfterReload(page);
  await expect(page).toHaveURL(/\/#mission$/);
});

test('a Mission deep link opens at Mission and reloads at the top', async ({ page }) => {
  await page.goto('/#mission');
  await expectMissionAtTop(page);
  await expectTopAfterReload(page);
  await expect(page).toHaveURL(/\/#mission$/);
});

test('Back and Forward restore scroll after a reload', async ({ page }) => {
  await page.goto('/cv/');
  await expectTopAfterReload(page);
  const cvPosition = await scrollDown(page);
  await page.goto('/');
  const homePosition = await scrollDown(page);

  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(cvPosition);
  await page.goForward();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(homePosition);
});

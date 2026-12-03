import { expect, test, type Page } from '@playwright/test';

// Sample through the fragment scroll animation. Checking only the first frame can
// pass while the browser is still about to scroll away from the hero.
async function expectTopToStayVisible(page: Page): Promise<void> {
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

async function expectTopAfterReload(page: Page): Promise<void> {
  await page.reload();
  await expectTopToStayVisible(page);
}

async function expectAnchorAtTop(page: Page, selector: string): Promise<void> {
  const offset = () =>
    page
      .locator(selector)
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
  await expectAnchorAtTop(page, '#mission');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expectTopAfterReload(page);
  await expect(page).toHaveURL(/\/#mission$/);
});

async function duringSlowReload(page: Page, interact: () => Promise<void>): Promise<void> {
  // A pending image holds load open without changing the section's font metrics or layout.
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const image = new Image();
      image.hidden = true;
      image.src = '/reload-gate.svg';
      document.body.append(image);
    });
  });
  let releaseImage!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseImage = resolve;
  });
  await page.route('**/reload-gate.svg', async (route) => {
    await gate;
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    });
  });
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    expect(await page.evaluate(() => document.readyState)).toBe('interactive');
    await interact();
  } finally {
    releaseImage();
  }
  await page.waitForLoadState('load');
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

test('a slow reload keeps the hero visible and honors a new section link during load', async ({
  page,
}) => {
  await page.goto('/#mission');
  await expectAnchorAtTop(page, '#mission');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await duringSlowReload(page, async () => {
    await expectTopToStayVisible(page);
    await expect(page).toHaveURL(/\/#mission$/);
    await page.getByRole('navigation').getByRole('link', { name: 'Research' }).click();
    await expectAnchorAtTop(page, '#research');
  });
  await expect(page).toHaveURL(/\/#research$/);
  await expectAnchorAtTop(page, '#research');
  await page.goBack();
  await expect(page).toHaveURL(/\/#mission$/);
  expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto');
});

test('a wheel scroll during reload survives native scroll restoration', async ({ page }) => {
  await page.goto('/#mission');
  await expectAnchorAtTop(page, '#mission');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const previousMode = await page.evaluate(() => history.scrollRestoration);
  await duringSlowReload(page, async () => {
    await expectTopToStayVisible(page);
    await page.mouse.move(450, 380);
    await page.mouse.wheel(0, 275);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(275);
    expect(await page.evaluate(() => history.scrollRestoration)).toBe('manual');
  });
  expect(await page.evaluate(() => scrollY)).toBe(275);
  expect(await page.evaluate(() => history.scrollRestoration)).toBe(previousMode);
});

test('a Mission deep link opens at Mission and reloads at the top', async ({ page }) => {
  await page.goto('/?seed=42#%6dission');
  await expectAnchorAtTop(page, '#mission');
  const length = await page.evaluate(() => {
    history.replaceState({ marker: 'keep' }, '');
    return history.length;
  });
  await expectTopAfterReload(page);
  await expect(page).toHaveURL(/\?seed=42#%6dission$/);
  expect(await page.evaluate(() => history.state)).toEqual({ marker: 'keep' });
  expect(await page.evaluate(() => history.length)).toBe(length);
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

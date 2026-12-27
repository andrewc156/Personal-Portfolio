import { expect, test, type Page } from '@playwright/test';

// Sample through the fragment scroll animation. Checking only the first frame can
// pass while the browser is still about to scroll away from the masthead.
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

async function expectAnchorInPlace(page: Page, selector: string): Promise<void> {
  const anchor = page.locator(selector);
  await expect(anchor).toBeInViewport();
  // The shorter homepage can reach the end of the document before the
  // research heading reaches the top of the viewport.
  const offset = () =>
    anchor.evaluate((el) => {
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop);
      const end = document.documentElement.scrollHeight - innerHeight;
      const target = Math.min(end, el.getBoundingClientRect().top + scrollY - margin);
      return Math.abs(target - scrollY);
    });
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

test('reload keeps the masthead visible after scrolling back from the introduction', async ({
  page,
}) => {
  await page.goto('/#mission');
  await expectAnchorInPlace(page, '#mission');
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

test('a slow reload keeps the masthead visible and honors a new section link during load', async ({
  page,
}) => {
  await page.goto('/#mission');
  await expectAnchorInPlace(page, '#mission');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await duringSlowReload(page, async () => {
    await expectTopToStayVisible(page);
    await expect(page).toHaveURL(/\/#mission$/);
    await page.getByRole('navigation').getByRole('link', { name: 'Research' }).click();
    await expectAnchorInPlace(page, '#research');
  });
  await expect(page).toHaveURL(/\/#research$/);
  await expectAnchorInPlace(page, '#research');
  await page.goBack();
  await expect(page).toHaveURL(/\/#mission$/);
  expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto');
});

test('Tab during a slow fragment reload starts at the top and keeps its place', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/#research');
  await expectAnchorInPlace(page, '#research');
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await duringSlowReload(page, async () => {
    await expectTopToStayVisible(page);
    await page.keyboard.press(tab);
    await expect(skip).toBeFocused();
  });
  await expect(skip).toBeFocused();
  await expect(page).toHaveURL('/#research');
});

test('a wheel scroll during reload survives native scroll restoration', async ({ page }) => {
  await page.goto('/#mission');
  await expectAnchorInPlace(page, '#mission');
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

test('an encoded Mission fragment on a legacy seeded link stays on home through reload', async ({
  page,
}) => {
  await page.goto('/?seed=42#%6dission');
  await expectAnchorInPlace(page, '#mission');
  const length = await page.evaluate(() => {
    history.replaceState({ marker: 'keep' }, '');
    return history.length;
  });
  await expectTopAfterReload(page);
  await expect(page).toHaveURL(/\?seed=42#%6dission$/);
  expect(await page.evaluate(() => history.state)).toEqual({ marker: 'keep' });
  expect(await page.evaluate(() => history.length)).toBe(length);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });

  for (const width of [375, 1280]) {
    test(`a shared link offers the terrain illustration by keyboard at ${width}px`, async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      const shared = '/?mode=pond&seed=42';
      await page.goto(shared);
      await expect(page).toHaveURL(shared);
      const link = page.getByRole('link', { name: /Rising water terrain illustration/ });
      await expect(link).toHaveAttribute('href', '/rising-water/terrain/');
      await expect(link).toBeInViewport({ ratio: 1 });

      const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
      await page.getByRole('main').press(tab);
      await expect(link).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL('/rising-water/terrain/');
      await expect(page.getByRole('img', { name: /Still illustration/ })).toBeVisible();
      const readout = page.locator('[data-hero-readout]');
      await expect(readout).toBeVisible();
      await expect(readout).toHaveText('A still picture. The animation needs JavaScript.', {
        useInnerText: true,
      });
      await page.goBack();
      await expect(page).toHaveURL(shared);
      await expect(link).toBeVisible();
    });
  }

  test('a shared seed with a Research fragment lands on the homepage section', async ({ page }) => {
    await page.goto('/?seed=42#research');
    await expect(page).toHaveURL('/?seed=42#research');
    await expectAnchorInPlace(page, '#research');
  });
});

test('ordinary visits keep the homepage without the terrain fallback', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/');
  await expect(page.locator('a[href="/rising-water/terrain/"]')).toBeHidden();
});

for (const hash of ['', '#hero-title']) {
  test(`a shared seed ${hash || 'without a fragment'} preserves the query and history`, async ({
    page,
  }) => {
    await page.goto('/about/');
    const suffix = '?seed=42&from=field%20notes&from=lab' + hash;
    await page.goto('/' + suffix, { waitUntil: 'commit' });
    const terrain = '/rising-water/terrain/' + suffix;
    await expect(page).toHaveURL(terrain);
    await expect(page.locator('#hero-seed')).toHaveValue('42');
    await page.goBack();
    await expect(page).toHaveURL('/about/');
    await page.goForward();
    await expect(page).toHaveURL(terrain);
    await expect(page.locator('#hero-seed')).toHaveValue('42');
  });
}

for (const hash of ['#hero%2Dtitle', '#%68ero-title']) {
  test(`a legacy terrain link decodes ${hash} and keeps repeated query parameters`, async ({
    page,
  }) => {
    const suffix = 'seed=42&from=abc&from=def' + hash;
    await page.goto('/?mode=pond&' + suffix, { waitUntil: 'commit' });
    await expect(page).toHaveURL('/rising-water/terrain/?' + suffix);
    await expect(page.locator('#hero-seed')).toHaveValue('42');
  });
}

test('a malformed fragment on a seeded link stays on home without script errors', async ({
  page,
}) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.goto('/?seed=42#hero%ZZtitle');
  await expect(page).toHaveURL('/?seed=42#hero%ZZtitle');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Andrew Chincea');
  expect(errors).toEqual([]);
});

test('an old animation link with a section target opens that section on home', async ({ page }) => {
  await page.goto('/?mode=pond&seed=42#research');
  await expectAnchorInPlace(page, '#research');
  await expect(page).toHaveURL('/?mode=pond&seed=42#research');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Andrew Chincea');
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

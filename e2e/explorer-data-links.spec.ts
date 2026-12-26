import { expect, test } from '@playwright/test';

test.use({ isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

for (const viewport of [
  { width: 320, height: 568 },
  { width: 375, height: 812 },
]) {
  test(`About the data links fit at ${viewport.width}px with enlarged text`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      document.addEventListener('click', (event) => event.preventDefault(), true);
    });
    await page.goto('/rising-water/');
    await expect(page.locator('[data-explorer]')).toHaveAttribute('data-ready', 'true', {
      timeout: 20_000,
    });
    const about = page.locator('#about-data');
    const files = about.getByRole('list', { name: 'Published data files' });
    for (const size of ['', '200%', '250%', '300%']) {
      await test.step(size || 'default text', async () => {
        const { scrollWidth, visualWidth } = await page.evaluate(async (fontSize) => {
          document.documentElement.style.fontSize = fontSize;
          await document.fonts.ready;
          return {
            scrollWidth: document.documentElement.scrollWidth,
            visualWidth: window.visualViewport?.width,
          };
        }, size);
        const width = Math.min(viewport.width, visualWidth ?? viewport.width);
        expect(scrollWidth).toBeLessThanOrEqual(width);
        await expect(files.getByRole('link').first()).toBeVisible();
        const outside = await about.getByRole('link').evaluateAll(
          (links, limit) =>
            links
              .filter((link) => {
                const { left, right } = link.getBoundingClientRect();
                return left < 0 || right > limit;
              })
              .map((link) => link.textContent),
          width,
        );
        expect(outside).toEqual([]);
      });
    }
  });
}

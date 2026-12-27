import { expect, test } from '@playwright/test';

test.use({
  isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
  hasTouch: true,
  reducedMotion: 'reduce',
});

for (const path of [
  '/cv/',
  '/research/water-quality/',
  '/research/number-theory/',
  '/research/spectral-fractals/',
]) {
  const facts = path === '/research/spectral-fractals/' ? 1 : 2;
  const targets: Record<string, number> =
    path === '/cv/'
      ? {
          '.cv__degrees > span': 2,
          '[data-cv-education] dt': 3,
          '[data-cv-education] dd': 3,
          '[data-cv-position] h3': 3,
        }
      : {
          '[data-position] dt': facts,
          '[data-position] dd': facts,
          '.citation__text': 1,
          '.citation__title': 1,
          '.citation__venue': 1,
          '[data-topic] a[href]': 2,
        };

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 375, height: 812 },
  ]) {
    test(`${path} fits at ${viewport.width}px through 300% text`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => {
        document.addEventListener('click', (event) => event.preventDefault(), true);
      });
      await page.goto(path);
      for (const [selector, minimum] of Object.entries(targets)) {
        expect(await page.locator(selector).count(), selector).toBeGreaterThanOrEqual(minimum);
      }

      const fields = page.locator(Object.keys(targets).join(', '));
      for (const size of ['', '200%', '250%', '300%']) {
        await test.step(size || 'default text', async () => {
          await page.evaluate(async (fontSize) => {
            document.documentElement.style.fontSize = fontSize;
            await document.fonts.ready;
          }, size);
          const { width, scrollWidth, clipped, backLinkLines } = await fields.evaluateAll(
            (elements, screenWidth) => {
              const width = Math.min(screenWidth, window.visualViewport!.width);
              const range = document.createRange();
              const clipped = [];
              let backLinkLines: number | undefined;
              for (const element of elements) {
                range.selectNodeContents(element);
                const text = range.getBoundingClientRect();
                const box = element.getBoundingClientRect();
                if (element.matches('.topic__back')) {
                  const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
                  backLinkLines = Math.round(text.height / lineHeight);
                }
                if (
                  !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
                  !range.toString().trim() ||
                  !text.width ||
                  box.left < 0 ||
                  box.right > width ||
                  text.left < box.left - 1 ||
                  text.right > box.right + 1 ||
                  (element.clientHeight > 0 && element.scrollHeight > element.clientHeight + 1)
                ) {
                  clipped.push(element.outerHTML);
                }
              }
              return {
                width,
                scrollWidth: document.documentElement.scrollWidth,
                clipped,
                backLinkLines,
              };
            },
            viewport.width,
          );
          if (path !== '/cv/') expect.soft(backLinkLines).toBe(1);
          expect.soft(clipped).toEqual([]);
          expect(scrollWidth).toBeLessThanOrEqual(width);
        });
      }
    });
  }
}

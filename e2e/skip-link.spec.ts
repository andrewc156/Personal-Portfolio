import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test as base } from '@playwright/test';

const cases = [280, 300, 320, 375].flatMap((width) =>
  ['', '200%', '250%', '300%', '400%'].map((size) => ({ width, size })),
);
cases.push({ width: 1280, size: '' });

for (const browserName of ['chromium', 'webkit', 'firefox'] as const) {
  const test = base.extend({
    browserName,
    launchOptions: async ({ launchOptions }, use) => {
      if (browserName !== 'firefox' || process.platform !== 'darwin') return use(launchOptions);
      const home = await mkdtemp(join(tmpdir(), 'skip-link-'));
      try {
        await mkdir(join(home, 'Library', 'Application Support'), { recursive: true });
        await mkdir(join(home, 'Downloads'));
        await mkdir(join(home, 'Documents'));
        await use({ ...launchOptions, env: { ...launchOptions.env, CFFIXED_USER_HOME: home } });
      } finally {
        await rm(home, { recursive: true, force: true });
      }
    },
  });

  for (const { width, size } of cases) {
    test(`${browserName} Skip to content fits with its focus ring at ${width}px and ${size || 'default'} text`, async ({
      page,
      baseURL,
      browser,
    }) => {
      expect(browser.browserType().name()).toBe(browserName);
      await page.setViewportSize({ width, height: 568 });
      await page.route('/about/', async (route) => {
        const response = await route.fetch();
        const body = (await response.text()).replace(
          /\bhref=(["'])\s*(?:[a-z][a-z0-9+.-]*:|\/\/)[^"']*\1/gi,
          'href="#inert"',
        );
        await route.fulfill({ response, body });
      });
      await page.goto('/about/');
      const target = new URL('/about/#main', baseURL).href;
      const foreignLinks = await page.evaluate(
        async ({ size, target }) => {
          document.addEventListener(
            'click',
            (event) => {
              const link =
                event.target instanceof Element &&
                event.target.closest<HTMLAnchorElement | HTMLAreaElement>('a, area');
              if (link && (link !== document.activeElement || link.href !== target))
                event.preventDefault();
            },
            true,
          );
          document.documentElement.style.fontSize = size;
          await document.fonts.ready;
          return [...document.links]
            .filter(
              (link) =>
                !['http:', 'https:'].includes(link.protocol) || link.origin !== location.origin,
            )
            .map((link) => link.href);
        },
        { size, target },
      );
      expect(foreignLinks).toEqual([]);

      const pageWidth = () => page.evaluate(() => document.documentElement.scrollWidth);
      expect(await pageWidth()).toBe(width);
      const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
      await page.keyboard.press(tab);
      const skip = page.getByRole('link', { name: 'Skip to content', exact: true });
      await expect(skip).toBeFocused();
      await expect(skip).toBeVisible();
      const bodySize = await page
        .locator('body')
        .evaluate((body) => getComputedStyle(body).fontSize);
      await expect(skip).toHaveCSS('font-size', bodySize);
      expect(await pageWidth()).toBe(width);

      const { outline, extent, clearance, words } = await skip.evaluate((link) => {
        const style = getComputedStyle(link);
        const box = link.getBoundingClientRect();
        const label = link.firstChild!;
        const range = document.createRange();
        const words = [...label.textContent!.matchAll(/\S+/g)].map((word) => {
          range.setStart(label, word.index);
          range.setEnd(label, word.index + word[0].length);
          const rects = range.getClientRects();
          const rect = rects[0];
          return rects.length === 1 &&
            rect.width > 0 &&
            rect.height > 0 &&
            rect.left >= box.left &&
            rect.right <= box.right &&
            rect.top >= box.top &&
            rect.bottom <= box.bottom
            ? word[0]
            : null;
        });
        return {
          outline: style.outlineStyle,
          extent: parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset),
          clearance: Math.min(box.left, innerWidth - box.right, box.top, innerHeight - box.bottom),
          words,
        };
      });
      expect(outline).toBe('solid');
      expect(extent).toBeGreaterThanOrEqual(4);
      expect(clearance).toBeGreaterThanOrEqual(extent);
      expect(words).toEqual(['Skip', 'to', 'content']);

      await expect(skip).toHaveAttribute('href', '#main');
      await expect(skip).toHaveJSProperty('href', target);
      await expect(skip).toBeFocused();
      await skip.and(page.locator(':focus')).press('Enter');
      await expect(page.locator('main#main')).toBeFocused();
    });
  }
}

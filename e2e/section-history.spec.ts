import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { devices, expect, test as base } from '@playwright/test';

base.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Element)) return;
        const link = event.target.closest<HTMLAnchorElement | HTMLAreaElement>(
          'a[href], area[href]',
        );
        if (link && link.origin !== location.origin) event.preventDefault();
      },
      true,
    );
  });
});

for (const device of ['Desktop Chrome', 'Desktop Safari', 'Desktop Firefox']) {
  const { defaultBrowserType: browserName, userAgent } = devices[device];
  const test = base.extend({
    browserName,
    launchOptions: async ({ launchOptions }, use) => {
      if (browserName !== 'firefox' || process.platform !== 'darwin') return use(launchOptions);
      const home = await mkdtemp(join(tmpdir(), 'section-history-'));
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
  test.describe(browserName, () => {
    test.use({ userAgent, viewport: { width: 375, height: 667 } });
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';

    for (const javaScriptEnabled of [true, false]) {
      test.describe(`JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
        test.use({ javaScriptEnabled });
        test('a direct link to Open science reaches the disclosure on the first Tab', async ({
          page,
        }) => {
          await page.goto('/#open-science');
          await expect(page).toHaveURL('/#open-science');
          await expect(page.locator('#open-science')).toHaveAccessibleName('Open science');
          const summary = page.locator('section#open-science > details > summary');
          await expect(summary).toHaveText('Open science');
          await expect(summary).toBeInViewport();
          await page.keyboard.press(tab);
          await expect(summary).toBeFocused();
          await summary.and(page.locator(':focus')).press('Enter');
          await expect(page.locator('#open-science ul')).toBeVisible();
        });
      });
    }
  });
}

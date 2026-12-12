import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';

const { full_name, contact } = parse(readFileSync('src/data/profile.yaml', 'utf8')) as {
  full_name: string;
  contact: { email: string; github: string; linkedin: string };
};

for (const theme of ['dark', 'light']) {
  test(`printing the CV keeps contact details and omits site controls with a saved ${theme} theme`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 720, height: 960 });
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
    await page.goto('/cv/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const siteControls = page.locator('.site-header, [data-theme-toggle], .site-footer');
    await expect(siteControls).toHaveCount(3);
    for (const element of await siteControls.all()) await expect(element).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    for (const element of await siteControls.all()) await expect(element).toBeHidden();
    for (const selector of ['html', 'body']) {
      await expect(page.locator(selector)).toHaveCSS('color-scheme', 'light');
      await expect(page.locator(selector)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    }
    await expect(page.locator('.cv')).toHaveCSS('color', 'rgb(0, 0, 0)');
    const header = page.locator('.cv__head');
    await expect(header.getByText(full_name, { exact: true })).toBeVisible();
    for (const name of [
      contact.email,
      contact.github.replace(/^https?:\/\//, ''),
      contact.linkedin.replace(/^https?:\/\//, ''),
    ]) {
      const link = header.getByRole('link', { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveCSS('color', 'rgb(0, 0, 0)');
    }
    await expect(page.locator('#cv-research')).toHaveCSS('break-after', 'avoid');
    await expect(page.locator('.citation-list > li').first()).toHaveCSS('break-inside', 'avoid');
    await expect(page.locator('[data-cv-position="water-quality"]')).toHaveCSS(
      'break-inside',
      'auto',
    );
    await page.emulateMedia({ media: 'screen' });
    for (const element of await siteControls.all()) await expect(element).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
  });
}

test.describe('RiverNets results without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the topic and CV pair each station score with the correct comparison model', async ({
    page,
  }) => {
    await page.goto('/research/water-quality/');
    await page.getByRole('link', { name: 'See results' }).click();
    await expect(page).toHaveURL(/#topic-results$/);
    await expect(page.locator('#topic-results')).toBeInViewport();
    const result =
      'In nested leave-one-station-out validation, the graph model reached R² = 0.38 for specific conductance, compared with 0.02 for the spline GAM. For pH, the graph model reached R² = 0.12, compared with 0.02 for Elastic Net.';
    await expect(page.locator('[aria-labelledby="topic-results"]')).toContainText(result);
    await page.goto('/cv/');
    await expect(page.locator('[data-cv-position="water-quality"]')).toContainText(result);

    await page.goto('/research/number-theory/');
    await expect(page.locator('a[href="#topic-results"]')).toHaveCount(0);
  });
});

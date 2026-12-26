import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';

const { full_name, contact } = parse(readFileSync('src/data/profile.yaml', 'utf8')) as {
  full_name: string;
  contact: { email: string; github: string; linkedin: string };
};

test('the CV heading and contact links fit a 320px screen with doubled text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto('/cv/');
  await page.addStyleTag({ content: ':root { font-size: 200% }' });
  await page.evaluate(() => document.fonts.ready);
  const heading = page.getByRole('heading', { level: 1, name: 'Curriculum vitae' });
  await expect(heading).toBeVisible();
  const links = page.locator('[data-cv-contact] a');
  await expect(links).toHaveCount(3);
  for (const item of [heading, ...(await links.all())]) {
    const bounds = await item.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('research roles and dates wrap with doubled text and wide letter spacing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/cv/#cv-research');
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = '200%';
    for (const element of document.querySelectorAll<HTMLElement>('main *')) {
      element.style.letterSpacing = '.12em';
    }
    await document.fonts.ready;
  });
  const roles = page.locator('[data-cv-position] h3');
  await expect(roles).toHaveCount(3);
  for (const role of await roles.all()) {
    await expect(role).toContainText('Undergraduate');
    expect(await role.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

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
  test('Research and the CV describe prediction at sites without sensors', async ({ page }) => {
    const target = 'predict hourly water quality at river sites without sensors';
    await page.goto('/research/');
    await expect(page.locator('[data-research-card="water-quality"] p')).toContainText(target, {
      useInnerText: true,
    });
    await page.goto('/research/water-quality/');
    await expect(page.locator('[data-topic] header p')).toContainText(target, {
      useInnerText: true,
    });
    await page.goto('/cv/');
    const highlight = page.locator('[data-cv-position="water-quality"] li').first();
    await expect(highlight).toContainText(target, { useInnerText: true });
    await expect(highlight).toContainText(
      'water temperature, dissolved oxygen, specific conductance, pH and turbidity',
      { useInnerText: true },
    );
  });

  test('the topic and CV pair each station score with the correct comparison model', async ({
    page,
  }) => {
    await page.goto('/research/water-quality/');
    await page.getByRole('link', { name: 'See results' }).click();
    await expect(page).toHaveURL(/#topic-results$/);
    await expect(page.locator('#topic-results')).toBeInViewport();
    const holdouts = 'repeated 20% station holdouts';
    await expect(page.locator('[aria-labelledby="topic-methods"]')).toContainText(holdouts);
    const result =
      'In nested leave-one-station-out validation, the graph model reached R² = 0.38 for specific conductance, compared with 0.02 for the spline GAM. For pH, the graph model reached R² = 0.12, compared with 0.02 for Elastic Net.';
    await expect(page.locator('[aria-labelledby="topic-results"]')).toContainText(result);
    await page.goto('/cv/');
    const position = page.locator('[data-cv-position="water-quality"]');
    await expect(position).toContainText(result);
    await expect(position).toContainText(holdouts);

    await page.goto('/research/number-theory/');
    await expect(page.locator('a[href="#topic-results"]')).toHaveCount(0);
  });
});

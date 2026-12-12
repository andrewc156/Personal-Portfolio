import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const { affiliation, contact } = parse(readFileSync('src/data/profile.yaml', 'utf8')) as {
  affiliation: string;
  contact: { email: string; linkedin: string; github: string };
};

const links = [
  { name: 'Email', href: `mailto:${contact.email}` },
  { name: 'LinkedIn', href: contact.linkedin },
  { name: 'GitHub', href: contact.github },
];

test.use({ reducedMotion: 'reduce' });

for (const viewport of [
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
]) {
  test(`the first screen introduces Andrew’s role and university at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const intro = page.getByRole('region', { name: 'Andrew Chincea', exact: true });
    const role = intro.getByText(
      `I’m an undergraduate in mathematics and data science at ${affiliation}.`,
    );
    await expect(role).toBeInViewport({ ratio: 1 });
    await expect(intro.getByRole('list', { name: 'Keywords' }).getByRole('listitem')).toHaveCount(
      4,
    );
    await expect(intro.locator('[data-hero-map]')).toBeInViewport();
  });
}

test('homepage intro contact icons have accessible names and profile destinations', async ({
  page,
}) => {
  await page.goto('/');
  const intro = page.getByRole('region', { name: 'Andrew Chincea', exact: true });
  const contacts = intro.getByRole('list', { name: 'Contact links', exact: true });
  await expect(contacts.getByRole('link')).toHaveCount(links.length);

  for (const { name, href } of links) {
    const link = contacts.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', href);
    const icon = link.locator('svg');
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect(icon).toHaveAttribute('focusable', 'false');
  }
});

test.describe('on a narrow homepage without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });

  test('contact icons keep 44px targets and work in keyboard order', async ({
    page,
    browserName,
  }) => {
    // macOS WebKit uses Option+Tab to include links in sequential focus navigation.
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    await page.goto('/');
    const contacts = page.getByRole('list', { name: 'Contact links', exact: true });
    for (const { name, href } of links) {
      const link = contacts.getByRole('link', { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', href);
      const target = await link.boundingBox();
      expect(target?.width, `${name} target width`).toBeGreaterThanOrEqual(44);
      expect(target?.height, `${name} target height`).toBeGreaterThanOrEqual(44);
    }

    const email = contacts.getByRole('link', { name: 'Email', exact: true });
    const linkedin = contacts.getByRole('link', { name: 'LinkedIn', exact: true });
    const github = contacts.getByRole('link', { name: 'GitHub', exact: true });
    await email.focus();
    await page.keyboard.press(tab);
    await expect(linkedin).toBeFocused();
    await page.keyboard.press(tab);
    await expect(github).toBeFocused();
    await page.keyboard.press(`Shift+${tab}`);
    await expect(linkedin).toBeFocused();
    await page.keyboard.press(`Shift+${tab}`);
    await expect(email).toBeFocused();
  });
});

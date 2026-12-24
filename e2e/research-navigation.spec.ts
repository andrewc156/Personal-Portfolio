import { expect, test } from '@playwright/test';
import { AREAS } from './content';

test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });

test('without JavaScript, legacy seeds stay on home and the introduction links to RiverNets', async ({
  page,
}) => {
  await page.goto('/?seed=1234');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link')).toHaveCount(4);
  const research = nav.getByRole('link', { name: 'Research' });
  await expect(research).toHaveAttribute('href', '#research');
  await research.press('Enter');
  await expect(page).toHaveURL('/?seed=1234#research');
  await expect(page.locator('#research')).toBeInViewport();

  const project = page.locator('#mission').getByRole('link', { name: /RiverNets/ });
  await expect(project).toHaveAttribute('href', '/research/water-quality/');
  await project.press('Enter');
  await expect(page).toHaveURL('/research/water-quality/');
  await expect(page.locator('#topic-methods')).toBeVisible();
  await expect(page.locator('#topic-results')).toBeVisible();
});

test('the main navigation and every topic breadcrumb share the research index', async ({
  page,
}) => {
  const nav = page.getByRole('navigation', { name: 'Main' });
  const research = nav.getByRole('link', { name: 'Research' });
  await page.goto('/cv/');
  await expect(research).toHaveAttribute('href', '/research/');
  await expect(research).not.toHaveAttribute('aria-current');
  await research.press('Enter');
  await expect(page).toHaveURL('/research/');
  await expect(research).toHaveAttribute('href', '/research/');
  await expect(research).toHaveAttribute('aria-current', 'page');
  await expect(research).toHaveCSS('text-decoration-line', 'underline');

  const description = await page.locator('meta[name="description"]').getAttribute('content');
  for (const { id, data } of AREAS) {
    expect(description?.toLowerCase()).toContain(data.title.toLowerCase());
    await page.goto(`/research/${id}/`);
    await expect(research).toHaveAttribute('href', '/research/');
    await expect(research).toHaveAttribute('aria-current', 'location');
    await expect(research).toHaveCSS('text-decoration-line', 'underline');
    const breadcrumb = page.getByRole('main').getByRole('link', { name: 'Research', exact: true });
    await expect(breadcrumb).toHaveAttribute('href', '/research/');
    await breadcrumb.press('Enter');
    await expect(page).toHaveURL('/research/');
  }
});

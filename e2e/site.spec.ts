import { test, expect, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parse } from 'yaml';
import { AREAS, readYamlDir, RIVERNETS_PDF, RIVERNETS_POSTER } from './content';

/**
 * F2 content and pages: Garden filters and deep links, no-JS fallback, keyboard,
 * research pages and thumbnails, citations, CV, About, drafts hidden in the
 * production build, and the forbidden-words grep over dist/.
 * Runs against `astro preview` of the production build (playwright.config.ts).
 */

interface WorkYaml {
  type: string;
  title?: string;
  date?: string;
  end?: string;
  ongoing?: boolean;
  status?: string;
  venue?: string;
  authors: string[];
  links?: Record<string, string>;
  tags?: string[];
  draft: boolean;
  confirmed: boolean;
}

const ROOT = process.cwd();
const WORK_DIR = join(ROOT, 'src/content/work');

const ALL_WORK = readYamlDir<WorkYaml>(WORK_DIR);
const PUBLIC_WORK = ALL_WORK.filter((w) => !w.data.draft);
const DRAFT_WORK = ALL_WORK.filter((w) => w.data.draft);
const PROFILE = parse(readFileSync(join(ROOT, 'src/data/profile.yaml'), 'utf8')) as {
  cv_pdf?: string;
  site: { source_url: string };
  contact: { email: string; github: string; linkedin: string; orcid?: string };
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON = `(${MONTHS.join('|')}) \\d{4}`;
const MON_YYYY = new RegExp(`^${MON}$`);
/** "Mon YYYY", "Mon YYYY – Mon YYYY" or "Mon YYYY – Present". */
const DATE_TEXT = new RegExp(`^${MON}( – (${MON}|Present))?$`);
const FORBIDDEN = /TODO|TBD|lorem|placeholder/i;
/** Detect North American phone numbers without embedding private contact data. */
const PHONE =
  /(?<![\d,])(?:\+?1[ .-]?)?(?:\([2-9]\d{2}\)|[2-9]\d{2})[ .-]?[2-9]\d{2}[ .-]?\d{4}(?!\d)/;

/**
 * Titles and descriptions mark inline math as `$k$` and superscript as `^th^`; the page
 * shows the bare letters (in <i> and <sup>).
 */
const plain = (s = '') => s.replace(/\$([^$\n]+)\$|\^([^^\s]+)\^/g, (_m, a, b) => a ?? b);

/** Expected display text of an item's date (or status) in Garden rows and citations. */
function dateText(w: WorkYaml): string {
  if (w.status === 'submitted') return 'Submitted';
  if (!w.date) return '';
  const fmt = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
  if (w.ongoing) return `${fmt(w.date)} – Present`;
  if (w.end && w.end.slice(0, 7) !== w.date.slice(0, 7)) return `${fmt(w.date)} – ${fmt(w.end)}`;
  return fmt(w.date);
}
const PAGES = [
  '/',
  '/garden/',
  '/research/',
  ...AREAS.map((a) => `/research/${a.id}/`),
  RIVERNETS_POSTER,
  '/cv/',
  '/about/',
];
/** Every page, for the site-wide phone and References checks. */
const ALL_PAGES = [
  ...PAGES,
  '/rising-water/',
  '/rising-water/terrain/',
  '/this-page-does-not-exist/',
];

async function expectNoSeriousAxe(page: Page, label: string): Promise<void> {
  // Let entry transitions finish before scanning.
  await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => a.timeline instanceof DocumentTimeline)
        .map((a) => a.finished.catch(() => undefined)),
    );
  });
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    bad.map((v) => `${label}: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target).join(', ')}`),
  ).toEqual([]);
}

/** Email (mailto), GitHub and LinkedIn from profile.yaml; no ORCID and no phone link. */
async function expectContactLinks(scope: Locator): Promise<void> {
  const c = PROFILE.contact;
  await expect(scope.getByRole('link', { name: c.email, exact: true })).toHaveAttribute(
    'href',
    `mailto:${c.email}`,
  );
  for (const url of [c.github, c.linkedin]) {
    await expect(scope.locator(`a[href="${url}"]`)).toHaveCount(1);
    await expect(scope.locator(`a[href="${url}"]`)).toBeVisible();
  }
  await expect(scope.locator('a[href^="tel:"]')).toHaveCount(0);
  await expect(scope.locator('a')).toHaveCount(3);
}

function visibleRows(page: Page) {
  return page.locator('[data-work-row]:visible');
}

test.describe('content files', () => {
  test('the nine confirmed items remain published with their expected work types', () => {
    const confirmedItems = {
      'paper-kth-power-divisor': 'paper',
      'poster-fractal-laplacian-2025': 'poster',
      'poster-rivernets-analytics-day-2026': 'poster',
      'project-askscrappy': 'project',
      'project-nyc-subway': 'project',
      'project-owlpath': 'project',
      'project-personal-portfolio': 'project',
      'project-rising-water': 'project',
      'talk-maa-southeastern-2026': 'talk',
    };
    for (const [id, type] of Object.entries(confirmedItems)) {
      expect(PUBLIC_WORK.find((w) => w.id === id)?.data, id).toMatchObject({
        type,
        confirmed: true,
      });
    }
    for (const w of PUBLIC_WORK) {
      expect(w.data.title, w.id).toBeTruthy();
      const submittedPaper = w.data.type === 'paper' && w.data.status === 'submitted';
      if (['paper', 'preprint', 'poster', 'talk'].includes(w.data.type) && !submittedPaper)
        expect(w.data.date, w.id).toBeTruthy();
    }
    const manuscript = PUBLIC_WORK.find((w) => w.id === 'paper-kth-power-divisor');
    expect(manuscript?.data).toMatchObject({
      status: 'submitted',
      authors: ['Tsz Ho Chan', 'Andrew Chincea'],
    });
  });

  test('the original research areas include the merged water-quality and RiverNets topic', () => {
    const ids = AREAS.map((a) => a.id);
    expect(ids).toEqual(
      expect.arrayContaining(['water-quality', 'number-theory', 'spectral-fractals']),
    );
    expect(ids).not.toContain('tda-rivernets');
    const rising = ALL_WORK.find((w) => w.id === 'project-rising-water');
    expect(rising?.data.tags).toEqual([]);
  });
});

test.describe('garden', () => {
  test('lists every published item once, with rows per §4.1', async ({ page }) => {
    await page.goto('/garden/');
    await expect(page.getByRole('heading', { level: 1, name: 'Work', exact: true })).toBeVisible();
    await expect(page.locator('.garden__lede')).toHaveText(
      'Submitted work first, then newest to oldest.',
    );
    const rows = page.locator('[data-work-row]');
    await expect(rows).toHaveCount(PUBLIC_WORK.length);
    const ids = await rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id));
    expect([...ids].sort()).toEqual(PUBLIC_WORK.map((w) => w.id).sort());

    for (const w of PUBLIC_WORK) {
      const row = page.locator(`[data-work-row][data-id="${w.id}"]`);
      await expect(row.locator('.work-row__type')).toBeVisible();
      await expect(row.locator('.work-row__title')).toHaveText(plain(w.data.title));
      const typeFont = await row
        .locator('.work-row__type')
        .evaluate((e) => getComputedStyle(e).fontFamily);
      expect(typeFont).toMatch(/Plex Mono|monospace/);
      const expected = dateText(w.data);
      if (expected) await expect(row.locator('.work-row__date')).toHaveText(expected);
      else await expect(row.locator('.work-row__date')).toHaveCount(0);
      if (w.data.status) await expect(row.locator('time')).toHaveCount(0);
      for (const t of await row.locator('time').all()) await expect(t).toHaveText(MON_YYYY);
      // Order inside the row: type tag → title → description → date.
      const order = await row.evaluate((el) =>
        ['.work-row__type', '.work-row__title', '.work-row__desc', '.work-row__date']
          .map((s) => el.querySelector(s))
          .filter((n): n is Element => n !== null)
          .map((n) => Array.from(el.querySelectorAll('*')).indexOf(n)),
      );
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  test('only Garden rows that link to a research area identify that destination', async ({
    page,
  }) => {
    await page.goto('/garden/');

    for (const { id, data } of PUBLIC_WORK) {
      const row = page.locator(`[data-work-row][data-id="${id}"]`);
      const links = row.getByRole('link');
      const link = links.first();
      const cue = row.getByText('View research area', { exact: true });
      const resources = Object.values(data.links ?? {}).filter(Boolean);
      const firstTag = data.tags?.[0];

      if (resources.length > 0) {
        const text = data.links?.posterText;
        const hasAlternate = text && resources.some((href) => href !== text);
        await expect(links).toHaveCount(hasAlternate ? 2 : 1);
        if (hasAlternate) {
          await expect(links.nth(1)).toHaveAttribute('href', text);
          await expect(link).not.toHaveAttribute('href', text);
        }
        await expect(link).toBeVisible();
        expect(resources, id).toContain(await link.getAttribute('href'));
        await expect(cue).toHaveCount(0);
      } else if (firstTag) {
        await expect(links).toHaveCount(1);
        await expect(cue).toBeVisible();
        await expect(link).toHaveAccessibleName(/View research area/);
        await expect(link).toHaveAttribute('href', `/research/${firstTag}/`);
      } else {
        await expect(links).toHaveCount(0);
        await expect(cue).toHaveCount(0);
      }
    }
  });

  test('phone filters fit in one row per group and keep full accessible names', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/garden/');
    await page.evaluate(() => document.fonts.ready);
    const filters = page.getByRole('navigation', { name: 'Filter work' });
    for (const group of await filters.getByRole('group').all()) {
      const tops = await group
        .getByRole('link')
        .evaluateAll((links) => links.map((link) => Math.round(link.getBoundingClientRect().top)));
      expect(new Set(tops).size).toBe(1);
    }
    const area = filters.getByRole('link', { name: 'Water-quality prediction on river networks' });
    await expect(area).toBeVisible();
    await expect(area).toHaveText('Water quality', { useInnerText: true });
    await area.click();
    await expect(page).toHaveURL('/garden/?tag=water-quality');
    await expect(area).toHaveAttribute('aria-current', 'true');
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(area).toHaveText('Water-quality prediction on river networks', {
      useInnerText: true,
    });
    await expect(area).toHaveAttribute('aria-current', 'true');
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    for (const javaScriptEnabled of [true, false]) {
      test.describe(`Garden on touch, ${colorScheme}, JS ${javaScriptEnabled}`, () => {
        test.use({
          colorScheme,
          javaScriptEnabled,
          hasTouch: true,
          viewport: { width: 375, height: 812 },
        });

        test('distinguishes direct links, research links and plain rows before tapping', async ({
          page,
        }) => {
          await page.goto('/garden/?type=project');
          expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
          for (const id of [
            'owlpath',
            'personal-portfolio',
            'rising-water',
            'nyc-subway',
            'askscrappy',
          ]) {
            const row = page.locator(`[data-id="project-${id}"]`);
            const linked = id !== 'askscrappy';
            await expect(row).toBeVisible();
            await expect(row.getByRole('link')).toHaveCount(linked ? 1 : 0);
            await expect(row.locator('.work-row__title')).toHaveCSS(
              'text-decoration-line',
              linked ? 'underline' : 'none',
            );
          }
          const paper = page.locator('[data-id="paper-kth-power-divisor"]');
          if (javaScriptEnabled) {
            await expect(paper).toBeHidden();
            await page.getByRole('link', { name: 'All types' }).tap();
          }
          await expect(paper.getByText('View research area')).toBeVisible();
          await expect(paper.getByRole('link')).toHaveAttribute('href', '/research/number-theory/');
        });
      });
    }
  }

  test('the filtered Garden opens the RiverNets poster PDF by keyboard', async ({ page }) => {
    await page.goto('/');
    const researchLink = page
      .locator('#research')
      .getByRole('link', { name: 'Water-quality prediction on river networks', exact: true });
    await researchLink.evaluate((link) =>
      link.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    await researchLink.click();
    await page.getByRole('link', { name: 'Browse work in this area' }).click();
    await expect(page).toHaveURL(/\/garden\/\?tag=water-quality$/);

    const poster = visibleRows(page).getByRole('link', { name: /RiverNets:.*View PDF/ });
    await expect(poster.getByText('View PDF', { exact: true })).toBeVisible();
    await expect(poster).toHaveAttribute('href', RIVERNETS_PDF);
    // Browsers may open a PDF viewer or start a download. Both request the document.
    const [navigation] = await Promise.all([
      page.waitForRequest(RIVERNETS_PDF),
      poster.press('Enter'),
    ]);
    expect(navigation.isNavigationRequest()).toBe(true);
  });

  test('a poster without a file still opens its research area by keyboard', async ({ page }) => {
    await page.goto('/garden/?tag=spectral-fractals');
    const poster = visibleRows(page).getByRole('link', {
      name: /Fractal Laplacian.*View research area/,
    });
    await poster.press('Enter');
    await expect(page).toHaveURL('/research/spectral-fractals/');
  });

  test('type chips filter and update ?type=', async ({ page }) => {
    await page.goto('/garden/');
    const types = [...new Set(PUBLIC_WORK.map((w) => w.data.type))];
    for (const t of types) {
      const chip = page.locator(`a[data-filter="type"][data-value="${t}"]`);
      await chip.click();
      await expect(page).toHaveURL(new RegExp(`[?&]type=${t}(&|$)`));
      await expect(chip).toHaveAttribute('aria-current', 'true');
      await expect(visibleRows(page)).toHaveCount(
        PUBLIC_WORK.filter((w) => w.data.type === t).length,
      );
    }
    await page.locator('a[data-filter="type"][data-value=""]').click();
    await expect(visibleRows(page)).toHaveCount(PUBLIC_WORK.length);
    await expect(page).toHaveURL(/\/garden\/$/);
  });

  test('area chips filter and update ?tag=, combined with type', async ({ page }) => {
    await page.goto('/garden/');
    for (const a of AREAS) {
      await page.locator(`a[data-filter="tag"][data-value="${a.id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`[?&]tag=${a.id}(&|$)`));
      const expected = PUBLIC_WORK.filter((w) => (w.data.tags ?? []).includes(a.id)).length;
      await expect(visibleRows(page)).toHaveCount(expected);
      await expect(page.locator('[data-garden-empty]')).toBeVisible({ visible: expected === 0 });
    }
  });

  test('deep links ?type= and ?tag= open filtered, and back/forward restores', async ({ page }) => {
    const t = PUBLIC_WORK[0].data.type;
    await page.goto(`/garden/?type=${t}`);
    await expect(visibleRows(page)).toHaveCount(
      PUBLIC_WORK.filter((w) => w.data.type === t).length,
    );
    await expect(page.locator(`a[data-filter="type"][data-value="${t}"]`)).toHaveAttribute(
      'aria-current',
      'true',
    );

    for (const a of AREAS) {
      const url = `/garden/?tag=${a.id}`;
      await page.goto(url);
      const expected = PUBLIC_WORK.filter((w) => (w.data.tags ?? []).includes(a.id));
      await expect(visibleRows(page)).toHaveCount(expected.length);
      await expect(page).toHaveURL(url);
      await expect(page.locator('[data-garden-empty]')).toBeVisible({
        visible: expected.length === 0,
      });
      for (const item of expected) {
        await expect(page.locator(`[data-work-row][data-id="${item.id}"]`)).toBeVisible();
      }
      await expect(page.locator(`a[data-filter="tag"][data-value="${a.id}"]`)).toHaveAttribute(
        'aria-current',
        'true',
      );
    }

    await page.goto('/garden/');
    await page.locator(`a[data-filter="type"][data-value="${t}"]`).click();
    await expect(page).toHaveURL(/type=/);
    await page.goBack();
    await expect(page).toHaveURL(/\/garden\/$/);
    await expect(visibleRows(page)).toHaveCount(PUBLIC_WORK.length);
  });

  test('Garden history records only changes to the selected filters', async ({ page }) => {
    const researchPath = '/research/water-quality/';
    const gardenPath = '/garden/?tag=water-quality';
    const areaChip = page.locator('a[data-filter="tag"][data-value="water-quality"]');
    const type = PUBLIC_WORK[0].data.type;
    const typeChip = page.locator(`a[data-filter="type"][data-value="${type}"]`);

    await page.goto(researchPath);
    await page.getByRole('link', { name: 'Browse work in this area' }).click();
    await expect(page).toHaveURL(gardenPath);
    await expect(areaChip).toHaveAttribute('aria-current', 'true');
    const initialLength = await page.evaluate(() => history.length);

    await areaChip.click();
    await areaChip.click();
    expect(await page.evaluate(() => history.length)).toBe(initialLength);

    await page.goBack();
    await expect(page).toHaveURL(researchPath);
    await page.goForward();
    await expect(page).toHaveURL(gardenPath);
    await expect(areaChip).toHaveAttribute('aria-current', 'true');

    await typeChip.click();
    await expect(page).toHaveURL(`/garden/?type=${type}&tag=water-quality`);
    await expect(typeChip).toHaveAttribute('aria-current', 'true');
    await expect(areaChip).toHaveAttribute('aria-current', 'true');
    expect(await page.evaluate(() => history.length)).toBe(initialLength + 1);

    await page.goBack();
    await expect(page).toHaveURL(gardenPath);
    await expect(areaChip).toHaveAttribute('aria-current', 'true');
    await expect(typeChip).not.toHaveAttribute('aria-current', 'true');
  });

  test('history moves focus to the changed area if the reset link or result disappears', async ({
    page,
  }) => {
    await page.goto('/garden/?type=paper');
    const area = page.locator('[data-filter="tag"][data-value="water-quality"]');
    await area.press('Enter');
    const reset = page.getByRole('link', { name: 'Show all work' });
    await reset.focus();
    await expect(reset).toBeFocused();

    await page.goBack();
    await expect(page).toHaveURL('/garden/?type=paper');
    await expect(page.getByRole('link', { name: 'All areas' })).toBeFocused();
    await expect(visibleRows(page)).toHaveCount(1);

    await visibleRows(page).getByRole('link').focus();
    await page.goForward();
    await expect(page).toHaveURL('/garden/?type=paper&tag=water-quality');
    await expect(area).toBeFocused();
    await expect(visibleRows(page)).toHaveCount(0);
  });

  test('Back restores focus for a hidden project and Forward preserves a surviving paper', async ({
    page,
  }) => {
    await page.goto('/garden/?type=paper');
    await page.getByRole('link', { name: 'All types' }).press('Enter');
    await page.locator('[data-id="project-owlpath"] a').focus();
    await page.goBack();
    await expect(page.getByRole('link', { name: 'Papers', exact: true })).toBeFocused();
    await expect(page.locator('[data-garden-status]')).toHaveText(
      `Showing 1 of ${PUBLIC_WORK.length} items`,
    );

    const paper = page.locator('[data-id="paper-kth-power-divisor"] a');
    await paper.focus();
    await page.goForward();
    await expect(page).toHaveURL('/garden/');
    await expect(paper).toBeFocused();
  });

  test('unknown filter values are ignored', async ({ page }) => {
    await page.goto('/garden/?type=nonsense&tag=nope');
    await expect(visibleRows(page)).toHaveCount(PUBLIC_WORK.length);
  });

  // QA-17: known types with nothing listed (e.g. preprint, software, dataset today).
  test('deep link to an unlisted type shows its active chip, a clear action and a plain empty state', async ({
    page,
  }) => {
    const KNOWN = ['preprint', 'paper', 'poster', 'talk', 'project', 'software', 'dataset'];
    const listed = new Set(PUBLIC_WORK.map((w) => w.data.type));
    const unlisted = KNOWN.filter((t) => !listed.has(t));
    test.skip(unlisted.length === 0, 'every known type has listed work');
    for (const t of unlisted) {
      await page.goto(`/garden/?type=${t}`);
      const chip = page.locator(`a[data-filter="type"][data-value="${t}"]`);
      await expect(chip).toBeVisible();
      await expect(chip).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('a[data-filter="type"][data-value=""]')).not.toHaveAttribute(
        'aria-current',
        'true',
      );
      await expect(visibleRows(page)).toHaveCount(0);
      const empty = page.locator('[data-garden-empty]');
      await expect(empty).toBeVisible();
      await expect(empty).toContainText(/Nothing is listed under .+ yet\./);
      await expect(page.locator('[data-garden-status]')).toHaveText(
        `Showing 0 of ${PUBLIC_WORK.length} items`,
      );
    }
    // The clear action drops the type, keeps the area, and hides the unlisted chip.
    const t = unlisted[0];
    await page.goto(`/garden/?type=${t}&tag=${AREAS[0].id}`);
    const clear = page.locator('a[data-garden-clear="type"]:visible');
    await expect(clear).toHaveCount(1);
    await clear.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/garden/\\?tag=${AREAS[0].id}$`));
    await expect(page.locator(`a[data-filter="type"][data-value="${t}"]`)).toBeHidden();
    await expect(page.locator('a[data-filter="type"][data-value=""]')).toBeFocused();
    const expected = PUBLIC_WORK.filter((w) => (w.data.tags ?? []).includes(AREAS[0].id)).length;
    await expect(visibleRows(page)).toHaveCount(expected);
    // Back returns to the unlisted filter with its chip active again.
    await page.goBack();
    await expect(page.locator(`a[data-filter="type"][data-value="${t}"]`)).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  test('ignored filter values are dropped from the address bar', async ({ page }) => {
    await page.goto(`/garden/?type=nonsense&tag=${AREAS[0].id}`);
    await expect(page).toHaveURL(new RegExp(`/garden/\\?tag=${AREAS[0].id}$`));
    await page.goto('/garden/?type=nonsense&tag=nope');
    await expect(page).toHaveURL(/\/garden\/$/);
    await expect(visibleRows(page)).toHaveCount(PUBLIC_WORK.length);
  });

  test('works without JavaScript: every item is shown, even with a filter in the URL', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`/garden/?type=${PUBLIC_WORK[0].data.type}&tag=water-quality`);
    await expect(page.locator('.garden-filters')).toBeHidden();
    await expect(visibleRows(page)).toHaveCount(PUBLIC_WORK.length);
    await expect(page.locator('[data-garden-empty]')).toBeHidden();
    // Chromium still parses <noscript> as raw text when JS is disabled through Playwright,
    // so check the note is in the markup rather than that it is rendered.
    expect(await page.locator('noscript').first().innerHTML()).toContain(
      'Filtering needs JavaScript',
    );
    await ctx.close();
  });

  test('keyboard operable: Tab to a chip, Enter filters, focus stays on the chip', async ({
    page,
  }) => {
    await page.goto('/garden/');
    const t = PUBLIC_WORK[0].data.type;
    const chip = page.locator(`a[data-filter="type"][data-value="${t}"]`);
    let reached = false;
    for (let i = 0; i < 40 && !reached; i++) {
      await page.keyboard.press('Tab');
      reached = await chip.evaluate((el) => el === document.activeElement);
    }
    expect(reached).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`type=${t}`));
    await expect(chip).toBeFocused();
    await expect(visibleRows(page)).toHaveCount(
      PUBLIC_WORK.filter((w) => w.data.type === t).length,
    );
    // Focus ring is visible on the focused chip.
    const outline = await chip.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
  });
  test('filtering is instant: rows change in the same task, nothing animates (F28)', async ({
    page,
  }) => {
    await page.goto('/garden/');
    const r = await page.evaluate(() => {
      const rows = () =>
        Array.from(document.querySelectorAll<HTMLElement>('.garden-list > li')).filter(
          (li) => !li.hidden,
        ).length;
      const before = rows();
      // A visible type/topic chip that isn't active and isn't an "All …" chip.
      const chip = Array.from(document.querySelectorAll<HTMLAnchorElement>('a.chip')).find(
        (c) =>
          c.getAttribute('aria-current') !== 'true' &&
          c.getClientRects().length > 0 &&
          !/all/i.test(c.textContent ?? ''),
      )!;
      chip.click();
      const after = rows(); // same task: no waiting for an animation
      const list = document.querySelector('.garden-list')!;
      const anims = list.getAnimations({ subtree: true }).length;
      return { before, after, anims };
    });
    expect(r.after).not.toBe(r.before);
    expect(r.anims).toBe(0);
  });
});

test.describe('research', () => {
  test('research index lists every area with a summary, related work and illustration', async ({
    page,
  }) => {
    await page.goto('/research/');
    const cards = page.locator('.research-list [data-research-card]');
    await expect(cards).toHaveCount(AREAS.length);
    for (const a of AREAS) {
      const card = page.locator(`.research-list [data-research-card="${a.id}"]`);
      await expect(card.getByRole('link', { name: a.data.title, exact: true })).toHaveAttribute(
        'href',
        `/research/${a.id}/`,
      );
      await expect(card.locator('.research-card__summary')).not.toBeEmpty();
      const related = card.getByRole('link', { name: /^Related work/ });
      await expect(related).toHaveAttribute('href', `/garden/?tag=${a.id}`);
      await expect(related).toHaveAccessibleName(`Related work for ${a.data.title}`);
      const illustration = card.locator(`svg[data-thumb="${a.id}"]`);
      await expect(illustration).toHaveAttribute('aria-hidden', 'true');
      await expect(illustration).toHaveAttribute('focusable', 'false');
      await expect(illustration).toBeVisible();
    }
    await expect(page.locator('.research-list img')).toHaveCount(0);
  });

  test('Related work link filters the Garden', async ({ page }) => {
    const a =
      AREAS.find((x) => PUBLIC_WORK.some((w) => (w.data.tags ?? []).includes(x.id))) ?? AREAS[0];
    await page.goto('/research/');
    const card = page.locator(`.research-list li:has([data-research-card="${a.id}"])`);
    const related = card.getByRole('link', { name: /^Related work/ });
    await related.evaluate((link) => link.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(related).toBeInViewport({ ratio: 1 });
    await related.click();
    await expect(page).toHaveURL(new RegExp(`/garden/\\?tag=${a.id}$`));
    await expect(visibleRows(page)).toHaveCount(
      PUBLIC_WORK.filter((w) => (w.data.tags ?? []).includes(a.id)).length,
    );
  });

  test('thumbnails are deterministic per slug and distinct between slugs', async ({ page }) => {
    await page.goto('/research/');
    const thumbnails: Record<string, string> = {};
    for (const a of AREAS)
      thumbnails[a.id] = await page.locator(`.research-list svg[data-thumb="${a.id}"]`).innerHTML();
    expect(new Set(Object.values(thumbnails)).size).toBe(AREAS.length);
    for (const a of AREAS) {
      await page.goto(`/research/${a.id}/`);
      expect(await page.locator(`svg[data-thumb="${a.id}"]`).innerHTML()).toBe(thumbnails[a.id]);
    }
  });

  test('topic pages name the advisor only when the CV gives one', async ({ page }) => {
    for (const a of AREAS) {
      await page.goto(`/research/${a.id}/`);
      const advisor = page.locator('[data-advisor]');
      if (a.data.advisor) await expect(advisor).toHaveText(a.data.advisor);
      else await expect(advisor).toHaveCount(0);
    }
    const advised = AREAS.filter((a) => a.data.advisor).map((a) => a.id);
    expect(advised).toEqual(expect.arrayContaining(['water-quality', 'number-theory']));
    expect(advised).not.toContain('spectral-fractals');
  });

  test('topic pages have description, related work, and no empty Methods section', async ({
    page,
  }) => {
    for (const a of AREAS) {
      await page.goto(`/research/${a.id}/`);
      await expect(
        page.getByRole('heading', { level: 1, name: a.data.title, exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 2, name: 'About', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 2, name: 'Related work', exact: true }),
      ).toBeVisible();
      const methods = page.getByRole('heading', { level: 2, name: 'Methods', exact: true });
      if ((await methods.count()) > 0)
        await expect(page.locator('section:has(#topic-methods) li').first()).toBeVisible();
      const tagged = PUBLIC_WORK.filter((w) => (w.data.tags ?? []).includes(a.id));
      await expect(page.locator('[data-citation]')).toHaveCount(tagged.length);
      await expect(
        page.getByRole('link', { name: 'Browse work in this area', exact: false }),
      ).toHaveAttribute('href', `/garden/?tag=${a.id}`);
    }
  });

  test('the water-quality (RiverNets) page links to /rising-water/', async ({ page }) => {
    await page.goto('/research/water-quality/');
    await expect(page.locator('[data-rising-water-link] a[href="/rising-water/"]')).toBeVisible();
  });
});

test.describe('citations', () => {
  test('Andrew in bold, Mon YYYY dates, venue italic, buttons only for existing links', async ({
    page,
  }) => {
    for (const path of ['/cv/', ...AREAS.map((a) => `/research/${a.id}/`)]) {
      await page.goto(path);
      const cites = page.locator('[data-citation]');
      const n = await cites.count();
      for (let i = 0; i < n; i++) {
        const c = cites.nth(i);
        const id = await c.getAttribute('data-id');
        const w = ALL_WORK.find((x) => x.id === id);
        expect(w, `${path}: citation ${id} is a known item`).toBeDefined();
        if (!w) continue;
        await expect(
          c.locator('strong').filter({ hasText: /^Andrew( Dumitru)? Chincea$/ }),
        ).toHaveCount(1);
        const weight = await c
          .locator('strong')
          .first()
          .evaluate((e) => Number(getComputedStyle(e).fontWeight));
        expect(weight).toBeGreaterThanOrEqual(600);
        for (const t of await c.locator('time').all()) await expect(t).toHaveText(MON_YYYY);
        if (w.data.status === 'submitted') {
          // "Submitted" replaces the date and the venue.
          await expect(c.locator('.citation__status')).toHaveText('Submitted');
          await expect(c.locator('time')).toHaveCount(0);
          await expect(c.locator('.citation__venue')).toHaveCount(0);
        } else if (w.data.date) {
          await expect(c.locator('[data-date-range]')).toHaveText(dateText(w.data));
        }
        await expect(c.locator('.citation__title')).toHaveText(plain(w.data.title));
        const venue = c.locator('.citation__venue');
        if ((await venue.count()) > 0) {
          expect(await venue.evaluate((e) => e.tagName)).toBe('EM');
        }
        const existing = Object.entries(w.data.links ?? {}).filter(([k, v]) => k !== 'site' && v);
        await expect(c.locator('.link-btn')).toHaveCount(existing.length);
        for (const href of await c
          .locator('a')
          .evaluateAll((els) => els.map((e) => e.getAttribute('href')))) {
          expect(href, `${path}: ${id}`).toBeTruthy();
        }
      }
    }
  });

  test('topic citations never link back to their own page', async ({ page }) => {
    for (const { id } of AREAS) {
      const path = `/research/${id}/`;
      await page.goto(path);
      await expect(page.locator(`[data-citation] a[href="${path}"]`)).toHaveCount(0);
    }
  });
});

test.describe('selected work', () => {
  test.use({ javaScriptEnabled: false });

  test('three illustrated projects link to their destinations without JavaScript', async ({
    page,
  }) => {
    await page.goto('/');
    const section = page.locator('#work');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Selected work');
    const projects = section.getByRole('listitem');
    await expect(projects).toHaveCount(3);
    const expected = [
      ['project-rising-water', 'Rising water', '/rising-water/'],
      ['project-owlpath', 'OwlPath', 'https://andrewc156.github.io/OwlPath/'],
      [
        'project-nyc-subway',
        'NYC subway delays',
        'https://github.com/andrewc156/MTA-Major-Incidents-vs-Weather-and-Ridership',
      ],
    ];
    const prints = new Set<string>();
    for (const [index, [id, title, url]] of expected.entries()) {
      const item = projects.nth(index);
      await expect(item).toHaveAttribute('data-id', id);
      const link = item.getByRole('link');
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', url);
      await expect(link.getByRole('heading', { level: 3 })).toHaveText(title);
      await expect(link.locator('p')).not.toBeEmpty();
      const art = link.locator('svg[data-project-art]');
      await expect(art).toBeVisible();
      await expect(art).toHaveAttribute('aria-hidden', 'true');
      await expect(art).toHaveAttribute('focusable', 'false');
      prints.add(await art.innerHTML());
    }
    expect(prints.size).toBe(expected.length);
    await expect(section.locator('[data-id="project-nyc-subway"] p')).toHaveText(
      'How do snowfall and ridership relate to subway disruptions?',
    );
    await section.getByRole('link', { name: 'All work' }).press('Enter');
    await expect(page).toHaveURL('/garden/');
    await expect(visibleRows(page)).toHaveCount(PUBLIC_WORK.length);
  });

  test('Work and the CV describe project scope on screen and in print', async ({ page }) => {
    for (const path of ['/garden/', '/cv/']) {
      await page.goto(path);
      for (const media of ['screen', 'print'] as const) {
        await page.emulateMedia({ media });
        await expect(page.getByText(/prerequisite map for KSU computing programs/)).toBeVisible();
        await expect(
          page.getByText(/MTA major-incident records for 2015–2024.*ridership.*from 2020 onward/),
        ).toBeVisible();
      }
    }
  });

  test('the homepage keeps project and archive links in keyboard order', async ({ page }) => {
    await page.goto('/');
    const archive = page.getByRole('link', { name: 'All work', exact: true });
    await archive.focus();
    for (const name of ['Rising water', 'OwlPath', 'NYC subway delays']) {
      await page.keyboard.press('Tab');
      await expect(
        page.locator('#work').getByRole('link', { name: new RegExp('^' + name) }),
      ).toBeFocused();
    }
  });
});

test.describe('cv and about', () => {
  test('CV is generated from content, in CV section order', async ({ page }) => {
    await page.goto('/cv/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Curriculum vitae', exact: true }),
    ).toBeVisible();
    const h2s = await page
      .locator('main h2')
      .evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()));
    expect(h2s).toEqual([
      'Contact', // visually hidden, labels the contact links
      'Education',
      'Research interests',
      'Publications and preprints',
      'Research experience',
      'Presentations',
      'Projects',
      'Technical skills',
      'Work experience',
    ]);
    const edu = page.locator('[data-cv-education]');
    await expect(edu.getByText('Kennesaw State University', { exact: true })).toBeVisible();
    await expect(edu).toContainText('Marietta, GA');
    await expect(edu).toContainText('Expected May 2028');
    await expect(edu).toContainText('Real Analysis');

    const research = page.locator('[data-cv-research]');
    const positions = AREAS.filter((a) => a.data.position);
    await expect(research.locator('[data-cv-position]')).toHaveCount(positions.length);
    for (const a of positions) {
      const entry = research.locator(`[data-cv-position="${a.id}"]`);
      await expect(entry.locator('h3 [data-date-range]')).toHaveText(DATE_TEXT);
      await expect(entry.locator('li')).toHaveCount(a.data.position?.highlights?.length ?? 0);
      if (a.data.advisor) await expect(entry).toContainText(`Advisor: ${a.data.advisor}`);
      else await expect(entry).not.toContainText('Advisor');
      await expect(entry.getByRole('link', { name: a.data.title, exact: true })).toHaveAttribute(
        'href',
        `/research/${a.id}/`,
      );
    }
    for (const [area, date] of [
      ['water-quality', 'Aug 2026 – Present'],
      ['number-theory', 'Aug 2025 – Present'],
      ['spectral-fractals', 'Aug 2024 – May 2025'],
    ]) {
      await expect(
        research.locator(`[data-cv-position="${area}"] h3 [data-date-range]`),
      ).toHaveText(date);
    }

    // The submitted manuscript, with "Submitted" in place of a date.
    const pubs = page.locator('section:has(#cv-publications) [data-citation]');
    await expect(pubs).toHaveCount(1);
    await expect(pubs).toContainText(
      'Tsz Ho Chan and Andrew Chincea. Largest kth-Power Divisor of a Random Integer. Submitted.',
    );
    // Typeset as in the CV: italic k, superscript "th".
    await expect(pubs.locator('.citation__title i')).toHaveText('k');
    await expect(pubs.locator('.citation__title sup')).toHaveText('th');

    await expect(page.locator('section:has(#cv-presentations) [data-citation]')).toHaveCount(
      PUBLIC_WORK.filter((w) => ['talk', 'poster'].includes(w.data.type)).length,
    );
    await expect(page.locator('section:has(#cv-projects) [data-citation]')).toHaveCount(
      PUBLIC_WORK.filter((w) => w.data.type === 'project').length,
    );
    const job = page.locator('[data-cv-job]');
    await expect(job).toHaveCount(1);
    await expect(job.locator('h3')).toContainText(
      'Graduation Services Student Assistant (Federal Work-Study)',
    );
    await expect(job.locator('[data-date-range]')).toHaveText('Aug 2026 – Present');
    await expect(job).toContainText('Office of the Registrar');

    const hasPresentations = PUBLIC_WORK.some((w) => ['talk', 'poster'].includes(w.data.type));
    await expect(
      page.getByRole('heading', { level: 2, name: 'Presentations', exact: true }),
    ).toHaveCount(hasPresentations ? 1 : 0);
    const hasProjects = PUBLIC_WORK.some((w) =>
      ['project', 'software', 'dataset'].includes(w.data.type),
    );
    await expect(
      page.getByRole('heading', { level: 2, name: 'Projects', exact: true }),
    ).toHaveCount(hasProjects ? 1 : 0);
  });

  test('CV PDF link appears only if the file exists', async ({ page }) => {
    await page.goto('/cv/');
    const pdf = (PROFILE.cv_pdf ?? '').trim();
    let exists = false;
    if (pdf && !/^https?:/.test(pdf)) {
      try {
        exists = statSync(join(ROOT, 'public', pdf.replace(/^\/+/, ''))).isFile();
      } catch {
        exists = false;
      }
    }
    await expect(page.locator('[data-cv-pdf]')).toHaveCount(exists || /^https?:/.test(pdf) ? 1 : 0);
  });

  test('About shows the bio and the contact links', async ({ page }) => {
    await page.goto('/about/');
    await expect(page.getByRole('heading', { level: 1, name: 'About', exact: true })).toBeVisible();
    await expect(page.locator('.about__bio')).toContainText('Kennesaw State University');
    // First-person bio with the confirmed REU/PhD interest (DECISIONS #85, #86).
    await expect(page.locator('.about__bio')).toContainText(
      "I'm an undergraduate at Kennesaw State University",
    );
    await expect(page.locator('.about__bio')).toContainText(
      "I'm interested in PhD programs and in mathematics and data science REUs.",
    );
    await expect(page.locator('.about__bio')).not.toContainText(/apply/i);
    await expect(
      page.getByRole('heading', { level: 2, name: 'Contact', exact: true }),
    ).toBeVisible();
    await expectContactLinks(page.locator('.about__contact'));
  });

  test('home shows Contact with the profile links and hides empty Teaching', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#contact')).toBeVisible();
    await expect(page.locator('#contact p')).toContainText(
      'I’m interested in PhD programs and in mathematics and data science REUs.',
    );
    await expect(page.locator('#contact').getByRole('link', { name: 'Email me' })).toHaveAttribute(
      'href',
      `mailto:${PROFILE.contact.email}`,
    );
    // No teaching content exists, so the section is not rendered at all.
    await expect(page.locator('#teaching')).toHaveCount(0);
  });

  test('CV shows the contact links and no downloadable CV', async ({ page }) => {
    await page.goto('/cv/');
    await expectContactLinks(page.locator('[data-cv-contact]'));
    expect((PROFILE.cv_pdf ?? '').trim()).toBe('');
    await expect(page.locator('[data-cv-pdf]')).toHaveCount(0);
  });
});

test.describe('published navigation without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('RiverNets has a direct poster link on Work, Research and CV and a text summary on Research', async ({
    page,
    request,
  }) => {
    const loads: string[] = [];
    page.on('request', (req) => {
      if (new URL(req.url()).pathname === RIVERNETS_PDF) loads.push(req.url());
    });
    await page.goto('/garden/');
    await expect(page.getByRole('link', { name: /RiverNets:.*View PDF/ })).toHaveAttribute(
      'href',
      RIVERNETS_PDF,
    );

    for (const path of ['/cv/', '/research/water-quality/']) {
      await page.goto(path);
      const citation = page.locator('[data-citation]').filter({ hasText: 'RiverNets:' });
      const poster = citation.getByRole('link', { name: 'Poster (PDF)', exact: true });
      await expect(poster).toBeVisible();
      await expect(poster).toHaveAttribute('href', RIVERNETS_PDF);
      if (path === '/cv/') await expect(page.getByText('Read poster summary')).toHaveCount(0);
    }
    const toggle = page.getByText('Read poster summary', { exact: true });
    const summary = page.getByText(/26 stations in the Colorado River Basin/);
    await expect(summary).toBeHidden();
    await toggle.press('Enter');
    await expect(summary).toBeVisible();
    await expect(
      page.getByText(/improved predictions for specific conductance and pH/),
    ).toBeVisible();
    await toggle.press('Space');
    await expect(summary).toBeHidden();
    expect(loads).toEqual([]);

    const response = await request.get(RIVERNETS_PDF, { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/^application\/pdf\b/);
    const bytes = await response.body();
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(bytes.equals(readFileSync(join(ROOT, 'public', RIVERNETS_PDF)))).toBe(true);
  });

  test('home links reach every published page and local fragments have targets', async ({
    page,
  }) => {
    const { listRoutes } = createRequire(import.meta.url)('../scripts/lighthouse-budgets.cjs') as {
      listRoutes(dir: string): string[];
    };
    const basePath = (process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '');
    const home = basePath ? `/${basePath}/` : '/';
    const published = new Set(
      listRoutes(join(ROOT, 'dist'))
        .filter((route) => route !== '/404.html')
        .map((route) => home + route.slice(1)),
    );
    const reached = new Set([home]);
    const targets = new Map<string, Set<string>>();
    const fragments: { from: string; to: URL }[] = [];

    // Set iterators visit newly discovered routes as well. Only visible links provide incoming paths.
    for (const path of reached) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      const origin = new URL(page.url()).origin;
      targets.set(
        path,
        new Set(await page.locator('[id]').evaluateAll((els) => els.map((el) => el.id))),
      );
      const links = await page.locator('a[href]').evaluateAll((els) =>
        els.map((el) => ({
          href: new URL(el.getAttribute('href')!, el.baseURI).href,
          visible: el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible',
        })),
      );
      for (const link of links) {
        const to = new URL(link.href);
        if (to.origin !== origin) continue;
        if (published.has(to.pathname) && link.visible) reached.add(to.pathname);
        if (to.hash && !(to.pathname === home + 'rising-water/' && to.hash === '#mask=basin')) {
          fragments.push({ from: path, to });
        }
      }
    }

    expect(
      [...published].filter((path) => !reached.has(path)),
      'published pages with no path from home',
    ).toEqual([]);
    for (const { from, to } of fragments) {
      expect(
        targets.get(to.pathname)?.has(decodeURIComponent(to.hash.slice(1))),
        `${from} links to ${to.pathname}${to.hash}`,
      ).toBe(true);
    }
  });
});

test.describe('production build hygiene', () => {
  test('no draft items or Draft badges in the build', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('[data-draft-badge]')).toHaveCount(0);
      for (const w of DRAFT_WORK) await expect(page.locator(`[data-id="${w.id}"]`)).toHaveCount(0);
      const text = await page.locator('body').innerText();
      expect(text).not.toContain('Title needed');
    }
  });

  for (const { id, name, url } of [
    { id: 'project-owlpath', name: 'OwlPath', url: 'https://andrewc156.github.io/OwlPath/' },
    {
      id: 'project-nyc-subway',
      name: 'NYC subway delays',
      url: 'https://github.com/andrewc156/MTA-Major-Incidents-vs-Weather-and-Ridership',
    },
    {
      id: 'project-personal-portfolio',
      name: 'Personal portfolio',
      url: 'https://andrewchincea.com/',
    },
  ]) {
    test(`${name} links to its published project from the Garden and CV`, async ({ page }) => {
      for (const path of ['/garden/', '/cv/']) {
        await page.goto(path);
        const projectLink = page.locator(`[data-id="${id}"] a[href="${url}"]`);
        await expect(projectLink).toBeVisible();
      }
    });
  }

  test('no phone number, tel: link or References section on any page (DECISIONS #68)', async ({
    page,
  }) => {
    for (const path of ALL_PAGES) {
      await page.goto(path);
      // Visible text plus every link target and meta value (not script or asset hashes).
      const text = [
        await page.locator('body').innerText(),
        ...(await page
          .locator('[href], meta[content]')
          .evaluateAll((els) =>
            els.map((e) => e.getAttribute('href') ?? e.getAttribute('content') ?? ''),
          )),
      ].join('\n');
      expect(PHONE.test(text), `${path}: phone number on the page`).toBe(false);
      await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
      await expect(page.getByRole('heading', { name: /references/i })).toHaveCount(0);
    }
  });

  test('visible text in dist/ has no TODO, TBD, lorem or placeholder', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.html')) files.push(p);
      }
    };
    walk(join(ROOT, 'dist'));
    expect(files.length).toBeGreaterThan(0);
    const hits: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf8')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ');
      const m = FORBIDDEN.exec(text);
      if (m) hits.push(`${f}: ${text.slice(Math.max(0, m.index - 40), m.index + 40)}`);
    }
    expect(hits).toEqual([]);
  });

  test('pages have no empty labels or empty list items', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      const empties = await page.locator('main').evaluate((m) => {
        // Read the rendered labels inside disclosures as well as the ones visible on load.
        for (const details of m.querySelectorAll('details')) details.open = true;
        return Array.from(
          m.querySelectorAll('li, dt, dd, time, em, strong, .work-row__title, .citation__title'),
        )
          .filter(
            (e) => (e as HTMLElement).innerText.trim() === '' && e.querySelector('svg') === null,
          )
          .map((e) => e.outerHTML.slice(0, 80));
      });
      expect(empties, path).toEqual([]);
    }
  });
});

test.describe('F19c editorial polish', () => {
  test('Rising water introduces formation and merging without losing grid provenance', async ({
    page,
  }) => {
    await page.goto('/rising-water/');
    const { width, height } = JSON.parse(
      readFileSync(join(ROOT, 'public/data/colorado/meta.json'), 'utf8'),
    ) as { width: number; height: number };
    const lead = page.locator('.rw__lede');
    await expect(lead).toContainText('Raise the water level to see lakes form in the valleys.');
    await expect(lead).toContainText('When two lakes meet, the older one survives.');
    await expect(page.locator('#how-to-read')).toContainText('The lowest lake’s bar never ends.');
    await expect(page.locator('#about-data')).toContainText(
      `same ${width} × ${height} elevation grid`,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /barcode follows the lakes as they form in valleys and merge/,
    );
    const explainer = page.locator('#how-to-read');
    await expect(explainer).toContainText('sublevel-set filtration');
    await expect(explainer).toContainText(
      'if every height changes by at most ε, the barcode changes by at most ε in bottleneck distance.',
    );
    await expect(explainer).toContainText(
      'Only bars of length at most 2ε can appear or disappear.',
    );
    await expect(explainer).toContainText(
      'The order of the elevations determines which lakes merge',
    );
    await expect(explainer).toContainText('Their difference is its persistence in metres');
    await expect(explainer).toContainText(
      'The same lakes merge at the same elevations, so the barcode stays the same',
    );
  });

  test('home research and source links are readable and usable without JavaScript', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto('/');
      const research = page.locator('#research');
      await expect(research.getByRole('link', { name: 'Overview' })).toHaveAttribute(
        'href',
        '/research/',
      );
      for (const area of AREAS) {
        await expect(
          research.getByRole('link', { name: area.data.title, exact: true }),
        ).toHaveAttribute('href', `/research/${area.id}/`);
      }
      const sources = page.locator('#open-science');
      const disclosure = sources.locator('summary');
      await expect(disclosure).toHaveText('Open science');
      await expect(sources.locator('ul')).toBeHidden();
      await disclosure.press('Enter');
      await expect(sources.locator('ul')).toBeVisible();
      await expect(sources.getByRole('link', { name: 'Site source' })).toHaveAttribute(
        'href',
        PROFILE.site.source_url,
      );
      await expect(sources.getByRole('link', { name: 'Data pipeline' })).toHaveAttribute(
        'href',
        /\/pipeline$/,
      );
      await expect(sources.getByRole('link', { name: 'Persistence engine' })).toHaveAttribute(
        'href',
        /\/src\/lib\/tda$/,
      );
    } finally {
      await context.close();
    }
  });

  test('home Contact stays readable and keyboard navigable without JavaScript', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto('/#contact');
      const contact = page.locator('#contact');
      const email = contact.getByRole('link', { name: 'Email me', exact: true });
      await expect(email).toHaveAttribute('href', `mailto:${PROFILE.contact.email}`);
      await expect(email).toBeInViewport();
      await page.locator('#open-science summary').focus();
      await page.keyboard.press('Tab');
      await expect(email).toBeFocused();
      for (const width of [375, 768, 1280]) {
        await page.setViewportSize({ width, height: 812 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `home at ${width}px`).toBeLessThanOrEqual(0);
        expect((await email.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
    } finally {
      await context.close();
    }
  });
});

test.describe('accessibility', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`axe: 0 serious/critical on F2 pages (${colorScheme})`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme });
      const page = await ctx.newPage();
      for (const path of [...PAGES, '/garden/?tag=water-quality']) {
        await page.goto(path);
        await expectNoSeriousAxe(page, `${path} ${colorScheme}`);
      }
      await ctx.close();
    });
  }

  test('no horizontal overflow at 375px', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const page = await ctx.newPage();
    for (const path of PAGES) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    await ctx.close();
  });
});

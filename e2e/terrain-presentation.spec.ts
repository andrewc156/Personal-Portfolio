import { expect, test } from '@playwright/test';

const terrain = '/rising-water/terrain/?seed=1';
test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

test('water level announces the same half steps the slider displays', async ({ page }) => {
  await page.goto(terrain);
  await page.getByRole('button', { name: 'Art settings', exact: true }).click();
  const slider = page.getByRole('slider', { name: 'Water level' });
  const output = page.locator('output[for="hero-level"]');
  for (const [key, expected] of [
    ['Home', '0%'],
    ['ArrowRight', '0.5%'],
    ['ArrowRight', '1%'],
    ['End', '100%'],
    ['ArrowLeft', '99.5%'],
  ]) {
    await slider.press(key);
    await expect(output).toBeVisible();
    await expect(output).toHaveText(expected);
    await expect(slider).toHaveAttribute('aria-valuetext', expected);
    await expect(page.locator('[data-hero-summary]')).toContainText(`${expected} through playback`);
  }
});

test('a failed terrain module leaves the still illustration without dead controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let blocked = false;
  await page.route('**/_astro/Hero.astro_*.js', async (route) => {
    blocked = true;
    await route.abort();
  });
  await page.goto('/rising-water/terrain/?seed=42');
  expect(blocked).toBe(true);
  const art = page.locator('[data-hero]');
  await expect(art.getByRole('img', { name: /Still illustration/ })).toBeVisible();
  const readout = art.locator('[data-hero-readout]');
  await expect(readout).toBeVisible();
  await expect(readout).toHaveText('A still picture. The interactive terrain could not load.', {
    useInnerText: true,
  });
  await expect(art.locator('[data-hero-strip-box]')).toBeHidden();
  await expect(art.getByRole('button')).toHaveCount(0);
  await expect(page.locator('#hero-keys')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Art settings', exact: true })).toBeDisabled();
  await expect(readout).not.toContainText('needs JavaScript', { useInnerText: true });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const [width, height, presses, metres] of [
      [375, 812, 7, 860],
      [1280, 800, 4, 920],
    ]) {
      test(`the live elevation stays clear of tick text at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(terrain);
        await page.evaluate(() => document.fonts.ready);
        const art = page.locator('[data-hero-ready]');
        const labels = await art.locator('[data-hero-strip]').evaluateHandle((canvas) => {
          if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing strip');
          const ctx = canvas.getContext('2d')!;
          const frame: { text: string; left: number; right: number }[] = [];
          const clear = ctx.clearRect.bind(ctx);
          const draw = ctx.fillText.bind(ctx);
          ctx.clearRect = (...args) => {
            frame.length = 0;
            clear(...args);
          };
          ctx.fillText = (text, x, y) => {
            const bounds = ctx.measureText(text);
            frame.push({
              text: text.replace(/\s/g, ' '),
              left: x - bounds.actualBoundingBoxLeft,
              right: x + bounds.actualBoundingBoxRight,
            });
            draw(text, x, y);
          };
          return frame;
        });
        const checkLevel = async (level: number) => {
          await expect(art.locator('[data-hero-readout]')).toContainText(`Level ${level} m`);
          await expect
            .poll(() => labels.evaluate((frame) => frame.map((label) => label.text)))
            .toContain(`${level} m`);
          const frame = (await labels.jsonValue()).sort((a, b) => a.left - b.left);
          expect(frame.length).toBeGreaterThanOrEqual(3);
          for (let i = 1; i < frame.length; i++)
            expect(frame[i - 1].right).toBeLessThan(frame[i].left);
        };
        await art.press('End');
        await checkLevel(1000);
        for (let i = 0; i < presses; i++) await art.press('ArrowLeft');
        await checkLevel(metres);
        await art.press('Home');
        await checkLevel(0);
        await art.press('ArrowRight');
        await checkLevel(20);
      });
    }

    test('enlarged text leaves the map, guide and keyboard controls clear of the drawer', async ({
      page,
    }) => {
      await page.goto(terrain);
      const gear = page.getByRole('button', { name: 'Art settings', exact: true });
      const panel = page.locator('#settings-panel');
      const art = page.locator('[data-hero]');
      for (const scale of [175, 200]) {
        await page.evaluate((size) => {
          document.documentElement.style.fontSize = `${size}%`;
        }, scale);
        for (const open of [true, false]) {
          if (open) await gear.press('Enter');
          else await page.keyboard.press('Escape');
          await expect(panel).toBeVisible({ visible: open });
          const limit = open ? (await panel.boundingBox())!.x : 1280;
          for (const selector of [
            '[data-hero-map]',
            '[data-hero-strip]',
            '.hero__caption',
            '#hero-keys',
          ]) {
            const el = page.locator(selector);
            await expect(el).toBeVisible();
            const box = (await el.boundingBox())!;
            expect(box.width).toBeGreaterThan(300);
            expect(box.x + box.width).toBeLessThanOrEqual(limit);
            expect(await el.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
          }
          await expect(art.getByRole('button')).toHaveCount(3);
          await art.focus();
          for (const button of await art.getByRole('button').all()) {
            await page.keyboard.press('Tab');
            await expect(button).toBeFocused();
            await expect(button).toBeInViewport();
            expect(
              await button.evaluate((el) => {
                const box = el.getBoundingClientRect();
                return (
                  document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el
                );
              }),
            ).toBe(true);
          }
        }
      }
    });

    test.describe('narrow touch sheet', () => {
      test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
      for (const scale of [200, 300]) {
        test(`the selected diagram name fits beside the native arrow at ${scale}% text`, async ({
          page,
        }) => {
          await page.goto(terrain);
          await page.evaluate((size) => {
            document.documentElement.style.fontSize = `${size}%`;
          }, scale);
          await page.getByRole('button', { name: 'Art settings', exact: true }).tap();
          const view = page.getByRole('combobox', { name: 'View', exact: true });
          await view.selectOption('diagram');
          await view.scrollIntoViewIfNeeded();
          await expect(view).toBeInViewport();
          const size = await view.evaluate(async (el) => {
            if (!(el instanceof HTMLSelectElement)) throw new Error('Missing View selector');
            await document.fonts.ready;
            const css = getComputedStyle(el);
            const ctx = document.createElement('canvas').getContext('2d')!;
            ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
            const text = el.selectedOptions[0].label;
            return {
              text,
              fontSize: parseFloat(css.fontSize),
              textWidth: ctx.measureText(text).width,
              available:
                el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - 24,
            };
          });
          expect(size.text).toBe('Persistence diagram');
          expect(size.fontSize).toBeGreaterThanOrEqual(24);
          expect(size.textWidth).toBeLessThanOrEqual(size.available);
        });
      }
    });
  });
}

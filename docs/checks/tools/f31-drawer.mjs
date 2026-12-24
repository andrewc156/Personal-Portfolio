import { chromium, webkit } from 'playwright';
import { writeFileSync } from 'node:fs';
const summary = [];
const baseURL = 'http://localhost:4321';
for (const kind of [chromium, webkit]) {
  const browser = await kind.launch();
  try {
    for (const [width, height] of [
      [1280, 560],
      [1280, 800],
      [375, 640],
    ])
      for (const motion of ['no-preference', 'reduce'])
        for (const scope of ['.site-header', 'main']) {
          const page = await browser.newPage({
            baseURL,
            reducedMotion: motion,
            viewport: { width, height },
          });
          page.setDefaultTimeout(4500);
          await page.goto('/rising-water/terrain/');
          await page.waitForSelector('[data-hero-ready]');
          const toggle = page.locator(scope + ' button[aria-controls="settings-panel"]');
          await toggle.focus();
          await page.keyboard.press('Enter');
          await page.waitForSelector('#settings-panel:visible');
          await page.waitForTimeout(320);
          await page.evaluate(() =>
            window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
          );
          const status = () =>
            toggle.evaluate((b) => {
              const r = b.getBoundingClientRect(),
                h = document.querySelector('.site-header'),
                s = getComputedStyle(h);
              return [
                window.scrollY,
                s.position,
                Math.round(h.getBoundingClientRect().top),
                b === document.activeElement,
                b.matches(':focus-visible'),
                Math.round(r.top),
                Math.round(r.bottom),
                r.bottom > 0 && r.top < window.innerHeight,
              ];
            });
          const opened = await status();
          await page.keyboard.press('Escape');
          const start = await status();
          await page.waitForTimeout(700);
          const closed = await status();
          await page.waitForTimeout(200);
          const final = await status();
          const data = {
            engine: kind.name(),
            width,
            height,
            motion,
            scope,
            opened,
            start,
            closed,
            final,
          };
          console.log(JSON.stringify(data));
          summary.push(data);
          await page.close();
        }
  } finally {
    await browser.close();
  }
}
writeFileSync(
  'docs/checks/F31/attempt-' + (process.env.F31_ATTEMPT || '1') + '/drawer.report.json',
  JSON.stringify(summary, null, 2) + '\n',
);

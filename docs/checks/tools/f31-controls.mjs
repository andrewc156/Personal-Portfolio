import { chromium, webkit } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { computeH0 } from '../../../src/lib/tda/h0.ts';
const dir = 'docs/checks/F31/attempt-' + (process.env.F31_ATTEMPT || '1') + '/';
const ref = JSON.parse(readFileSync('public/data/colorado/barcode.json', 'utf8'));
const baseURL = 'http://localhost:4321',
  terrain = '/rising-water/terrain/',
  ex = '/rising-water/';
const observations = [],
  issues = [];
const probe = async (label, f) => {
  try {
    const note = await f();
    console.log(label, note);
    observations.push({ label, note });
  } catch (e) {
    issues.push({ label, message: e.message.slice(0, 360) });
    console.log(label, 'ERROR', e.message.slice(0, 360));
  }
};
for (const kind of [chromium, webkit]) {
  const browser = await kind.launch();
  try {
    const page = await browser.newPage({
      baseURL,
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(7000);
    page.on('pageerror', (e) =>
      issues.push({ label: 'runtime error', message: e.message.slice(0, 150) }),
    );
    const hero = page.locator('[data-hero]');
    const root = page.locator('[data-explorer]');
    const ready = async (h = true) =>
      page.waitForSelector(h ? '[data-hero-ready]' : '[data-explorer][data-ready="true"]', {
        state: 'attached',
      });
    const frames = async (n) =>
      page.evaluate(
        (n) =>
          new Promise((r) => {
            let count = 0;
            function frame() {
              if (++count === n) r();
              else requestAnimationFrame(frame);
            }
            requestAnimationFrame(frame);
          }),
        n,
      );
    const sample = async (h) =>
      page.evaluate(async (h) => {
        const r = document.querySelector(h ? '[data-hero]' : '[data-explorer]');
        const target = h ? r.__hero : r.__explorer;
        const start = target.frames;
        const ticks = [];
        await new Promise((done) => {
          const capture = (t) => {
            ticks.push(t);
            if (ticks.length < 242) requestAnimationFrame(capture);
            else done();
          };
          requestAnimationFrame(capture);
        });
        const delta = ticks
          .slice(1)
          .map((t, i) => t - ticks[i])
          .sort((a, b) => a - b);
        return {
          rendered: target.frames - start,
          p50: +delta[120].toFixed(2),
          p95: +delta[228].toFixed(2),
          max: +delta.at(-1).toFixed(2),
        };
      }, h);
    await probe(kind.name() + ' legacy history', async () => {
      await page.goto('/about/');
      const length = await page.evaluate(() => history.length);
      await page.goto('/?mode=pond&seed=42&ref=a&ref=b#hero-title', { waitUntil: 'commit' });
      await page.waitForURL(baseURL + terrain + '?seed=42&ref=a&ref=b#hero-title');
      await ready();
      assert.equal(await page.evaluate(() => history.length), length + 1);
      assert.equal(await hero.getAttribute('data-seed'), '42');
      assert.equal(await hero.evaluate((e) => e.__hero.progress), 0.45);
      await page.goBack();
      assert.equal(page.url(), baseURL + '/about/');
      await page.goForward();
      await ready();
      assert.equal(await hero.getAttribute('data-seed'), '42');
      assert.equal(await page.evaluate(() => history.length), length + 1);
      for (const id of ['mission', 'work', 'research', 'open-science', 'contact', '%6dission']) {
        await page.goto('/?mode=pond&seed=42#' + id);
        assert.equal(new URL(page.url()).pathname, '/');
        assert.equal(await page.locator('#' + decodeURIComponent(id) + ':visible').count(), 1);
        assert.equal(await page.locator('canvas').count(), 0);
      }
      return 'single history entry, duplicate parameters, five home fragments and encoded Mission';
    });
    await probe(kind.name() + ' archive labels', async () => {
      const empty = () =>
        page
          .locator('main')
          .evaluate(
            (el) =>
              [
                ...el.querySelectorAll('li,dt,dd,time,em,strong,.work-row__title,.citation__title'),
              ].filter((x) => !x.innerText.trim() && !x.querySelector('svg')).length,
          );
      await page.goto('/');
      const closed = await empty();
      await page.locator('#open-science summary').click();
      const expanded = await empty();
      assert.equal(expanded, 0);
      assert.equal(await page.locator('#open-science li a:visible').count(), 3);
      await page.goto('/garden/?type=poster&tag=water-quality');
      await page.waitForFunction(
        () => document.querySelectorAll('[data-work-row]:not([hidden])').length === 1,
      );
      assert.equal(
        await page.locator('[data-work-row]:visible').getAttribute('data-id'),
        'poster-rivernets-analytics-day-2026',
      );
      await page.locator('[data-filter="type"][data-value=""]').press('Enter');
      await page.locator('[data-filter="tag"][data-value=""]').press('Enter');
      await page.waitForFunction(
        () => document.querySelectorAll('[data-work-row]:not([hidden])').length === 9,
      );
      return { closed, expanded, filter: 'poster + water quality, then 9' };
    });
    await probe(kind.name() + ' seeded rows', async () => {
      const rows = [];
      for (const [width, seed] of [
        [1280, 42],
        [375, 25],
        [320, 700],
      ]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(terrain + '?seed=' + seed);
        await ready();
        await frames(3);
        const a = await hero.evaluate((el) => {
          const h = el.__hero;
          return {
            seed: h.settings.seed,
            progress: h.progress,
            grid: h.grid,
            heights: [...h.t.heights],
            rows: h.drawnRows.map((x) => [
              x.birth,
              x.death,
              x.birthCell,
              x.deathCell,
              x.mergedInto,
            ]),
            min: h.settings.minPersistence,
            max: h.settings.maxBars,
          };
        });
        assert.equal(a.seed, seed);
        assert.equal(a.progress, 0.45);
        assert(a.heights.length <= 40000);
        const bars = computeH0(new Float32Array(a.heights), a.grid.W, a.grid.H).bars;
        const birth = (x, y) => x.birth - y.birth || x.birthCell - y.birthCell;
        const expected = bars
          .filter((x) => x.death - x.birth >= a.min)
          .sort((x, y) => y.death - y.birth - (x.death - x.birth) || birth(x, y))
          .slice(0, a.max)
          .sort(birth);
        assert.deepEqual(
          a.rows,
          expected.map((x) => [x.birth, x.death, x.birthCell, x.deathCell, x.mergedInto]),
        );
        rows.push([width, seed, a.grid, a.rows.length]);
      }
      return rows;
    });
    await probe(kind.name() + ' terrain playback', async () => {
      await page.setViewportSize({ width: 375, height: 490 });
      await page.goto(terrain + '?seed=42');
      await ready();
      await frames(4);
      assert.equal(await hero.getAttribute('data-running'), 'false');
      const controls = page.locator('.hero__bar');
      await controls.locator('[data-hero-play]').click();
      await page.waitForSelector('[data-hero][data-running="true"]');
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await frames(10);
      const onScreen = await hero.evaluate((el) => el.getBoundingClientRect().bottom > 0);
      if (!onScreen) assert.equal(await hero.getAttribute('data-running'), 'false');
      await page.evaluate(() => scrollTo(0, 0));
      await frames(8);
      assert.equal(await hero.getAttribute('data-running'), 'true');
      await controls.locator('[data-hero-play]').click();
      await controls.getByRole('button', { name: 'Animation settings' }).click();
      await page.locator('#hero-view').selectOption('islands');
      assert.match(await page.locator('[data-hero-caption]').innerText(), /An island appears/);
      await page.locator('#hero-view').selectOption('diagram');
      await page.locator('#hero-pacing').selectOption('linear');
      await page.locator('#hero-show-barcode').uncheck();
      assert.equal(await page.locator('[data-hero-strip]').isVisible(), false);
      await page.locator('#hero-show-barcode').check();
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#settings-panel').isVisible(), false);
      return {
        offscreenTested: !onScreen,
        controls: 'Play / Pause, island and diagram, linear, strip, Escape',
      };
    });
    await probe(kind.name() + ' Colorado data and Show', async () => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(ex);
      await ready(false);
      await frames(4);
      const visual = await root.evaluate((el) => {
        const e = el.__explorer;
        return {
          rows: e.result.bars
            .filter((x) => x.death - x.birth >= 1)
            .map((x) => [
              x.birth,
              Number.isFinite(x.death) ? x.death : null,
              x.birthCell,
              x.deathCell,
              x.mergedInto,
            ]),
          ms: el.dataset.computeMs,
          match: el.dataset.match,
          bytes: performance
            .getEntriesByType('resource')
            .filter((x) => x.name.includes('/data/colorado/'))
            .reduce((s, x) => s + x.encodedBodySize, 0),
        };
      });
      assert.equal(visual.match, 'true');
      assert(+visual.ms < 500);
      assert.deepEqual(
        visual.rows,
        ref.bi.map((x, i) => [ref.b[i], ref.d[i], x, ref.di[i], ref.mi[i]]),
      );
      const order = visual.rows
        .filter((x) => x[1] !== null)
        .sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
      await page.locator('#lakes summary').click();
      const rows = await page
        .locator('[data-lake-row]')
        .evaluateAll((rs) =>
          rs.map((r) => [
            +r.dataset.lakeRow,
            ...[...r.querySelectorAll('[data-m]')].map((el) => +el.dataset.m),
          ]),
        );
      assert.equal(rows.length, 21);
      assert.deepEqual(
        rows.slice(1),
        order.slice(0, 20).map(([b, d, bi]) => [bi, d - b, b, d]),
      );
      const [birth, death, cell] = order[2];
      await page.locator('[data-lake-cell="' + cell + '"]').press('Enter');
      await frames(4);
      assert.equal(await root.getAttribute('data-selected'), String(cell));
      const level = await root.evaluate((el) => el.__explorer.level);
      assert(level >= birth && level < death);
      assert.equal(
        await page.evaluate(() => document.activeElement.hasAttribute('data-ex-stage')),
        true,
      );
      await page.locator('[data-ex-units="ft"]').click();
      assert.match(await page.locator('[data-ex-card-text]').innerText(), /ft/);
      await page.locator('[data-ex-view="diagram"]').click();
      await page.locator('#ex-places').check();
      await page.locator('#ex-basin').check();
      await page.waitForFunction(() => location.hash === '#mask=basin');
      await page.locator('#ex-speed').selectOption('2');
      await page.locator('#ex-pacing').selectOption('linear');
      return {
        ms: visual.ms,
        encoded: visual.bytes,
        bars: visual.rows.length,
        rows: rows.length,
        thirdRank: cell,
        level,
        death,
      };
    });
    if (kind === chromium) {
      for (const h of [true, false])
        await probe(h ? 'Chromium terrain frames' : 'Chromium Colorado frames', async () => {
          await page.setViewportSize({ width: 1280, height: 800 });
          await page.emulateMedia({ reducedMotion: 'no-preference' });
          await page.goto(h ? terrain + '?seed=42' : ex);
          await ready(h);
          await frames(28);
          const stats = await sample(h);
          if (h && stats.p95 > 22) issues.push({ label: 'terrain frames', message: stats });
          assert(stats.rendered > 200);
          return stats;
        });
    }
  } finally {
    await browser.close();
  }
}
writeFileSync(dir + 'controls.report.json', JSON.stringify({ observations, issues }, null, 2));
if (issues.length) process.exitCode = 1;

import { chromium, webkit } from 'playwright';
const baseURL = 'http://localhost:4321';
const terrain = '/rising-water/terrain/?seed=42';
const ex = '/rising-water/';
const browsers = [chromium, webkit];
for (const kind of browsers) {
  console.log(kind.name());
  const b = await kind.launch({ headless: true });
  const p = await b.newPage({ baseURL, viewport: { width: 1280, height: 720 } });
  p.setDefaultTimeout(5000);
  const wait = async (ms = 120) => {
    await p.waitForTimeout(ms);
  };
  const ready = async (url) => {
    await p.goto(url);
    await p.waitForSelector(
      url === terrain ? '[data-hero-ready]' : '[data-explorer][data-ready="true"]',
    );
    await p.evaluate(() => document.fonts.ready);
  };
  try {
    await ready(terrain);
    await p.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'));
    const hero = p.locator('[data-hero]');
    const scroll = () => p.evaluate(() => window.scrollY);
    const seq = [['start', await scroll(), await hero.boundingBox()]];
    await hero.focus();
    seq.push(['focus', await scroll()]);
    for (const key of ['Space', 'ArrowRight', 'ArrowLeft', 'n', 'Space', 'Space']) {
      await p.keyboard.press(key);
      seq.push([
        key,
        await scroll(),
        await hero.getAttribute('data-state'),
        await hero.getAttribute('data-seed'),
      ]);
    }
    console.log('hero keyboard', seq);
    await p.setViewportSize({ width: 1280, height: 900 });
    await ready(ex);
    await p.evaluate(() => document.querySelector('[data-explorer]').__explorer.setPlaying(false));
    const map = p.locator('[data-ex-map]'),
      stage = p.locator('[data-ex-stage]'),
      root = p.locator('[data-explorer]');
    const log = async (name) => {
      const box = await map.boundingBox();
      const cell = await root.getAttribute('data-hover-cell');
      console.log(
        name,
        'top',
        box.y,
        'scrollY',
        await scroll(),
        'cell',
        cell,
        'cursor',
        await root.getAttribute('data-cursor-cell'),
      );
    };
    await map.scrollIntoViewIfNeeded();
    const box = await map.boundingBox();
    const point = [box.x + box.width * 0.6, box.y + box.height * 0.4];
    await p.mouse.move(...point);
    await wait(60);
    await log('pointer60');
    await p.mouse.move(box.x + box.width * 0.4, point[1]);
    await wait(60);
    await log('pointer40');
    await stage.focus();
    await log('focused');
    await p.keyboard.press('Enter');
    await log('enter');
    for (const key of ['ArrowRight', 'ArrowRight']) {
      await p.keyboard.press(key);
      await wait(450);
      await log('cursor');
    }
    await p.mouse.move(...point);
    await wait();
    await log('same viewport point');
    const nextBox = await map.boundingBox();
    await p.mouse.move(point[0] + 5, point[1] + 2);
    await p.mouse.move(nextBox.x + nextBox.width * 0.6, nextBox.y + nextBox.height * 0.4);
    await wait();
    await log('same map point');
    await ready(ex);
    await p.evaluate(() => document.querySelector('[data-explorer]').__explorer.setPlaying(false));
    await stage.focus();
    for (const key of [
      'Enter',
      'ArrowRight',
      'Shift+ArrowDown',
      'PageUp',
      'Home',
      'ArrowLeft',
      'End',
    ])
      await p.keyboard.press(key);
    await wait(700);
    const c = Number(await root.getAttribute('data-cursor-cell'));
    const pixel = () =>
      p.evaluate((c) => {
        const cv = document.querySelector('[data-ex-map]');
        const w = cv.width,
          h = cv.height;
        const col = c % 326,
          row = Math.floor(c / 326);
        const old = [
          Math.floor(((col + 0.5) * w * 0.999) / 326),
          Math.floor(((row + 0.5) * h * 0.999) / 414),
        ];
        const adjusted = [
          Math.floor(((col * 30 + Math.min(30, 9769 - col * 30) / 2) * w) / 9769),
          Math.floor(((row * 30 + Math.min(30, 12408 - row * 30) / 2) * h) / 12408),
        ];
        const sample = (xy) => [...cv.getContext('2d').getImageData(...xy, 1, 1).data];
        return { w, h, c, old, adjusted, oldColor: sample(old), actualColor: sample(adjusted) };
      }, c);
    console.log('pixel on', await pixel());
    await p.keyboard.press('Escape');
    await wait();
    console.log('pixel off', await pixel());
    for (const hold of [true, false]) {
      await p.setViewportSize({ width: 1280, height: 560 });
      await ready(terrain);
      const gear = p.locator('.site-header [data-settings-toggle]'),
        panel = p.locator('#settings-panel');
      const state = (label) =>
        p.evaluate((label) => {
          const header = document.querySelector('.site-header');
          const b = header.getBoundingClientRect();
          return [
            label,
            window.scrollY,
            Math.round(b.y),
            getComputedStyle(header).position,
            document.documentElement.scrollHeight,
            document.activeElement.getAttribute('aria-label') || document.activeElement.id,
          ];
        }, label);
      await gear.click();
      await wait(400);
      await p.evaluate(() =>
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
      );
      if (hold)
        await panel.evaluate((el) =>
          el.addEventListener(
            'settings:toggle',
            () => {
              for (const a of el.getAnimations()) {
                a.pause();
                a.currentTime = Number(a.effect?.getTiming().duration) / 2;
              }
            },
            { once: true },
          ),
        );
      const seq = [await state('open')];
      await p.keyboard.press('Escape');
      seq.push(await state('Esc'));
      await wait(30);
      seq.push(await state('30ms'));
      if (hold) await panel.evaluate((el) => el.getAnimations().forEach((a) => a.play()));
      for (const ms of [40, 100, 100, 240]) {
        await wait(ms);
        seq.push(await state('+' + ms));
      }
      console.log('drawer hold', hold, seq);
    }
  } finally {
    await b.close();
  }
}

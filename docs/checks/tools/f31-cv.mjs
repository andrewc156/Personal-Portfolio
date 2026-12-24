import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const attempt = process.env.F31_ATTEMPT || '1';
const dir = 'docs/checks/tools/.pw-results/f31-' + attempt + '/print/';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const pages = [];
  for (const format of ['Letter', 'A4']) {
    const parts = [];
    let count, dimensions;
    for (const colorScheme of ['light', 'dark']) {
      const p = await browser.newPage({ baseURL: 'http://localhost:4321', colorScheme });
      await p.addInitScript((theme) => localStorage.setItem('theme', theme), colorScheme);
      await p.goto('/cv/');
      await p.emulateMedia({ media: 'print', colorScheme });
      await p.evaluate(() => document.fonts.ready);
      const pdf = dir + format + '-' + colorScheme + '.pdf';
      await p.pdf({
        path: pdf,
        format,
        printBackground: true,
        displayHeaderFooter: false,
        preferCSSPageSize: false,
      });
      const info = execFileSync('pdfinfo', [pdf], { encoding: 'utf8' });
      count = Number(info.match(/^Pages:\s+(\d+)/m)[1]);
      const all = execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' })
        .split('\f')
        .filter((s) => s.trim());
      const text = all.join('\n').replace(/\s+/g, ' ');
      console.log(
        format,
        colorScheme,
        count,
        all.map((x) => x.trim().length),
        'characters',
      );
      assert.equal(count, all.length);
      assert(!/Skip to content|Art settings|Change theme|Print CV/i.test(text));
      for (const s of [
        'Chincea',
        'Kennesaw',
        'RiverNets',
        'OwlPath',
        'Subway',
        'AskScrappy',
        'Water',
        'Mathematics',
      ])
        if (!text.includes(s)) console.log('check printed term', s);
      const images = [];
      for (let n = 1; n <= count; n++) {
        const img = execFileSync(
          'pdftoppm',
          ['-f', String(n), '-l', String(n), '-singlefile', '-r', '72', '-png', pdf],
          { maxBuffer: 6 * 1024 * 1024 },
        );
        dimensions = await sharp(img).metadata();
        images.push(img);
        parts.push({
          input: img,
          top: (dimensions.height + 10) * (colorScheme === 'light' ? 0 : 1),
          left: (n - 1) * (dimensions.width + 10),
        });
      }
      await p.close();
    }
    await sharp({
      create: {
        width: (dimensions.width + 10) * count,
        height: (dimensions.height + 10) * 2,
        channels: 3,
        background: '#ababab',
      },
    })
      .composite(parts)
      .png()
      .toFile(dir + format + '.png');
  }
} finally {
  await browser.close();
}

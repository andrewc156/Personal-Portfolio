import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';
const attempt = process.env.F31_ATTEMPT || '1';
const dir = 'docs/checks/F31/attempt-' + attempt + '/';
const sheets = 'docs/checks/tools/.pw-results/f31-' + attempt + '/sheets/';
mkdirSync(sheets, { recursive: true });
const groups = readdirSync(dir)
  .filter((x) => x.endsWith('-light.png'))
  .map((x) => x.replace('-light.png', ''));
for (const group of groups) {
  const sides = ['light', 'dark'].map((s) => dir + group + '-' + s + '.png');
  const sizes = await Promise.all(sides.map((s) => sharp(s).metadata()));
  const w = Math.min(980, sizes[0].width);
  const images = await Promise.all(
    sides.map((s) =>
      sharp(s)
        .resize({ width: w, withoutEnlargement: true })
        .png()
        .toBuffer({ resolveWithObject: true }),
    ),
  );
  const h = Math.max(...images.map((x) => x.info.height));
  const pair = await sharp({
    create: { width: 2 * w + 10, height: h, channels: 3, background: '#a0a0a0' },
  })
    .composite(images.map(({ data }, i) => ({ input: data, top: 0, left: i * (w + 10) })))
    .png()
    .toBuffer();
  const pieces = Math.ceil(h / 2470),
    step = Math.ceil(h / pieces);
  for (let i = 0; i < pieces; i++) {
    const top = Math.max(0, i * step - 25);
    await sharp(pair)
      .extract({ left: 0, top, width: 2 * w + 10, height: Math.min(h - top, step + 50) })
      .png()
      .toFile(sheets + group + '-' + (i + 1) + '.png');
  }
}
console.log(groups.length, 'groups', readdirSync(sheets).length, 'views', sheets);

// Regenerate the shared link preview offline with node scripts/og-image.mjs [--out <path>].
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { parse } from 'yaml';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({
  options: { out: { type: 'string', default: 'public/og/social-card.png' } },
});
const out = resolve(root, values.out);
const viewport = { width: 1200, height: 630 };
const profile = parse(await readFile(resolve(root, 'src/data/profile.yaml'), 'utf8'));
const name = profile.display_name?.text?.trim() || profile.full_name?.trim();
if (!name) throw new Error('profile.yaml has no display or full name');

const tokens = await readFile(resolve(root, 'src/styles/tokens.css'), 'utf8');
const river = await readFile(resolve(root, 'src/assets/river.webp'), 'base64');
const font = (path) => readFile(new URL(import.meta.resolve(path)), 'base64');
const serif = await font(
  '@fontsource-variable/source-serif-4/files/source-serif-4-latin-standard-normal.woff2',
);
const mono = await font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2');

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport, offline: true });
  // Keep both lines and the setting sun inside the central 630px for square previews.
  await page.setContent(`<!doctype html><html><head><style>
    ${tokens}
    @font-face {
      font-family: 'Source Serif 4';
      font-weight: 200 900;
      src: url(data:font/woff2;base64,${serif}) format('woff2');
    }
    @font-face {
      font-family: 'IBM Plex Mono';
      src: url(data:font/woff2;base64,${mono}) format('woff2');
    }
    body {
      margin: 0;
      background: var(--color-sky);
      display: grid;
      justify-items: center;
      gap: 20px;
      padding-top: 61px;
    }
    img {
      position: absolute;
      z-index: -1;
      right: 0;
      bottom: 0;
      width: 1494px;
      mask-image: linear-gradient(transparent, black 24%);
    }
    h1 {
      margin: 0;
      color: var(--color-moon);
      font: 400 86px/1.06 var(--font-serif);
      letter-spacing: -0.02em;
    }
    p {
      margin: 0;
      display: flex;
      align-items: center;
      gap: 0.9em;
      color: var(--color-spray);
      font: 400 25px/1.4 var(--font-mono);
      letter-spacing: 0.13em;
      text-transform: uppercase;
    }
    p::before {
      content: '';
      width: 2em;
      height: 3px;
      background: var(--color-sun);
    }
  </style></head><body>
    <img alt="" src="data:image/webp;base64,${river}">
    <h1></h1>
    <p>Mathematics × Data Science</p>
  </body></html>`);
  await page.evaluate(async (name) => {
    document.querySelector('h1').textContent = name;
    await Promise.all([
      document.images[0].decode(),
      ...Array.from(document.fonts, (font) => font.load()),
    ]);
  }, name);

  const screenshot = await page.screenshot({ type: 'png' });
  const png = await sharp(screenshot)
    .png({ palette: true, compressionLevel: 9, effort: 10 })
    .toBuffer();
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, png);
  console.log(
    `wrote ${out} (${viewport.width}×${viewport.height}, ${(png.length / 1024).toFixed(1)} KiB)`,
  );
} finally {
  await browser.close();
}

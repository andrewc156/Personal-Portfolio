// Run from the production build's root. The output path may be outside that tree.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const [output, revision] = process.argv.slice(2);
assert(output && revision, 'Usage: node portfolio-baseline.mjs OUTPUT.json REVISION');
const project = createRequire(path.join(process.cwd(), 'package.json'));
const { chromium } = project('playwright');
const { preview } = await import(pathToFileURL(project.resolve('astro')));
const lexer = project('es-module-lexer');
await lexer.init;

const origin = 'http://127.0.0.1:4321';
const routes = ['/', '/rising-water/'];
const sizes = [[375, 812], [768, 1024], [1280, 800]];
const report = {
  revision, node: process.version, playwright: project('playwright/package.json').version,
  chromium: '', dpr: 1, reducedMotion: 'no-preference',
  geometryFields: ['x', 'y', 'width', 'height'], cases: [], payloads: {},
};

function sizesOf(content) {
  return { raw: Buffer.byteLength(content), gzip9: gzipSync(content, { level: 9 }).length };
}

function totals(files) {
  return files.reduce((sum, file) => ({ raw: sum.raw + file.raw, gzip9: sum.gzip9 + file.gzip9 }),
    { raw: 0, gzip9: 0 });
}

async function asset(key) {
  const url = new URL(key, origin);
  assert.equal(url.origin, origin, `Third-party asset ${key} requires separate accounting`);
  return readFile(path.join('dist', decodeURIComponent(url.pathname)));
}

// Follow unrequested dynamic imports and their dependencies; exclude already-requested shared JS.
async function deferredChunks(initial, inlineModules, route) {
  const seen = new Set(initial);
  const deferred = [];
  async function walk(code, from) {
    for (const item of lexer.parse(code)[0]) {
      if (item.type === 'import-meta') continue;
      assert(item.specifier, `Cannot resolve ${item.type} import in ${from}`);
      const target = new URL(item.specifier, new URL(from, origin));
      assert.equal(target.origin, origin);
      const key = target.pathname + target.search;
      if (seen.has(key)) continue;
      const bytes = await asset(key);
      seen.add(key);
      deferred.push({ path: key, ...sizesOf(bytes) });
      await walk(bytes.toString(), key);
    }
  }
  for (const key of initial) await walk((await asset(key)).toString(), key);
  for (const code of inlineModules) await walk(code, route);
  return deferred.sort((a, b) => a.path.localeCompare(b.path));
}

async function payload(page, html, requests, route) {
  const blocks = await page.evaluate(source => {
    const doc = new DOMParser().parseFromString(source, 'text/html');
    const scripts = [...doc.scripts].filter(s => !s.hasAttribute('src') &&
      ['', 'module', 'text/javascript', 'application/javascript'].includes(s.type));
    return { scripts: scripts.map(s => ({ type: s.type, text: s.textContent })),
      styles: [...doc.querySelectorAll('style')].map(s => s.textContent) };
  }, html);
  async function external(kind) {
    return Promise.all([...requests[kind]].sort().map(async key => ({ path: key, ...sizesOf(await asset(key)) })));
  }
  const inlineJs = blocks.scripts.map(s => sizesOf(s.text));
  const externalJs = await external('script');
  const inlineCss = blocks.styles.map(sizesOf);
  const externalCss = await external('stylesheet');
  const lazy = await deferredChunks(requests.script,
    blocks.scripts.filter(s => s.type === 'module').map(s => s.text), route);
  return {
    scripts: { inline: inlineJs, external: externalJs, initialTotal: totals([...inlineJs, ...externalJs]),
      deferred: lazy, deferredTotal: totals(lazy) },
    styles: { inline: inlineCss, external: externalCss, initialTotal: totals([...inlineCss, ...externalCss]) },
  };
}

function geometry() {
  const root = document.documentElement;
  const selectors = ['body > header', '.site-header', 'main', 'main h1', 'main section', 'main details',
    'footer', '.hero__figure', '[data-hero-map]', '.rw__head', '[data-ex-stage]', '[data-ex-map]',
    '[data-ex-strip]', '[data-ex-card]', '[data-ex-controls]', '#ex-level'];
  const boxes = {};
  for (const el of document.querySelectorAll(selectors.join(','))) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const label = el.id ? `#${el.id}` : el.getAttribute('aria-label') || el.classList[0] || el.tagName.toLowerCase();
    let name = label;
    for (let i = 2; Object.hasOwn(boxes, name); i++) name = `${label} ${i}`;
    boxes[name] = [r.x + scrollX, r.y + scrollY, r.width, r.height].map(Math.round);
  }
  return { height: document.scrollingElement.scrollHeight, width: root.scrollWidth, scrollY,
    dark: (root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark',
    disclosures: [...document.querySelectorAll('main details')].map(d => ({ title: d.querySelector('summary')?.textContent.trim(), open: d.open })), boxes };
}

async function measure(browser, route, width, height, theme) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1,
    isMobile: false, hasTouch: false, colorScheme: theme, reducedMotion: 'no-preference', locale: 'en-US' });
  try {
    const page = await context.newPage();
    const requests = { script: new Set(), stylesheet: new Set() };
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', res => {
      const url = new URL(res.url());
      const kind = res.request().resourceType();
      if (Object.hasOwn(requests, kind)) {
        if (!res.ok() || url.origin !== origin) errors.push(`Asset: ${res.status()} ${url.href}`);
        requests[kind].add(url.pathname + url.search);
      }
    });
    const response = await page.goto(origin + route, { waitUntil: 'load' });
    assert.equal(response.status(), 200);
    assert.equal(new URL(page.url()).pathname, route);
    // Honor existing hydration signals when present. A static replacement needs none.
    await page.waitForFunction(() => {
      const explorer = document.querySelector('[data-explorer][data-ready]');
      const hero = document.querySelector('[data-hero]');
      const legacyMode = document.querySelector('#hero-mode');
      const heroReady = !hero || (legacyMode ? !legacyMode.disabled : hero.hasAttribute('data-hero-ready'));
      return (!explorer || explorer.dataset.ready === 'true') && heroReady;
    }, null, { timeout: 15000 });
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const samples = [];
    for (let i = 0; i < 3; i++) {
      samples.push(await page.evaluate(() => document.scrollingElement.scrollHeight));
      await sleep(150);
    }
    const layout = await page.evaluate(geometry);
    assert(samples.every(value => value === layout.height), `Unsettled height: ${samples} -> ${layout.height}`);
    assert.equal(layout.scrollY, 0);
    assert.equal(layout.dark, theme === 'dark');
    assert.deepEqual(errors, []);
    return { layout, assets: await payload(page, await response.text(), requests, route) };
  } finally {
    await context.close();
  }
}

let server;
let browser;
try {
  server = await preview({ server: { host: '127.0.0.1', port: 4321 }, vite: { preview: { strictPort: true } } });
  assert.equal(server.port, 4321);
  browser = await chromium.launch();
  report.chromium = browser.version();
  for (const route of routes) {
    for (const [width, height] of sizes) {
      const test = { route, viewport: [width, height], themes: {} };
      for (const theme of ['light', 'dark']) {
        const first = await measure(browser, route, width, height, theme);
        const repeat = await measure(browser, route, width, height, theme);
        assert.equal(first.layout.height, repeat.layout.height, `Repeat mismatch: ${route} ${width} ${theme}`);
        assert.equal(first.layout.width, repeat.layout.width);
        if (!report.payloads[route]) report.payloads[route] = first.assets;
        assert.deepEqual(first.assets, report.payloads[route]);
        assert.deepEqual(repeat.assets, first.assets);
        const { boxes, disclosures } = first.layout;
        test.themes[theme] = { documentHeights: [first.layout.height, repeat.layout.height], documentWidth: first.layout.width };
        if (theme === 'light') {
          test.boxes = boxes;
          test.disclosures = disclosures;
        } else {
          if (JSON.stringify(test.boxes) !== JSON.stringify(boxes)) test.darkBoxes = boxes;
          if (JSON.stringify(test.disclosures) !== JSON.stringify(disclosures)) test.darkDisclosures = disclosures;
        }
      }
      report.cases.push(test);
    }
  }
} finally {
  try { await browser?.close(); } finally { await server?.stop(); }
}
await writeFile(output, JSON.stringify(report, null, 2) + '\n');

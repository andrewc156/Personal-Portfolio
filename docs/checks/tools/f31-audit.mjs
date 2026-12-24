import { chromium, webkit } from 'playwright';
import { readdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { parse } from 'yaml';
import { basename } from 'node:path';
import assert from 'node:assert/strict';
const baseURL = 'http://localhost:4321';
const folder = 'docs/checks/F31/attempt-' + (process.env.F31_ATTEMPT || '1') + '/';
const routes = readdirSync('dist', { recursive: true })
  .filter((x) => x.endsWith('.html'))
  .map((x) => '/' + x.replace(/index\.html$/, ''));
assert.equal(routes.length, 11);
const names = routes.map(
  (x) => ({ '/': 'home', '/garden/': 'work', '/404.html': '404' })[x] || basename(x),
);
const mode = process.argv[2] || 'gallery';
const data = [];
const suspicious = [];
const screens = [
  [375, 812],
  [768, 1024],
  [1280, 800],
];
const themes = ['light', 'dark'];
const work = readdirSync('src/content/work')
  .filter((x) => x.endsWith('.yaml'))
  .map((x) => ({
    id: basename(x, '.yaml'),
    ...parse(readFileSync('src/content/work/' + x, 'utf8')),
  }));
const publicWork = work.filter((x) => !x.draft && !x.hidden);
const auditViews =
  mode === 'gallery'
    ? screens
    : mode === 'pressure'
      ? [
          [320, 670],
          [375, 812],
          [768, 1024],
          [1280, 800],
        ]
      : [[375, 812]];
const browsers = mode === 'pressure' ? [chromium, webkit] : [chromium];
function note(cond, what) {
  if (!cond) suspicious.push(what);
}
function findTextIssues() {
  const clipped = [],
    outside = [],
    overflow = [];
  const width = document.documentElement.clientWidth;
  const get = (e) =>
    e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList.length ? '.' + e.classList[0] : '');
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    if (!n.textContent.trim()) continue;
    let p = n.parentElement;
    if (
      p.closest('.visually-hidden,.sr-only,.skip-link,[hidden],option,svg,script,style,noscript') ||
      !p.getClientRects().length
    )
      continue;
    let r = document.createRange();
    r.selectNodeContents(n);
    for (const b of r.getClientRects()) {
      if (b.width < 2 || b.height < 2) continue;
      let scroll = false,
        allowed = false;
      for (let a = p; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.visibility === 'hidden' || s.opacity === '0' || s.clipPath !== 'none') {
          allowed = true;
          break;
        }
        if (s.overflowX === 'auto' || s.overflowX === 'scroll') scroll = true;
        if (s.overflowX === 'hidden' || s.overflowX === 'clip') {
          const q = a.getBoundingClientRect();
          if (!scroll && (b.left < q.left - 2 || b.right > q.right + 2) && q.width > 2)
            clipped.push([
              get(p),
              n.textContent.trim().slice(0, 38),
              get(a),
              Math.round(b.left - q.left),
              Math.round(b.right - q.right),
            ]);
        }
      }
      if (!allowed && !scroll && (b.left < -2 || b.right > width + 2))
        outside.push([
          get(p),
          n.textContent.trim().slice(0, 38),
          Math.round(b.left),
          Math.round(b.right),
        ]);
    }
  }
  for (let el of document.querySelectorAll('select, button, summary, a, h1,h2,h3')) {
    if (el.clientWidth > 8 && el.scrollWidth > el.clientWidth + 2)
      overflow.push([get(el), el.scrollWidth, el.clientWidth]);
  }
  return {
    clipped,
    outside,
    overflow,
    width,
    height: document.body.scrollHeight,
    sw: document.documentElement.scrollWidth,
    bg: getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim(),
    font: getComputedStyle(document.documentElement).fontSize,
  };
}
function auditIssue(metrics, tag) {
  const { clipped, outside, overflow, width, sw, bg } = metrics;
  note(sw <= width && clipped.length + outside.length + overflow.length === 0, [tag, metrics]);
  note(bg === (tag.includes('-dark') ? '#0a151e' : '#fcfdfd'), [tag, 'bg', bg]);
}
for (const kind of browsers) {
  const browser = await kind.launch({ headless: true });
  console.log(kind.name(), browser.version());
  try {
    for (const [width, height] of auditViews)
      for (const colorScheme of themes)
        for (const javaScriptEnabled of mode === 'pressure' ? [true, false] : [true]) {
          if (mode === 'pressure' && !javaScriptEnabled && width > 375) continue;
          if (mode === 'content' && colorScheme === 'dark') continue;
          const c = await browser.newContext({
            baseURL,
            viewport: { width, height },
            hasTouch: width <= 768,
            colorScheme,
            reducedMotion: 'reduce',
            javaScriptEnabled,
          });
          const p = await c.newPage();
          p.setDefaultTimeout(7000);
          let key;
          const scripts = new Set();
          p.on('pageerror', (e) => suspicious.push([key, 'pageerror', e.message]));
          p.on('console', (m) => {
            if (m.type() === 'error' && !(key?.startsWith('404') && m.text().includes('404')))
              suspicious.push([key, 'console', m.text().slice(0, 130)]);
          });
          p.on('request', (r) => {
            const u = new URL(r.url());
            if (!['blob:', 'data:'].includes(u.protocol) && u.origin !== baseURL)
              suspicious.push([key, 'third-party', u.origin]);
            if (r.resourceType() === 'script' && u.origin === baseURL) scripts.add(u.pathname);
          });
          for (let i = 0; i < routes.length; i++) {
            const name = names[i];
            const route = routes[i];
            const label = name + '-' + width + '-' + colorScheme;
            key = label + '-' + kind.name() + (javaScriptEnabled ? '' : '-noJS');
            scripts.clear();
            const response = await p.goto(route + (name === 'terrain' ? '?seed=42' : ''), {
              waitUntil: 'load',
            });
            note(response.status() === 200 || (name === '404' && response.status() === 404), [
              key,
              response.status(),
              p.url(),
            ]);
            if (javaScriptEnabled && name === 'terrain')
              await p.waitForSelector('[data-hero-ready]', { state: 'attached' });
            if (javaScriptEnabled && name === 'rising-water')
              await p.waitForSelector('[data-explorer][data-ready="true"]', { state: 'attached' });
            if (javaScriptEnabled)
              await p.evaluate(async () => {
                await document.fonts.ready;
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              });
            else await p.waitForTimeout(100);
            if (mode === 'gallery') {
              const m = await p.evaluate(findTextIssues);
              auditIssue(m, key);
              await p.screenshot({
                path: folder + label + '.png',
                fullPage: true,
                animations: 'disabled',
              });
              const checks = await p.evaluate(() => {
                const canvases = [...document.querySelectorAll('canvas')]
                  .filter((x) => x.getBoundingClientRect().width > 0)
                  .map((x) => {
                    const r = x.getBoundingClientRect(),
                      g = document.createElement('canvas');
                    g.width = 48;
                    g.height = 48;
                    const ctx = g.getContext('2d');
                    ctx.drawImage(x, 0, 0, 48, 48);
                    const samples = new Set(
                      new Uint32Array(ctx.getImageData(0, 0, 48, 48).data.buffer),
                    );
                    return [
                      x.getAttribute('aria-label'),
                      +(r.width / r.height).toFixed(4),
                      samples.size,
                    ];
                  });
                return {
                  fonts: [...document.fonts]
                    .filter((x) => x.status === 'loaded')
                    .map((x) => x.family),
                  images: [...document.images].filter((x) => !x.complete || !x.naturalWidth).length,
                  label: document.querySelector('h1')?.textContent.trim(),
                  canvases,
                  match: document.querySelector('[data-explorer]')?.dataset.match,
                };
              });
              note(
                checks.label &&
                  checks.images === 0 &&
                  checks.fonts.length >= 2 &&
                  checks.canvases.every((x) => x[2] > 3),
                [key, checks],
              );
              note(
                checks.canvases.length === (['terrain', 'rising-water'].includes(name) ? 2 : 0),
                [key, 'canvas count', checks.canvases],
              );
              data.push({ key, m, checks });
            }
            if (mode === 'pressure') {
              for (const scale of width === 320 ? [1, 2] : [2]) {
                await p.evaluate((scale) => {
                  document.documentElement.style.fontSize = 100 * scale + '%';
                  document.querySelectorAll('details').forEach((el) => (el.open = true));
                }, scale);
                if (javaScriptEnabled)
                  await p.evaluate(async () => {
                    await document.fonts.ready;
                    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                  });
                else await p.waitForTimeout(100);
                const m = await p.evaluate(findTextIssues);
                auditIssue(m, key + '-' + scale);
                note(m.font === 16 * scale + 'px', [key, m.font]);
                if (!javaScriptEnabled) {
                  if (name === 'work')
                    note(
                      (await p.locator('[data-garden-list] > li:visible').count()) ===
                        publicWork.length,
                      [key, 'missing work', publicWork.length],
                    );
                  if (name === 'home')
                    note(
                      (await p.locator('#work .project:visible').count()) === 3 &&
                        (await p.locator('canvas').count()) === 0,
                      [key, 'work/home'],
                    );
                  if (name === 'terrain')
                    note((await p.locator('.hero__fallback:visible').count()) === 1, [
                      key,
                      'terrain fallback',
                    ]);
                  if (name === 'rising-water')
                    note((await p.locator('#lakes tbody tr').count()) === 21, [
                      key,
                      'ranked table',
                    ]);
                }
                if (javaScriptEnabled && name === 'terrain' && scale === 2) {
                  await p.locator('.site-header [data-settings-toggle]').click();
                  await p.waitForSelector('#settings-panel:visible');
                  await p.evaluate(() =>
                    document.querySelectorAll('details').forEach((el) => (el.open = true)),
                  );
                  const sm = await p.evaluate(findTextIssues);
                  auditIssue(sm, key + '-settings');
                  await p.keyboard.press('Escape');
                  await p.waitForSelector('#settings-panel', { state: 'hidden' });
                }
                data.push({ key, scale, m });
              }
            }
            if (mode === 'content') {
              await p.evaluate(() =>
                document.querySelectorAll('details').forEach((el) => (el.open = true)),
              );
              const about = await p.evaluate(() => ({
                content: document.body.innerText,
                links: [...document.querySelectorAll('main a')].map((a) => [
                  a.innerText,
                  a.getAttribute('href'),
                ]),
                hidden: [
                  ...document.querySelectorAll('[data-draft-badge],.draft-badge,[data-hidden]'),
                ].map((x) => x.innerText),
                records: [...document.querySelectorAll('[data-id]')].map((x) => x.dataset.id),
                ids: [...document.querySelectorAll('[id]')].map((x) => x.id),
                canonical: document.querySelector('link[rel="canonical"]')?.href,
                og: document.querySelector('meta[property="og:url"]')?.content,
                imagesrc: document.querySelector('meta[property="og:image"]')?.content,
                styles: document.querySelectorAll('style').length,
                inline: [...document.scripts].map((e) => (e.src ? '' : e.textContent)).join('\n'),
              }));
              const js = Buffer.concat([
                Buffer.from(about.inline),
                ...[...scripts].map((path) => readFileSync('dist' + path)),
              ]);
              const gz = gzipSync(js).length;
              note(gz <= 120 * 1024, [name, 'script size', gz]);
              note(
                !/TODO|TBD|lorem|placeholder|\bDraft\b/i.test(about.content) &&
                  about.hidden.length === 0,
                [name, 'visible placeholders', about.hidden],
              );
              note(new Set(about.ids).size === about.ids.length, [name, 'duplicate ids']);
              note(
                about.canonical === about.og &&
                  (name === '404' ? !about.og : about.og?.startsWith(baseURL)) &&
                  about.imagesrc?.startsWith(baseURL),
                [name, about.canonical, about.og, about.imagesrc],
              );
              if (name === 'work')
                note(
                  JSON.stringify(about.records.sort()) ===
                    JSON.stringify(publicWork.map((x) => x.id).sort()),
                  ['archive', about.records, publicWork.map((x) => x.id)],
                );
              if (name === 'home')
                note(
                  JSON.stringify(about.records) ===
                    JSON.stringify([
                      'project-rising-water',
                      'project-owlpath',
                      'project-nyc-subway',
                    ]),
                  ['featured', about.records],
                );
              for (const item of work.filter((x) => x.draft || x.hidden))
                note(
                  !about.records.includes(item.id) &&
                    !(item.title && about.content.includes(item.title)),
                  [name, 'draft', item.id],
                );
              delete about.inline;
              data.push({ key, name, gz, about });
            }
          }
          await c.close();
          console.log({
            width,
            colorScheme,
            javaScriptEnabled,
            views: data.length,
            flags: suspicious.length,
          });
        }
  } finally {
    await browser.close();
  }
}
writeFileSync(folder + mode + '.report.json', JSON.stringify({ data, suspicious }, null, 2));
console.log(
  'TOTAL',
  data.length,
  'FLAGS',
  suspicious.length,
  JSON.stringify(suspicious.slice(0, 4)),
);
if (mode === 'content') console.log(data.map(({ name, gz }) => [name, gz]));

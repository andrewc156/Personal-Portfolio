import { test, expect } from '@playwright/test';
import { execFile } from 'node:child_process';
import { access, appendFile, cp, mkdir, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const draft = 'editorial-draft';
const published = 'paper-kth-power-divisor';
const title = 'Unpublished editorial test fixture';
const routes = ['/', '/cv/', '/garden/', '/research/number-theory/'];

test.use({ javaScriptEnabled: false });

test('development shows badged drafts and production excludes them on every work listing', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  // Stage two featured items so both qualify for every listing, including the home page.
  // Placing it under the test output directory lets Node resolve the installed dependencies.
  const root = testInfo.outputPath('site');
  const work = 'src/content/work';
  await mkdir(root, { recursive: true });
  try {
    for (const file of ['astro.config.mjs', 'tsconfig.json', 'package.json', 'public', 'src']) {
      await cp(file, join(root, file), {
        recursive: true,
        filter: (path) => resolve(path) !== resolve(work),
      });
    }
    // Vite serves the self-hosted fonts from disk in dev. Keep them inside the staged root.
    for (const scope of ['@fontsource', '@fontsource-variable']) {
      await cp(join('node_modules', scope), join(root, 'node_modules', scope), { recursive: true });
    }
    await mkdir(join(root, work));
    await cp(join(work, published + '.yaml'), join(root, work, published + '.yaml'));
    await cp(join('e2e/fixtures', draft + '.yaml'), join(root, work, draft + '.yaml'));
    for (const [order, id] of [published, draft].entries()) {
      await appendFile(
        join(root, work, id + '.yaml'),
        `\nfeatured: {order: ${order}, summary: Test summary}\n`,
      );
    }

    const astro = resolve('node_modules/astro/bin/astro.mjs');
    const run = promisify(execFile);
    // A separate process gives the build its normal production environment.
    await run(process.execPath, [astro, 'build'], {
      cwd: root,
      env: { ...process.env, NODE_ENV: 'production' },
    });
    for (const route of routes) {
      const html = await readFile(join(root, 'dist', route, 'index.html'), 'utf8');
      expect
        .soft(html.includes(`data-id="${published}"`), `published control on ${route}`)
        .toBe(true);
      expect.soft(html.includes(`data-id="${draft}"`), `draft ID on ${route}`).toBe(false);
      expect.soft(html.includes(title), `draft title on ${route}`).toBe(false);
    }

    // The dev server's background update check can write settings after stop().
    // Disable it only in the temporary project before starting the server.
    await run(process.execPath, [astro, 'preferences', 'disable', 'checkUpdates'], { cwd: root });
    const { dev } = await import('astro');
    const server = await dev({ root, server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    try {
      for (const route of routes) {
        const response = await page.goto(`http://127.0.0.1:${server.address.port}${route}`);
        expect(response?.status(), route).toBe(200);
        const item = page.locator(`[data-id="${draft}"]`);
        await expect(item, route).toContainText(title);
        const badge = item.locator('[data-draft-badge]');
        await expect(badge, route).toBeVisible();
        await expect(badge, route).toHaveText('Draft');
      }
    } finally {
      await server.stop();
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  await expect(access(root)).rejects.toMatchObject({ code: 'ENOENT' });
});

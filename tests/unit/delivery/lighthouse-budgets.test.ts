import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// Issue #54: per-route Lighthouse budgets, judged with LHCI's own assertion engine.
const require = createRequire(import.meta.url);
const budgets = require('../../../scripts/lighthouse-budgets.cjs') as {
  RUNS: number;
  listRoutes(dir: string): string[];
  resolveRoutes(dir: string, env?: string): string[];
  buildAssert(): Record<string, unknown>;
};
const { getAllAssertionResults } = require('@lhci/utils/src/assertions.js') as {
  getAllAssertionResults(
    options: Record<string, unknown>,
    lhrs: unknown[],
  ): Array<{ url: string; auditId: string; auditProperty?: string; level: string }>;
};

const ORIGIN = 'http://localhost:9000';
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fakeDist(files: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'lhci-dist-'));
  dirs.push(dir);
  for (const f of files) {
    mkdirSync(join(dir, f, '..'), { recursive: true });
    writeFileSync(join(dir, f), '<!doctype html>');
  }
  return dir;
}

interface Run {
  performance?: number;
  accessibility?: number;
  cls?: number;
  scriptBytes?: number;
  thirdParty?: number;
  totalBytes?: number;
}

function lhr(path: string, run: Run = {}) {
  const url = ORIGIN + path;
  const score = (s: number) => ({ score: s });
  return {
    requestedUrl: url,
    finalUrl: url,
    categories: {
      performance: score(run.performance ?? 1),
      accessibility: score(run.accessibility ?? 1),
      'best-practices': score(1),
      seo: score(1),
    },
    audits: {
      'cumulative-layout-shift': { score: 1, numericValue: run.cls ?? 0 },
      'resource-summary': {
        score: null,
        details: {
          items: [
            { resourceType: 'total', requestCount: 10, transferSize: run.totalBytes ?? 500_000 },
            { resourceType: 'script', requestCount: 3, transferSize: run.scriptBytes ?? 40_000 },
            { resourceType: 'third-party', requestCount: run.thirdParty ?? 0, transferSize: 0 },
          ],
        },
      },
    },
  };
}

/** Failing assertions for one route measured with the given runs. */
function failures(path: string, runs: Run[]) {
  return getAllAssertionResults(
    budgets.buildAssert(),
    runs.map((r) => lhr(path, r)),
  ).filter((r) => r.level === 'error');
}

const perf = (scores: number[]) => scores.map((performance) => ({ performance }));
const ids = (rs: ReturnType<typeof failures>) =>
  rs.map((r) => (r.auditProperty ? `${r.auditId}:${r.auditProperty}` : r.auditId));

describe('Lighthouse route set', () => {
  it('lists every public page in dist', () => {
    const dist = fakeDist([
      'index.html',
      '404.html',
      'about/index.html',
      'research/index.html',
      'research/water-quality/index.html',
      'rising-water/index.html',
      'rising-water/terrain/index.html',
      '_astro/app.js',
    ]);
    expect(budgets.listRoutes(dist)).toEqual([
      '/',
      '/404.html',
      '/about/',
      '/research/',
      '/research/water-quality/',
      '/rising-water/',
      '/rising-water/terrain/',
    ]);
  });

  it('uses LHCI_URLS only when it is set', () => {
    const dist = fakeDist(['index.html', 'cv/index.html']);
    expect(budgets.resolveRoutes(dist, ' /cv/ , /rising-water/ ')).toEqual([
      '/cv/',
      '/rising-water/',
    ]);
    expect(budgets.resolveRoutes(dist, '')).toEqual(['/', '/cv/']);
    expect(budgets.resolveRoutes(dist)).toEqual(['/', '/cv/']);
  });

  it('refuses to run without a build', () => {
    expect(() => budgets.listRoutes(join(tmpdir(), 'no-such-dist-54'))).toThrow(/npm run build/);
    expect(() => budgets.listRoutes(fakeDist([]))).toThrow(/no HTML pages/);
  });

  it('runs each route at least three times', () => {
    expect(budgets.RUNS).toBeGreaterThanOrEqual(3);
  });
});

describe('Lighthouse budgets', () => {
  it('fails the explorer when its median performance is below 80', () => {
    expect(ids(failures('/rising-water/', perf([0.79, 0.79, 0.95])))).toEqual([
      'categories:performance',
    ]);
  });

  it('passes the explorer at 80 even though ordinary routes need 90', () => {
    for (const path of ['/rising-water/', '/rising-water/?level=3#mask', '/rising-water/#mask']) {
      expect(failures(path, perf([0.8, 0.8, 0.8])), path).toEqual([]);
    }
  });

  it('keeps the 90 floor on generated terrain and other URLs containing the explorer path', () => {
    for (const path of [
      '/rising-water/terrain/',
      '/rising-water/terrain/?seed=42#hero-title',
      '/projects/rising-water/',
      '/?next=/rising-water/',
      '/#/rising-water/',
    ]) {
      expect(ids(failures(path, perf([0.89, 0.89, 0.89]))), path).toEqual([
        'categories:performance',
      ]);
      expect(failures(path, perf([0.9, 0.9, 0.9])), path).toEqual([]);
    }
  });

  it('fails an ordinary route when its median performance is below 90', () => {
    for (const path of ['/', '/404.html', '/research/water-quality/', '/cv/']) {
      expect(ids(failures(path, perf([0.89, 0.89, 0.89]))), path).toEqual([
        'categories:performance',
      ]);
    }
  });

  it('ignores one outlier run but not two', () => {
    expect(failures('/rising-water/', perf([0.61, 0.81, 0.81]))).toEqual([]);
    expect(failures('/', perf([0.5, 0.95, 0.95]))).toEqual([]);
    expect(failures('/', perf([0.5, 0.85, 0.95]))).toHaveLength(1);
  });

  it('does not let one lucky run pass a failing route', () => {
    expect(failures('/rising-water/', perf([0.75, 0.76, 1]))).toHaveLength(1);
  });

  it('enforces the common budgets on every route', () => {
    for (const path of ['/', '/rising-water/', '/rising-water/terrain/']) {
      const bad = Array.from({ length: 3 }, () => ({
        accessibility: 0.94,
        cls: 0.06,
        scriptBytes: 121 * 1024,
        thirdParty: 1,
      }));
      expect(ids(failures(path, bad)).sort(), path).toEqual([
        'categories:accessibility',
        'cumulative-layout-shift',
        'resource-summary:script.size',
        'resource-summary:third-party.count',
      ]);
    }
  });

  it('caps explorer transfer at 3 MB', () => {
    const heavy = Array.from({ length: 3 }, () => ({ totalBytes: 3 * 1024 * 1024 + 1 }));
    expect(ids(failures('/rising-water/', heavy))).toEqual(['resource-summary:total.size']);
    expect(failures('/', heavy)).toEqual([]);
  });

  it('gives every route exactly one performance assertion', () => {
    for (const path of [
      '/',
      '/404.html',
      '/rising-water/',
      '/rising-water/?level=3#mask',
      '/rising-water/terrain/',
      '/garden/',
      '/research/x/',
    ]) {
      const results = getAllAssertionResults(
        { ...budgets.buildAssert(), includePassedAssertions: true },
        [lhr(path)],
      ).filter((r) => r.auditId === 'categories' && r.auditProperty === 'performance');
      expect(results, path).toHaveLength(1);
    }
  });
});

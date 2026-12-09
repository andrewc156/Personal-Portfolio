import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stringify } from 'yaml';
import { describe, expect, it, vi } from 'vitest';
import { researchSchema, workSchema } from '../../../src/content.config';
import { cvSchema } from '../../../src/components/content/cv';

// Astro supplies this virtual module during collection sync.
vi.mock('astro:content', () => ({ defineCollection: (config: unknown) => config }));

const work = {
  type: 'poster',
  title: 'Poster',
  description: '',
  authors: ['Author'],
  draft: false,
  confirmed: true,
};

describe('work dates', () => {
  it.each(['2026-02-29', '1900-02-29', '2026-04-31', '2028-02-30', '2026-13'])(
    'rejects %s on either endpoint',
    (date) => {
      expect(workSchema.safeParse({ ...work, date }).success).toBe(false);
      expect(workSchema.safeParse({ ...work, date: '1800-01', end: date }).success).toBe(false);
    },
  );

  it.each([
    ['2028-02-29', '2028-02-29', true],
    ['2000-02-29', '2000-03', true],
    ['2026-12-20', '2026-12-04', false],
    ['2026-12-04', '2026-12-20', true],
    ['2026-12-20', '2026-12', true],
    ['2026-12', '2026-12-04', true],
    ['2026-12-01', '2026-11', false],
    ['2027-01', '2026-12-31', false],
  ] as const)('orders %s through %s at the supplied precision', (date, end, allowed) => {
    expect(workSchema.safeParse({ ...work, date, end }).success).toBe(allowed);
  });
});

it('validates unquoted dates during Astro collection sync', () => {
  const root = mkdtempSync(join(process.cwd(), '.test-work-dates-'));
  try {
    const workDir = join(root, 'src/content/work');
    mkdirSync(workDir, { recursive: true });
    writeFileSync(
      join(root, 'src/content.config.ts'),
      "import { collections as all } from '../../src/content.config'; export const collections = { work: all.work };",
    );
    const sync = (date: string) => {
      writeFileSync(join(workDir, 'poster.yaml'), `${stringify(work)}date: ${date}\n`);
      return spawnSync(
        process.execPath,
        ['node_modules/astro/bin/astro.mjs', 'sync', '--root', root],
        { encoding: 'utf8' },
      );
    };

    const invalid = sync('2026-02-29');
    expect(invalid.status).toBe(1);
    expect(invalid.stderr).toContain('InvalidContentEntryDataError');
    const leapDay = sync('2028-02-29');
    expect(leapDay.status, leapDay.stderr).toBe(0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 60_000);

describe('position dates', () => {
  it.each([
    ['2027-01', '2026-12', false],
    ['2026-12', '2026-12', true],
    ['2026-12', '2027-01', true],
    ['2026-12', undefined, true],
  ] as const)('checks %s through %s for research and CV positions', (start, end, allowed) => {
    const position = { role: 'Role', organization: 'Organization', start, end };
    expect(
      researchSchema.safeParse({ title: 'Research', order: 1, summary: 'Summary', position })
        .success,
    ).toBe(allowed);
    expect(cvSchema.safeParse({ education: {}, work_experience: [position] }).success).toBe(
      allowed,
    );
  });
});

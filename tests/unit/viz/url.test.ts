import { describe, expect, it } from 'vitest';
import { heroHref } from '../../../src/lib/viz/hero/url.ts';

describe('heroHref', () => {
  const base = 'https://andrewchincea.com/';

  it.each(['dye', 'pond', 'rivers', 'collatz', 'rising', 'unknown', ''])(
    'removes the legacy mode %j without adding a seed or changing the fragment',
    (mode) => {
      expect(heroHref(`${base}?mode=${mode}&a=one&a=two#research`)).toBe(
        `${base}?a=one&a=two#research`,
      );
    },
  );

  it('keeps a supplied seed, and replaces it when the terrain changes', () => {
    const url = `${base}?seed=42&from=shared&mode=pond#work`;
    expect(heroHref(url)).toBe(`${base}?seed=42&from=shared#work`);
    expect(heroHref(url, 777)).toBe(`${base}?seed=777&from=shared#work`);
    expect(heroHref(heroHref(url, 777), 777)).toBe(heroHref(url, 777));
  });

  it('leaves the bare homepage alone until a new seed is supplied', () => {
    expect(heroHref(base)).toBe(base);
    expect(heroHref(base, 0)).toBe(`${base}?seed=0`);
  });
});

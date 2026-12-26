import { describe, expect, it } from 'vitest';
import { optionalSeed } from '../../../src/lib/viz/common/rng.ts';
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

describe('optionalSeed', () => {
  it('restores a seed from the current entry, including zero', () => {
    const first = new URL('https://example.org/rising-water/terrain/?seed=0&a=1&a=2');
    const next = new URL(heroHref(first.href + '#main', 777));
    expect(next.search + next.hash).toBe('?seed=777&a=1&a=2#main');
    expect(optionalSeed(next.searchParams.get('seed'))).toBe(777);
    expect(optionalSeed(first.searchParams.get('seed'))).toBe(0);
  });

  it('distinguishes an unseeded entry from an explicit seed', () => {
    expect(optionalSeed(new URLSearchParams('a=1').get('seed'))).toBeUndefined();
    expect(optionalSeed(new URLSearchParams('seed=%20').get('seed'))).toBeUndefined();
    expect(optionalSeed(new URLSearchParams('seed=1000000').get('seed'))).toBe(999999);
  });
});

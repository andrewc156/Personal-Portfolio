import { expect, it, vi } from 'vitest';
import { workSchema } from '../../../src/content.config';
import { isPdf, primaryDestination } from '../../../src/components/content/work';

vi.mock('astro:content', () => ({ defineCollection: (config: unknown) => config }));

it('identifies PDF destinations by the path, regardless of query or fragment', () => {
  expect(isPdf('/poster.PDF?version=2#page=1')).toBe(true);
  expect(isPdf('/poster.pdf#page=1')).toBe(true);
  expect(isPdf('/research/?source=poster.pdf')).toBe(false);
  expect(isPdf('/poster.pdf/overview')).toBe(false);
});

const poster = {
  type: 'poster',
  title: 'Example',
  description: '',
  date: '2026-12',
  authors: ['Author'],
  draft: false,
  confirmed: true,
};

it('keeps the poster summary optional and rejects empty paragraphs', () => {
  expect(workSchema.parse(poster).posterSummary).toBeUndefined();
  expect(workSchema.safeParse({ ...poster, posterSummary: [] }).success).toBe(false);
  expect(workSchema.safeParse({ ...poster, posterSummary: ['First', ' '] }).success).toBe(false);
});

it('keeps the PDF primary and accepts an optional reading version', () => {
  const pdf = '/posters/example.pdf';
  const text = '/research/example/poster/';
  const destination = (links: Record<string, string>) =>
    primaryDestination({
      id: 'poster',
      collection: 'work',
      data: workSchema.parse({ ...poster, links }),
    });

  expect(destination({ poster: pdf, posterText: text })).toEqual({ href: pdf, kind: 'resource' });
  expect(destination({ posterText: text })).toEqual({ href: text, kind: 'resource' });
  expect(destination({})).toBeUndefined();
  expect(workSchema.safeParse({ ...poster, links: { posterText: ' ' } }).success).toBe(false);
});

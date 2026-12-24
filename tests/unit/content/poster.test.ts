import { expect, it, vi } from 'vitest';
import { workSchema } from '../../../src/content.config';
import { isPdf } from '../../../src/components/content/work';

vi.mock('astro:content', () => ({ defineCollection: (config: unknown) => config }));

it('identifies PDF destinations by the path, regardless of query or fragment', () => {
  expect(isPdf('/poster.PDF?version=2#page=1')).toBe(true);
  expect(isPdf('/poster.pdf#page=1')).toBe(true);
  expect(isPdf('/research/?source=poster.pdf')).toBe(false);
  expect(isPdf('/poster.pdf/overview')).toBe(false);
});

it('keeps the poster summary optional and rejects empty paragraphs', () => {
  const poster = {
    type: 'poster',
    title: 'Example',
    description: '',
    date: '2026-12',
    authors: ['Author'],
    draft: false,
    confirmed: true,
  };
  expect(workSchema.parse(poster).posterSummary).toBeUndefined();
  expect(workSchema.safeParse({ ...poster, posterSummary: [] }).success).toBe(false);
  expect(workSchema.safeParse({ ...poster, posterSummary: ['First', ' '] }).success).toBe(false);
});

import { describe, expect, it, vi } from 'vitest';
import { workSchema } from '../../../src/content.config';

vi.mock('astro:content', () => ({ defineCollection: (config: unknown) => config }));

const project = {
  type: 'project',
  title: 'Full project title',
  description: 'Longer description',
  authors: ['Test author'],
  draft: false,
  confirmed: true,
};

describe('selected work', () => {
  it('keeps the archive copy independent from the optional home title and summary', () => {
    expect(workSchema.parse(project).featured).toBeUndefined();
    const featured = { order: 1, title: 'Short title', summary: 'Short summary' };
    expect(workSchema.parse({ ...project, featured })).toMatchObject({ ...project, featured });
  });

  it.each([
    { order: 2 },
    { summary: 'Missing order' },
    { order: 1.5, summary: 'Fractional order' },
    { order: 2, summary: '  ' },
    { order: 2, summary: 'x'.repeat(161) },
    { order: 2, title: ' ', summary: 'Empty title' },
  ])('rejects incomplete or malformed homepage metadata %o', (featured) => {
    expect(workSchema.safeParse({ ...project, featured }).success).toBe(false);
  });
});

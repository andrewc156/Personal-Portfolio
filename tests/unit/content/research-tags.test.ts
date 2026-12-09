import { beforeEach, describe, expect, it, vi } from 'vitest';
import { researchSchema, workSchema } from '../../../src/content.config';
import {
  gardenTagHref,
  getResearch,
  getWork,
  primaryDestination,
} from '../../../src/components/content/work';

const { getCollection } = vi.hoisted(() => ({ getCollection: vi.fn() }));
vi.mock('astro:content', () => ({ defineCollection: (config: unknown) => config, getCollection }));

describe('research area tags', () => {
  const topic = {
    id: 'estuary-math',
    data: researchSchema.parse({ title: 'Test area', summary: 'Test summary', order: 4 }),
  };
  const item = {
    type: 'project',
    title: 'Test project',
    description: 'Test description',
    authors: ['Test author'],
    draft: false,
    confirmed: true,
  };
  const untagged = { id: 'unrelated', data: workSchema.parse(item) };
  let work = [untagged];

  beforeEach(() => {
    work = [untagged];
    getCollection.mockImplementation((name: string) => (name === 'research' ? [topic] : work));
  });

  it('accepts a new area before and after its first tagged work item', async () => {
    const [area] = await getResearch();
    expect(gardenTagHref(area.id)).toBe('/garden/?tag=estuary-math');
    const related = async () => (await getWork()).filter((w) => w.data.tags.includes(area.id));
    expect(await related()).toEqual([]);

    const first = { id: 'first', data: workSchema.parse({ ...item, tags: ['estuary-math'] }) };
    work.push(first);
    const matches = await related();
    expect(matches).toEqual([first]);
    expect(primaryDestination(matches[0])).toEqual({
      href: '/research/estuary-math/',
      kind: 'research',
    });
  });

  it.each([false, true])(
    'identifies a dangling tag and its work item (draft=%s)',
    async (draft) => {
      work.push({
        id: 'bad-tag',
        data: workSchema.parse({ ...item, draft, tags: ['estuary-math', 'estuary-typo'] }),
      });
      await expect(getWork()).rejects.toThrow(
        /estuary-typo.*work\/bad-tag\.yaml.*src\/content\/research/,
      );
    },
  );
});

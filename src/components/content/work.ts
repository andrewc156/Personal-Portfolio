/**
 * Content access for pages. Drafts are included only in `astro dev`; production
 * builds never see them (spec §7).
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { compareWork } from './format';
import { withBase } from '../../lib/url';

export type WorkEntry = CollectionEntry<'work'>;
export type ResearchEntry = CollectionEntry<'research'>;

export const SHOW_DRAFTS: boolean = import.meta.env.DEV;

export async function getWork(): Promise<WorkEntry[]> {
  const [work, research] = await Promise.all([getCollection('work'), getCollection('research')]);
  const areaIds = new Set(research.map((area) => area.id));
  for (const item of work) {
    const unknownTag = item.data.tags.find((tag) => !areaIds.has(tag));
    if (unknownTag !== undefined) {
      throw new Error(
        `Unknown research tag "${unknownTag}" in work/${item.id}.yaml. Use an existing research area ID or add the missing entry to src/content/research/.`,
      );
    }
  }
  return work
    .filter((item) => SHOW_DRAFTS || !item.data.draft)
    .sort((a, b) => compareWork({ id: a.id, ...a.data }, { id: b.id, ...b.data }));
}

export async function getResearch(): Promise<ResearchEntry[]> {
  const all = await getCollection('research');
  return all.sort((a, b) => a.data.order - b.data.order);
}

export function researchHref(slug: string): string {
  return withBase(`/research/${slug}/`);
}

export function gardenTagHref(slug: string): string {
  return withBase(`/garden/?tag=${encodeURIComponent(slug)}`);
}

export function isPdf(href: string): boolean {
  return href.split(/[?#]/, 1)[0].toLowerCase().endsWith('.pdf');
}

/** A Garden row links to the item's own resource or its first research area. */
export function primaryDestination(
  item: WorkEntry,
): { href: string; kind: 'resource' | 'research' } | undefined {
  const l = item.data.links;
  const own =
    l.site ??
    l.preprint ??
    l.pdf ??
    l.doi ??
    l.poster ??
    l.slides ??
    l.code ??
    l.data ??
    l.posterText;
  if (own) return { href: withBase(own), kind: 'resource' };
  const tag = item.data.tags[0];
  return tag ? { href: researchHref(tag), kind: 'research' } : undefined;
}

export async function getCopy(
  id: 'mission' | 'about_bio' | 'open_science' | 'contact',
): Promise<{ text: string; confirmed: boolean }> {
  const entries = await getCollection('copy');
  const e = entries.find((x) => x.id === id);
  return e ? e.data : { text: '', confirmed: false };
}

export async function getRepos(): Promise<{ label: string; url: string }[]> {
  const entries = await getCollection('repos');
  return entries.map((e) => e.data).filter((r) => r.url);
}

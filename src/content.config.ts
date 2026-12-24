/**
 * Content collections (spec §7). Work items and research areas are YAML files under
 * src/content/; site copy and repositories live in src/data/.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { defineCollection } from 'astro:content';
import { file, glob, type Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { DATED_TYPES, WORK_STATUSES, WORK_TYPES } from './components/content/constants';
import { monthField, rangeIsOrdered } from './components/content/dates';

const dateField = z
  .union([z.literal(''), monthField, z.iso.date()], {
    error: 'date must be a valid YYYY-MM or YYYY-MM-DD',
  })
  .default('');

const optionalUrl = z.string().trim().min(1).optional();

export const workSchema = z
  .object({
    type: z.enum(WORK_TYPES),
    /** Empty only while the item is a draft. */
    title: z.string().trim().default(''),
    date: dateField,
    /** End of a dated span, e.g. a project that ran Jan–May 2026. */
    end: dateField,
    /** Still running ("– Present"). Exclusive with `end`. */
    ongoing: z.boolean().optional(),
    /** Publication status, e.g. a submitted manuscript; shown in place of date and venue. */
    status: z.enum(WORK_STATUSES).optional(),
    description: z.string().trim().max(160),
    /** Text alternative for a poster on its research page. */
    posterSummary: z.array(z.string().trim().min(1)).min(1).optional(),
    venue: z.string().trim().optional(),
    authors: z.array(z.string().trim().min(1)).min(1),
    links: z
      .object({
        pdf: optionalUrl,
        doi: optionalUrl,
        preprint: optionalUrl,
        code: optionalUrl,
        data: optionalUrl,
        slides: optionalUrl,
        poster: optionalUrl,
        posterText: optionalUrl,
        site: optionalUrl,
      })
      .strict()
      .default({}),
    // getWork validates these IDs once both collections have loaded.
    tags: z.array(z.string().min(1)).default([]),
    /** Short homepage copy. The archive and CV retain the full title and description. */
    featured: z
      .object({
        order: z.number().int(),
        title: z.string().trim().min(1).optional(),
        summary: z.string().trim().min(1).max(160),
      })
      .strict()
      .optional(),
    draft: z.boolean(),
    confirmed: z.boolean(),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.end && d.ongoing)
      ctx.addIssue({ code: 'custom', path: ['end'], message: 'use either end or ongoing' });
    if ((d.end || d.ongoing) && !d.date)
      ctx.addIssue({ code: 'custom', path: ['date'], message: 'a date range needs a start date' });
    if (d.end && d.date && !rangeIsOrdered(d.date, d.end))
      ctx.addIssue({ code: 'custom', path: ['end'], message: 'end is before the start date' });
    if (d.draft) return;
    if (!d.title)
      ctx.addIssue({ code: 'custom', path: ['title'], message: 'title is required unless draft' });
    // A submitted paper has no date until it is published.
    const undatedOk = d.type === 'paper' && d.status === 'submitted';
    if (DATED_TYPES.includes(d.type) && !d.date && !undatedOk)
      ctx.addIssue({
        code: 'custom',
        path: ['date'],
        message: `date is required for a ${d.type} unless draft`,
      });
  });

// Astro's YAML parser converts bare dates to Date objects and silently rolls an
// impossible day into the next month. Recover the authored value before validation.
const workGlob = glob({ pattern: '*.yaml', base: './src/content/work' });
const workLoader: Loader = {
  ...workGlob,
  load(context) {
    return workGlob.load({
      ...context,
      async parseData(entry) {
        if (entry.filePath && (entry.data.date instanceof Date || entry.data.end instanceof Date)) {
          const path = resolve(fileURLToPath(context.config.root), entry.filePath);
          const source = await readFile(path, 'utf8');
          const { date, end } = parseYaml(source, { schema: 'core', merge: true });
          return context.parseData({ ...entry, data: { ...entry.data, date, end } });
        }
        return context.parseData(entry);
      },
    });
  },
};

const work = defineCollection({
  loader: workLoader,
  schema: workSchema,
});

export const researchSchema = z
  .object({
    title: z.string().trim().min(1),
    order: z.number().int(),
    /** One-line description for cards (`$…$` marks inline math). */
    summary: z.string().trim().min(1).max(160),
    /** Longer description for the topic page; omitted until Andrew supplies one. */
    description: z.string().trim().optional(),
    /** Only methods Andrew has confirmed. Empty → the section is not rendered. */
    methods: z.array(z.string().trim().min(1)).default([]),
    /** Reported results, with the exact numbers from the CV. Empty → not rendered. */
    results: z.array(z.string().trim().min(1)).default([]),
    /** Named only on the topic page and the CV research-experience entry. */
    advisor: z.string().trim().default(''),
    /** The research position behind this area (CV "Research experience"). */
    position: z
      .object({
        role: z.string().trim().min(1),
        organization: z.string().trim().min(1),
        start: monthField,
        end: monthField.optional(),
        ongoing: z.boolean().optional(),
        /** Concise CV bullets. */
        highlights: z.array(z.string().trim().min(1)).default([]),
      })
      .strict()
      .refine((p) => !(p.end && p.ongoing), 'use either end or ongoing')
      .refine((p) => rangeIsOrdered(p.start, p.end), {
        path: ['end'],
        message: 'end is before the start date',
      })
      .optional(),
  })
  .strict();

const research = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/research' }),
  schema: researchSchema,
});

const draftText = z.object({ text: z.string().trim(), confirmed: z.boolean() }).strict();

const copy = defineCollection({
  loader: file('src/data/copy.yaml'),
  schema: draftText,
});

const repos = defineCollection({
  loader: file('src/data/open-science.yaml'),
  schema: z
    .object({ id: z.string(), label: z.string().trim().min(1), url: z.string().trim().default('') })
    .strict(),
});

export const collections = { work, research, copy, repos };

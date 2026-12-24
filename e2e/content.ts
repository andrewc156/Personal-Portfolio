import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const RIVERNETS_PDF = '/posters/rivernets-analytics-day-2026.pdf';
export const RIVERNETS_POSTER = '/research/water-quality/poster/';

export function readYamlDir<T>(dir: string): { id: string; data: T }[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => ({
      id: f.replace(/\.yaml$/, ''),
      data: parse(readFileSync(join(dir, f), 'utf8')) as T,
    }));
}

interface ResearchYaml {
  title: string;
  order: number;
  advisor?: string;
  position?: { highlights?: string[] };
}

export const AREAS = readYamlDir<ResearchYaml>(join(process.cwd(), 'src/content/research')).sort(
  (a, b) => a.data.order - b.data.order,
);

import { z } from 'astro/zod';

export const monthField = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'must be YYYY-MM');

/** ISO dates sort chronologically at the precision shared by both endpoints. */
export function rangeIsOrdered(start: string, end?: string): boolean {
  if (!end) return true;
  const precision = Math.min(start.length, end.length);
  return start.slice(0, precision) <= end.slice(0, precision);
}

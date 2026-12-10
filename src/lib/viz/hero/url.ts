/** Preserve the current page, fragment and unrelated query parameters on legacy or seeded links. */
export function heroHref(href: string, seed?: number): string {
  const url = new URL(href);
  url.searchParams.delete('mode');
  if (seed !== undefined) url.searchParams.set('seed', String(seed));
  return url.href;
}

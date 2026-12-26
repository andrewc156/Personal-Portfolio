import { headersForPath, type HeaderRule, type ResolvedHeaders } from './headers';

export const APEX_HOST = 'andrewchincea.com';
export const WWW_HOST = `www.${APEX_HOST}`;

export interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsBinding;
}

/** The canonical URL for a request on one of our hosts, or null if none is needed. */
export function canonicalRedirect(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  const isWww = host === WWW_HOST;
  const isApex = host === APEX_HOST;
  if (!isWww && !isApex) return null;
  if (isApex && url.protocol === 'https:') return null;
  return `https://${APEX_HOST}${url.pathname}${url.search}`;
}

function withHeaders(response: Response, { set, unset }: ResolvedHeaders) {
  // Asset lifetimes also apply to a 304 validating the cached representation.
  if (set.has('cache-control') && !response.ok && response.status !== 304) {
    if (response.status >= 400) set.set('cache-control', 'no-store');
    else set.delete('cache-control'); // A redirect has its own upstream policy.
  }
  // Cloudflare's documented pattern for editing an upstream response: the copy keeps the
  // status, statusText, body stream and encoding, and its headers are mutable.
  const out = new Response(response.body, response);
  for (const name of unset) out.headers.delete(name);
  for (const [name, value] of set) out.headers.set(name, value);
  return out;
}

function unconditionalRequest(request: Request, method = request.method) {
  const copy = new Request(request, { method });
  copy.headers.delete('If-None-Match');
  copy.headers.delete('If-Modified-Since');
  copy.headers.delete('Range');
  return copy;
}

export function createHandler(rules: HeaderRule[]) {
  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const url = new URL(request.url);
      const headers = headersForPath(rules, url.pathname);
      const location = canonicalRedirect(url);
      if (location) {
        const redirect = new Response(null, { status: 301, headers: { Location: location } });
        // Security headers too, but no per-path Cache-Control: a redirect is not the asset.
        return withHeaders(redirect, headers);
      }
      const errorDocument =
        (request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/404';
      let response = await env.ASSETS.fetch(errorDocument ? unconditionalRequest(request) : request);
      if (errorDocument && response.ok) {
        response = new Response(response.body, { status: 404, headers: response.headers });
      }
      if (response.status === 304) {
        // The fallback page has an ETag too. Verify the path exists before caching
        // this 304, using HEAD to avoid reading the asset on successful validation.
        const probe = unconditionalRequest(request, 'HEAD');
        const head = await env.ASSETS.fetch(probe);
        if (!head.ok) {
          response =
            request.method === 'HEAD'
              ? head
              : await env.ASSETS.fetch(new Request(request, { headers: probe.headers }));
        }
      }
      // The binding has no default MIME type for .f32. A path-only _headers rule
      // could also relabel the branded error page if the grid is missing.
      if (response.ok && url.pathname === '/data/colorado/grid.f32') {
        headers.set.set('content-type', 'application/octet-stream');
      }
      return withHeaders(response, headers);
    },
  };
}

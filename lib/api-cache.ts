/**
 * In-memory cache for backend GET responses.
 *
 * One server serves every tenant, so the key holds the X-Tenant and Accept-Language headers
 * as well as the URL: the same URL returns different data per tenant and language.
 * Only successful responses are stored. In-flight requests are not shared, because Workers
 * forbid awaiting another request's I/O.
 */
/** How long the home page may reuse API data */
export const HOME_CACHE_SECONDS = 300;
/** Reciter photos rarely change and cost one call each */
export const PHOTO_CACHE_SECONDS = 3600;

const MAX_ENTRIES = 500;
const TIMEOUT_MS = 10_000;

const store = new Map<string, { expires: number; body: string }>();

function keyOf(url: string, headers: Headers): string {
  return JSON.stringify([url, headers.get('x-tenant'), headers.get('accept-language')]);
}

/** GET JSON, reusing a successful response for `seconds`. Throws on any failure, storing nothing. */
export async function cachedJson<T>(url: string, init: HeadersInit, seconds: number): Promise<T> {
  const headers = new Headers(init);
  const key = keyOf(url, headers);
  const hit = store.get(key);
  // Parsed per caller, so nobody can mutate the stored copy
  if (hit && hit.expires > Date.now()) return JSON.parse(hit.body) as T;

  const response = await fetch(url, {
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`API error ${response.status}: ${url}`);
  const body = await response.text();
  const data = JSON.parse(body) as T;

  store.delete(key);
  if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value as string);
  store.set(key, { expires: Date.now() + seconds * 1000, body });
  return data;
}

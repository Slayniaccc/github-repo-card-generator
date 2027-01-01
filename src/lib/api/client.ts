import { readCache, writeCache } from './cache';
import { errorFromResponse, GitHubError } from './errors';
import { recordOffline, recordQuota } from './rateLimit';
import { clearToken, tokenFingerprint, tokenStore } from './token';

export const API_ROOT = 'https://api.github.com';
/** Cached GET responses younger than this are returned without a request. */
export const FRESH_MS = 5 * 60 * 1000;

export interface FetchOptions {
  signal?: AbortSignal;
  /** Message for a 404, in the caller's words. */
  notFound?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH';
  body?: unknown;
  /** Skip the cache for this GET. */
  noCache?: boolean;
  accept?: string;
  /** Read the body as text, for raw file contents. */
  raw?: boolean;
}

export interface FetchResult<T> {
  data: T;
  status: number;
  headers: Headers;
}

function buildHeaders(token: string | null, accept?: string): Headers {
  const headers = new Headers({
    Accept: accept ?? 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  });
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

/**
 * Every request to GitHub goes through here: auth header, ETag cache for GETs,
 * rate-limit tracking and typed errors.
 */
export async function githubRequest<T>(path: string, options: FetchOptions = {}): Promise<FetchResult<T>> {
  const method = options.method ?? 'GET';
  const url = path.startsWith('http') ? path : `${API_ROOT}${path}`;
  const token = tokenStore.get();
  const headers = buildHeaders(token, options.accept);
  const cacheable = method === 'GET' && !options.noCache;
  const fingerprint = cacheable ? await tokenFingerprint(token) : '';
  const cached = cacheable ? await readCache<T>(url) : undefined;
  const usable = cached && cached.tokenHash === fingerprint ? cached : undefined;

  if (usable && Date.now() - usable.storedAt < FRESH_MS) {
    return { data: usable.data, status: 200, headers: new Headers() };
  }
  if (usable?.etag) headers.set('If-None-Match', usable.etag);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      signal: options.signal,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (reason) {
    if (reason instanceof Error && reason.name === 'AbortError') throw reason;
    if (usable) {
      recordOffline(usable.storedAt);
      return { data: usable.data, status: 200, headers: new Headers() };
    }
    throw new GitHubError('network', "Couldn't reach GitHub. Check your connection and try again.");
  }

  recordQuota(response.headers);

  if (response.status === 304 && usable) {
    await writeCache(url, { ...usable, storedAt: Date.now() });
    return { data: usable.data, status: 304, headers: response.headers };
  }
  if (!response.ok) {
    const error = errorFromResponse(response, options.notFound ?? 'Not found on GitHub.');
    if (error.kind === 'unauthorized' && token) clearToken();
    throw error;
  }

  const data = (response.status === 204 ? null : options.raw ? await response.text() : await response.json()) as T;
  if (cacheable && response.status === 200) {
    await writeCache(url, { etag: response.headers.get('etag'), data, storedAt: Date.now(), tokenHash: fingerprint });
  }
  return { data, status: response.status, headers: response.headers };
}

export async function githubFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  return (await githubRequest<T>(path, options)).data;
}

/** Runs `task` over `items` with at most `limit` running at once, keeping result order. */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await task(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

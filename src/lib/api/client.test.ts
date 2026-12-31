import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMemoryCache } from './cache';
import { FRESH_MS, githubFetch, mapWithConcurrency } from './client';
import { GitHubError } from './errors';
import { apiStatus } from './rateLimit';
import { clearToken, setToken, tokenStore } from './token';

function jsonResponse(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  return new Response(init.status === 304 ? null : JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'content-type': 'application/json', ...init.headers },
  });
}

const fetchMock = vi.fn<typeof fetch>();
let path = 0;
const uniquePath = () => `/test/${(path += 1)}`;

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  clearMemoryCache();
  clearToken();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-30T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function headersOf(call: number): Headers {
  return fetchMock.mock.calls[call][1]?.headers as Headers;
}

describe('githubFetch caching', () => {
  it('returns a fresh cached response without a request', async () => {
    const url = uniquePath();
    fetchMock.mockResolvedValueOnce(jsonResponse({ n: 1 }, { headers: { etag: '"a"' } }));
    await githubFetch(url);
    expect(await githubFetch(url)).toEqual({ n: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('revalidates a stale entry with If-None-Match and reuses it on 304', async () => {
    const url = uniquePath();
    fetchMock.mockResolvedValueOnce(jsonResponse({ n: 1 }, { headers: { etag: '"a"' } }));
    await githubFetch(url);
    vi.setSystemTime(Date.now() + FRESH_MS + 1);
    fetchMock.mockResolvedValueOnce(jsonResponse(null, { status: 304 }));
    expect(await githubFetch(url)).toEqual({ n: 1 });
    expect(headersOf(1).get('If-None-Match')).toBe('"a"');
  });

  it('does not reuse an ETag saved under a different token', async () => {
    const url = uniquePath();
    fetchMock.mockResolvedValueOnce(jsonResponse({ n: 1 }, { headers: { etag: '"a"' } }));
    await githubFetch(url);
    setToken('ghp_test', false);
    fetchMock.mockResolvedValueOnce(jsonResponse({ n: 2 }));
    expect(await githubFetch(url)).toEqual({ n: 2 });
    expect(headersOf(1).get('If-None-Match')).toBeNull();
    expect(headersOf(1).get('Authorization')).toBe('Bearer ghp_test');
  });

  it('returns stale data and records offline when the network fails', async () => {
    const url = uniquePath();
    fetchMock.mockResolvedValueOnce(jsonResponse({ n: 1 }, { headers: { etag: '"a"' } }));
    await githubFetch(url);
    const savedAt = Date.now();
    vi.setSystemTime(Date.now() + FRESH_MS + 1);
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await githubFetch(url)).toEqual({ n: 1 });
    expect(apiStatus.get().offlineSavedAt).toBe(savedAt);
  });
});

describe('githubFetch errors', () => {
  it.each([
    [404, {}, 'not-found'],
    [401, {}, 'unauthorized'],
    [403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1798660000' }, 'rate-limited'],
    [429, { 'retry-after': '30' }, 'rate-limited'],
    [403, {}, 'forbidden'],
    [500, {}, 'server'],
  ])('maps HTTP %i to %s', async (status, headers, kind) => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'x' }, { status, headers: headers }));
    await expect(githubFetch(uniquePath())).rejects.toMatchObject({ kind });
  });

  it('uses the caller wording for a 404', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 404 }));
    await expect(githubFetch(uniquePath(), { notFound: 'No such user.' })).rejects.toThrow('No such user.');
  });

  it('clears a token GitHub rejects', async () => {
    setToken('ghp_bad', false);
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));
    await expect(githubFetch(uniquePath())).rejects.toBeInstanceOf(GitHubError);
    expect(tokenStore.get()).toBeNull();
  });

  it('throws a network error when offline with nothing cached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(githubFetch(uniquePath())).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('quota tracking', () => {
  it('records remaining requests per resource', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse([], {
        headers: {
          'x-ratelimit-remaining': '47',
          'x-ratelimit-limit': '60',
          'x-ratelimit-reset': '1798660000',
          'x-ratelimit-resource': 'core',
        },
      }),
    );
    await githubFetch(uniquePath());
    expect(apiStatus.get().quotas.core).toEqual({ remaining: 47, limit: 60, resetAt: 1798660000000 });
  });
});

describe('mapWithConcurrency', () => {
  it('never runs more than the limit at once and keeps order', async () => {
    vi.useRealTimers();
    let running = 0;
    let peak = 0;
    const result = await mapWithConcurrency([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5 - (n % 3)));
      running -= 1;
      return n * 2;
    });
    expect(result).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect(peak).toBe(3);
  });
});

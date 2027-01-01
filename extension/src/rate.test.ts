import { describe, expect, it } from 'vitest';
import type { ScoutSummary } from './messages';
import { parseSettings, reportUrl } from './messages';
import { CACHE_MS, rate, type CacheStore } from './rate';

const now = new Date('2026-12-30T12:00:00Z');

function memoryCache(initial: Record<string, ScoutSummary> = {}): CacheStore & { data: Record<string, ScoutSummary> } {
  const data = { ...initial };
  return {
    data,
    get: (key) => Promise.resolve(data[key]),
    set: (key, value) => {
      data[key] = value;
      return Promise.resolve();
    },
  };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Promise.resolve(Response.json(body, { status, headers }));

function github(requests: string[], options: { limited?: boolean } = {}) {
  return (input: string, init?: RequestInit) => {
    requests.push(`${input} ${new Headers(init?.headers).get('authorization') ?? '-'}`);
    if (options.limited) return json({ message: 'rate limited' }, 403, { 'x-ratelimit-remaining': '0' });
    const path = input.replace('https://api.github.com', '');
    if (path === '/users/octo') return json({ login: 'octo', name: null, avatar_url: '' });
    if (path.startsWith('/users/octo/repos')) {
      return json([
        {
          name: 'api',
          description: 'An API',
          topics: ['x'],
          pushed_at: '2026-12-01T00:00:00Z',
          stargazers_count: 0,
          forks_count: 0,
          archived: false,
          fork: false,
          license: null,
          language: 'Go',
          default_branch: 'main',
        },
      ]);
    }
    if (path.includes('/git/trees/')) return json({ truncated: false, tree: [{ path: 'main_test.go', size: 5 }] });
    if (path.endsWith('/languages')) return json({ Go: 100 });
    if (path.endsWith('/stats/participation')) return json({ owner: Array<number>(52).fill(1) });
    return json({ message: 'Not Found' }, 404);
  };
}

describe('rate', () => {
  it('rates, caches and reuses the rating', async () => {
    const requests: string[] = [];
    const cache = memoryCache();
    const first = await rate('octo', { fetch: github(requests), token: 'tok', cache, now });
    expect(first.ok && first.data.position).toBe('GO');
    expect(first.ok && first.cached).toBe(false);
    expect(requests.every((line) => line.endsWith('Bearer tok'))).toBe(true);

    const count = requests.length;
    const second = await rate('OCTO', { fetch: github(requests), token: 'tok', cache, now });
    expect(second.ok && second.cached).toBe(true);
    expect(requests.length).toBe(count);
  });

  it('rates again once the cache is old, or when asked to', async () => {
    const requests: string[] = [];
    const cache = memoryCache();
    await rate('octo', { fetch: github(requests), token: '', cache, now });
    const later = new Date(now.getTime() + CACHE_MS + 1);
    expect((await rate('octo', { fetch: github(requests), token: '', cache, now: later })).ok).toBe(true);
    const fresh = await rate('octo', { fetch: github(requests), token: '', cache, now: later, fresh: true });
    expect(fresh.ok && fresh.cached).toBe(false);
  });

  it('explains rate limits and bad usernames', async () => {
    const limited = await rate('octo', { fetch: github([], { limited: true }), token: '', cache: memoryCache(), now });
    expect(limited).toEqual({ ok: false, error: expect.stringContaining('Add a token') as unknown });
    expect((await rate('not a user', { fetch: github([]), token: '', cache: memoryCache(), now })).ok).toBe(false);
  });
});

describe('settings', () => {
  it('falls back field by field and only accepts https app addresses', () => {
    expect(parseSettings({ token: ' abc ', appUrl: 'javascript:alert(1)' })).toEqual({
      token: 'abc',
      appUrl: 'https://slayniaccc.github.io/github-repo-card-generator/',
    });
    expect(reportUrl('https://x.dev/app/?old=1', 'octo')).toBe('https://x.dev/app/?user=octo');
  });
});

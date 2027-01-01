import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRepo } from '../../test/fixtures';
import { clearCache } from '../api/cache';
import { clearToken, setToken } from '../api/token';
import { eligibleRepos, scoutProfile } from './fetchScouting';

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => new Response(status === 202 ? '{}' : JSON.stringify(body), { status });

function route(handler: (path: string) => Response) {
  fetchMock.mockImplementation((input) =>
    Promise.resolve(
      handler((input instanceof Request ? input.url : input.toString()).replace('https://api.github.com', '')),
    ),
  );
}

beforeEach(async () => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  await clearCache();
  clearToken();
});
afterEach(() => vi.unstubAllGlobals());

const repos = [
  makeRepo({ id: 1, name: 'octocat', full_name: 'octocat/octocat', pushed_at: '2026-12-29T00:00:00Z' }),
  makeRepo({ id: 2, name: 'app', full_name: 'octocat/app', pushed_at: '2026-12-20T00:00:00Z', stargazers_count: 4 }),
  makeRepo({ id: 3, name: 'fork', full_name: 'octocat/fork', fork: true, pushed_at: '2026-12-28T00:00:00Z' }),
  makeRepo({ id: 4, name: 'old', full_name: 'octocat/old', archived: true, pushed_at: '2025-01-01T00:00:00Z' }),
];

describe('eligibleRepos', () => {
  it('skips the profile README repo and forks, newest push first', () => {
    expect(eligibleRepos('Octocat', repos, { includeForks: false, includeArchived: true }).map((r) => r.name)).toEqual([
      'app',
      'old',
    ]);
    expect(eligibleRepos('octocat', repos, { includeForks: true, includeArchived: false }).map((r) => r.name)).toEqual([
      'fork',
      'app',
    ]);
  });
});

describe('scoutProfile', () => {
  it('scores each repo from its tree and reports progress', async () => {
    route((path) => {
      if (path.includes('/git/trees/')) {
        return json({
          truncated: path.includes('/old/'),
          tree: [
            { path: 'README.md', size: 500, type: 'blob' },
            { path: 'src/a.test.ts', size: 10, type: 'blob' },
          ],
        });
      }
      if (path.endsWith('/languages')) return json({ TypeScript: 1000 });
      if (path.endsWith('/stats/participation')) return json({ all: [], owner: Array(52).fill(1) });
      return json({}, 404);
    });
    const progress: number[] = [];
    const result = await scoutProfile('octocat', repos, {
      includeForks: false,
      includeArchived: true,
      onProgress: (done) => progress.push(done),
      now: new Date('2026-12-30T00:00:00Z'),
    });
    expect(result.repos.map((r) => [r.name, r.score])).toEqual([
      ['app', 60],
      ['old', 40],
    ]);
    expect(result.partlyChecked).toEqual(['old']);
    expect(result.attributes.consistency).toBe(99);
    expect(result.weeklyCommits?.[0]).toBe(1);
    expect(progress).toEqual([0, 1, 2]);
    expect(result.rated).toBe(2);
    expect(result.limitedBy).toBeNull();
  });

  it('reports consistency as unknown when GitHub keeps answering 202', async () => {
    route((path) => {
      if (path.endsWith('/stats/participation')) return json({}, 202);
      if (path.endsWith('/languages')) return json({});
      return json({ truncated: false, tree: [] });
    });
    const result = await scoutProfile('octocat', repos.slice(0, 2), {
      includeForks: false,
      includeArchived: true,
      retryDelayMs: 1,
    });
    expect(result.weeklyCommits).toBeNull();
    expect(result.attributes.consistency).toBe(1);
  });

  it('rates fewer repos without a token and says why', async () => {
    route((path) =>
      path.endsWith('/languages')
        ? json({})
        : path.includes('participation')
          ? json({ owner: [] })
          : json({ truncated: false, tree: [] }),
    );
    const many = Array.from({ length: 12 }, (_, i) =>
      makeRepo({ id: 10 + i, name: `r${i}`, full_name: `octocat/r${i}` }),
    );
    const result = await scoutProfile('octocat', many, { includeForks: false, includeArchived: true });
    expect(result.rated).toBe(10);
    expect(result.eligible).toBe(12);
    expect(result.limitedBy).toBe('no-token');

    setToken('ghp_x', false);
    await clearCache();
    const withToken = await scoutProfile('octocat', many, { includeForks: false, includeArchived: true });
    expect(withToken.rated).toBe(12);
    expect(withToken.limitedBy).toBeNull();
  });
});

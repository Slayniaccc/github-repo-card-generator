import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRepo } from '../../test/fixtures';
import { clearCache } from '../api/cache';
import type { ScoutingResult } from '../scouting/fetchScouting';
import { fetchSecurity } from '../security/fetchSecurity';
import { fetchRepoEvidence } from './fetchEvidence';

const fetchMock = vi.fn<typeof fetch>();
const result = {
  repos: [
    {
      name: 'app',
      checks: { tests: true, ci: true },
      signals: {
        rootFiles: ['package.json', 'package-lock.json'],
        security: { risky: [], policy: null, updates: null },
      },
    },
  ],
  languagesByRepo: {},
} as unknown as ScoutingResult;
const repos = [makeRepo({ name: 'app' })];
const rateLimited = () => new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0' } });
const missing = () => new Response('{}', { status: 404 });

beforeEach(async () => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  await clearCache();
});
afterEach(() => vi.unstubAllGlobals());

describe('a file GitHub won’t return', () => {
  it('is an error when rate limited, not a skill gap or a clean lockfile', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(rateLimited()));
    await expect(fetchRepoEvidence('octocat', repos, result)).rejects.toMatchObject({ kind: 'rate-limited' });
    await expect(fetchSecurity('octocat', result)).rejects.toMatchObject({ kind: 'rate-limited' });
  });

  it('counts as nothing to read when it’s missing', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(missing()));
    expect((await fetchRepoEvidence('octocat', repos, result))[0].dependencies).toEqual([]);
    expect((await fetchSecurity('octocat', result)).repos[0].lockfile).toBeNull();
  });
});

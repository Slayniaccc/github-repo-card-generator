import { describe, expect, it } from 'vitest';
import { makeRepo } from '../test/fixtures';
import { analyzeRepos } from './format';
import { countHidden, DEFAULT_REPO_FILTER, filterRepos, matchesQuery, parseStoredRepoFilter } from './repos';

const source = makeRepo({ id: 1, name: 'source' });
const fork = makeRepo({ id: 2, name: 'fork', fork: true });
const archived = makeRepo({ id: 3, name: 'archived', archived: true });
const archivedFork = makeRepo({ id: 4, name: 'archived-fork', fork: true, archived: true });
const repos = [source, fork, archived, archivedFork];

const names = (list: typeof repos) => list.map((repo) => repo.name);

describe('filterRepos', () => {
  it.each([
    [{ includeForks: true, includeArchived: true }, ['source', 'fork', 'archived', 'archived-fork']],
    [{ includeForks: false, includeArchived: true }, ['source', 'archived']],
    [{ includeForks: true, includeArchived: false }, ['source', 'fork']],
    [{ includeForks: false, includeArchived: false }, ['source']],
  ])('applies %o', (filter, expected) => {
    expect(names(filterRepos(repos, filter))).toEqual(expected);
  });

  it('hides forks but keeps archived repos by default', () => {
    expect(names(filterRepos(repos, DEFAULT_REPO_FILTER))).toEqual(['source', 'archived']);
  });

  it('returns an empty list for an account with only forks', () => {
    expect(filterRepos([fork], DEFAULT_REPO_FILTER)).toEqual([]);
  });
});

describe('countHidden', () => {
  it('counts an archived fork once, as a fork', () => {
    expect(countHidden(repos, { includeForks: false, includeArchived: false })).toEqual({ forks: 2, archived: 1 });
  });

  it('counts nothing when both are included', () => {
    expect(countHidden(repos, { includeForks: true, includeArchived: true })).toEqual({ forks: 0, archived: 0 });
  });
});

describe('analyzeRepos with filtered repos', () => {
  const popularFork = makeRepo({ id: 10, name: 'popular-fork', fork: true, stargazers_count: 900, language: 'C' });
  const own = makeRepo({ id: 11, name: 'own', stargazers_count: 12, language: 'TypeScript' });
  const ownOther = makeRepo({ id: 12, name: 'own-other', stargazers_count: 3, language: 'TypeScript' });
  const all = [popularFork, own, ownOther];

  it('counts the fork when forks are included', () => {
    const analysis = analyzeRepos(all);
    expect(analysis.mostPopular?.name).toBe('popular-fork');
    expect(analysis.totalStars).toBe(915);
    expect(analysis.repoCount).toBe(3);
  });

  it('ignores the fork once filtered', () => {
    const analysis = analyzeRepos(filterRepos(all, DEFAULT_REPO_FILTER));
    expect(analysis.mostPopular?.name).toBe('own');
    expect(analysis.totalStars).toBe(15);
    expect(analysis.languages).toEqual({ TypeScript: 2 });
    expect(analysis.repoCount).toBe(2);
  });
});

describe('parseStoredRepoFilter', () => {
  it.each([null, undefined, 'yes', 42, []])('falls back to defaults for %o', (value) => {
    expect(parseStoredRepoFilter(value)).toEqual(DEFAULT_REPO_FILTER);
  });

  it('keeps valid fields and replaces invalid ones', () => {
    expect(parseStoredRepoFilter({ includeForks: true, includeArchived: 'no' })).toEqual({
      includeForks: true,
      includeArchived: DEFAULT_REPO_FILTER.includeArchived,
    });
  });
});

describe('matchesQuery', () => {
  const repo = makeRepo({
    name: 'tickmap-service',
    description: 'Live odds over WebSockets',
    topics: ['spring-boot'],
    language: 'Java',
  });

  it('matches every word across name, description, topics and language', () => {
    expect(matchesQuery(repo, 'TICK websockets')).toBe(true);
    expect(matchesQuery(repo, 'spring java')).toBe(true);
    expect(matchesQuery(repo, 'tick python')).toBe(false);
    expect(matchesQuery(repo, '   ')).toBe(true);
  });
});

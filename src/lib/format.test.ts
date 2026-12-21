import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRepo } from '../test/fixtures';
import { analyzeRepos, formatDate, formatNumber } from './format';

describe('formatNumber', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1_000, '1K'],
    [1_500, '1.5K'],
    [999_949, '999.9K'],
    [999_999, '1M'],
    [1_000_000, '1M'],
  ])('formats %i as %s', (value, expected) => {
    expect(formatNumber(value)).toBe(expected);
  });
});

describe('formatDate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [0, 'Today'],
    [1, 'Yesterday'],
    [6, '6 days ago'],
    [7, '1 week ago'],
    [8, '1 week ago'],
    [30, '1 month ago'],
    [40, '1 month ago'],
    [365, '1 year ago'],
    [400, '1 year ago'],
  ])('formats a date %i days back as %s', (days, expected) => {
    const date = new Date(Date.now() - days * 86_400_000).toISOString();
    expect(formatDate(date)).toBe(expected);
  });
});

describe('analyzeRepos', () => {
  it('returns zero totals and no most popular repo for an empty list', () => {
    const analysis = analyzeRepos([]);
    expect(analysis.totalStars).toBe(0);
    expect(analysis.totalForks).toBe(0);
    expect(analysis.languages).toEqual({});
    expect(analysis.mostPopular).toBeUndefined();
    expect(analysis.repoCount).toBe(0);
  });

  it('sums stars and forks, counts languages and picks the most starred repo', () => {
    const popular = makeRepo({ id: 2, name: 'popular', stargazers_count: 50, forks_count: 4 });
    const analysis = analyzeRepos([
      makeRepo({ id: 1, stargazers_count: 3, forks_count: 1 }),
      popular,
      makeRepo({ id: 3, language: 'Go', stargazers_count: 7, forks_count: 10 }),
      makeRepo({ id: 4, language: null }),
    ]);
    expect(analysis).toEqual({
      totalStars: 60,
      totalForks: 15,
      languages: { TypeScript: 2, Go: 1 },
      mostPopular: popular,
      repoCount: 4,
    });
  });
});

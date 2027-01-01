import { describe, expect, it } from 'vitest';
import { changesBetween, monthlyPoints, ratingAt, weeksEndingAt, type RepoSnapshot } from './history';

const now = new Date('2026-12-30T00:00:00Z');

describe('monthlyPoints', () => {
  it('goes back a month at a time and ends today', () => {
    expect(monthlyPoints(now, 3).map((date) => date.toISOString().slice(0, 10))).toEqual([
      '2026-10-30',
      '2026-11-30',
      '2026-12-30',
    ]);
  });

  it('uses the last day of a shorter month instead of rolling into the next', () => {
    const points = monthlyPoints(new Date('2026-12-31T21:00:00Z'), 11).map((date) => date.toISOString().slice(0, 10));
    expect(points.slice(-3)).toEqual(['2026-10-31', '2026-11-30', '2026-12-31']);
    expect(points[0]).toBe('2026-02-28');
  });
});

describe('weeksEndingAt', () => {
  const series = Array.from({ length: 52 }, (_, index) => index);
  it('takes the 26 weeks ending now', () => {
    expect(weeksEndingAt(series, now, now)).toEqual(series.slice(26));
  });
  it('shifts back by whole weeks', () => {
    const earlier = new Date(now.getTime() - 4 * 7 * 86_400_000);
    expect(weeksEndingAt(series, now, earlier)).toEqual(series.slice(22, 48));
  });
  it('returns null when the series doesn’t reach back far enough', () => {
    expect(weeksEndingAt(series, now, new Date('2026-01-01T00:00:00Z'))).toBeNull();
  });
});

const snapshot = (name: string, paths: string[], commitDate: string | null = '2026-10-01T00:00:00Z'): RepoSnapshot => ({
  name,
  commitDate,
  tree: paths.map((path) => ({ path, size: path.startsWith('README') ? 900 : 10 })),
  truncated: false,
  hasLicence: false,
  description: null,
});

describe('ratingAt and changesBetween', () => {
  const base = { now, weeksByRepo: { a: Array(52).fill(1) }, languageBytes: { TypeScript: 1 }, stars: 0, forks: 0 };

  it('leaves out repos with no commits yet and rates the rest at that date', () => {
    const point = ratingAt({
      ...base,
      at: new Date('2026-10-30T00:00:00Z'),
      snapshots: [snapshot('a', ['README.md']), snapshot('b', [], null)],
    });
    expect(point.repos.map((repo) => repo.name)).toEqual(['a']);
    expect(point.repos[0].score).toBe(35);
    expect(point.attributes.consistency).toBe(99);
  });

  it('lists the checks gained between two points', () => {
    const before = ratingAt({
      ...base,
      at: new Date('2026-10-30T00:00:00Z'),
      snapshots: [snapshot('a', ['README.md'])],
    });
    const after = ratingAt({
      ...base,
      at: new Date('2026-11-30T00:00:00Z'),
      snapshots: [snapshot('a', ['README.md', 'LICENSE', 'src/x.test.ts']), snapshot('c', ['README.md'])],
    });
    expect(changesBetween(before, after).map((change) => change.text)).toEqual([
      'Added tests to a',
      'Added a licence to a',
      'Started c',
    ]);
    expect(after.overall).toBeGreaterThan(before.overall);
  });
});

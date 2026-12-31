import { describe, expect, it } from 'vitest';
import type { RepoSignals } from './detect';
import { ATTRIBUTE_ORDER, SCOUTING_RULES } from './rules';
import {
  clampRating,
  computeAttributes,
  impactRating,
  overallRating,
  rangeRating,
  scoreRepo,
  summarise,
} from './score';

const now = new Date('2026-12-30T00:00:00Z');
const empty: RepoSignals = {
  tests: [],
  ci: [],
  licence: null,
  readme: null,
  deploy: [],
  partlyChecked: false,
  stack: null,
  rootFiles: [],
  security: { risky: [], policy: null, updates: null },
};
const full: RepoSignals = {
  tests: ['a.test.ts'],
  ci: ['.github/workflows/ci.yml'],
  licence: 'LICENSE',
  readme: { path: 'README.md', size: 2000 },
  deploy: ['vercel.json'],
  partlyChecked: false,
  stack: null,
  rootFiles: [],
  security: { risky: [], policy: null, updates: null },
};
const meta = {
  name: 'r',
  description: 'A thing',
  topics: ['react'],
  pushedAt: '2026-12-20T00:00:00Z',
  stars: 0,
  forks: 0,
};

describe('rules', () => {
  it('weights add up to 1 and repo points to 100', () => {
    expect(Object.values(SCOUTING_RULES.weights).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(Object.values(SCOUTING_RULES.repoPoints).reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe('scoreRepo', () => {
  it('gives 100 when every check passes and 0 when none do', () => {
    expect(scoreRepo(meta, full, now).score).toBe(100);
    expect(scoreRepo({ ...meta, description: null, pushedAt: '2025-01-01T00:00:00Z' }, empty, now).score).toBe(0);
  });

  it('needs a README of at least the minimum size', () => {
    const thin = { ...full, readme: { path: 'README.md', size: SCOUTING_RULES.readmeMinBytes - 1 } };
    expect(scoreRepo(meta, thin, now).checks.readme).toBe(false);
  });

  it('needs both a description and a topic', () => {
    expect(scoreRepo({ ...meta, topics: [] }, full, now).checks.descriptionAndTopic).toBe(false);
  });

  it('counts a push exactly 90 days ago as recent and 91 as not', () => {
    expect(scoreRepo({ ...meta, pushedAt: '2026-10-01T00:00:00Z' }, full, now).checks.recent).toBe(true);
    expect(scoreRepo({ ...meta, pushedAt: '2026-09-30T00:00:00Z' }, full, now).checks.recent).toBe(false);
  });

  it('ships with a homepage, Pages or deploy files', () => {
    expect(scoreRepo(meta, empty, now).ships).toBe(false);
    expect(scoreRepo({ ...meta, homepage: 'https://x.dev' }, empty, now).ships).toBe(true);
    expect(scoreRepo({ ...meta, hasPages: true }, empty, now).ships).toBe(true);
  });
});

describe('rangeRating and impactRating', () => {
  it.each([
    [{}, 1],
    [{ TypeScript: 100 }, 40],
    [{ TypeScript: 50, Java: 50 }, 60],
    [{ a: 1, b: 1, c: 1 }, 75],
    [{ a: 1, b: 1, c: 1, d: 1 }, 88],
    [{ a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 }, 99],
    [{ TypeScript: 97, CSS: 3 }, 40],
  ])('range of %o is %i', (bytes, expected) => {
    expect(rangeRating(bytes)).toBe(expected);
  });

  it('puts impact on a log scale and clamps it', () => {
    expect(impactRating(0, 0)).toBe(1);
    expect(impactRating(19, 0)).toBe(33);
    expect(impactRating(9, 0)).toBe(25);
    expect(impactRating(100000, 0)).toBe(99);
    expect(impactRating(0, 5)).toBe(impactRating(10, 0));
  });
});

describe('computeAttributes and overallRating', () => {
  it('keeps every attribute between 1 and 99', () => {
    const attributes = computeAttributes({ repos: [], weeklyCommits: [], languageBytes: {}, stars: 0, forks: 0 });
    for (const key of ATTRIBUTE_ORDER) {
      expect(attributes[key]).toBeGreaterThanOrEqual(1);
      expect(attributes[key]).toBeLessThanOrEqual(99);
    }
    expect(clampRating(150)).toBe(99);
  });

  it('gives the same rating for the same input every time', () => {
    const repos = [scoreRepo(meta, full, now), scoreRepo({ ...meta, name: 's', topics: [] }, empty, now)];
    const weeks = Array.from({ length: 52 }, (_, i) => (i % 2 ? 3 : 0));
    const input = { repos, weeklyCommits: weeks, languageBytes: { TypeScript: 70, Java: 30 }, stars: 19, forks: 0 };
    const attributes = computeAttributes(input);
    expect(attributes).toEqual({ quality: 60, consistency: 50, docs: 50, shipping: 50, range: 60, impact: 33 });
    // 0.3×60 + 0.2×50 + 0.15×50 + 0.15×50 + 0.1×60 + 0.1×33 = 52.3
    expect(overallRating(attributes)).toBe(52);
    expect(overallRating(computeAttributes(input))).toBe(52);
  });

  it('summarises the strongest and weakest attributes', () => {
    const text = summarise(
      { quality: 53, consistency: 91, docs: 59, shipping: 36, range: 75, impact: 31 },
      {
        quality: 'Quality',
        consistency: 'Consistency',
        docs: 'Docs',
        shipping: 'Shipping',
        range: 'Range',
        impact: 'Impact',
      },
    );
    expect(text).toBe('Strongest on consistency (91) and range (75). Weakest on impact (31).');
  });
});

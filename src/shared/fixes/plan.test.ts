import { describe, expect, it } from 'vitest';
import type { RepoScore } from '../scouting';
import { buildFixPlan, simulate } from './plan';
import { ciWorkflow, mitLicence } from './templates';

function repo(name: string, overrides: Partial<RepoScore['checks']> = {}, extra: Partial<RepoScore> = {}): RepoScore {
  const checks = {
    tests: true,
    ci: true,
    recent: true,
    readme: true,
    licence: true,
    descriptionAndTopic: false,
    ...overrides,
  };
  const points = { tests: 25, ci: 20, recent: 20, readme: 15, licence: 10, descriptionAndTopic: 10 };
  return {
    name,
    checks,
    score: Object.entries(checks).reduce((sum, [key, ok]) => sum + (ok ? points[key as keyof typeof points] : 0), 0),
    signals: {
      tests: [],
      ci: [],
      licence: null,
      readme: null,
      deploy: [],
      partlyChecked: false,
      stack: { kind: 'maven' },
      rootFiles: [],
      security: { risky: [], policy: null, updates: null },
    },
    ships: false,
    archived: false,
    ...extra,
  };
}

const context = {
  owner: 'me',
  holder: 'Abdirahman Abdikadir',
  year: 2026,
  repoUrl: (name: string) => `https://github.com/me/${name}`,
};
const base = { weeklyCommits: Array(52).fill(1), languageBytes: { Java: 1 }, stars: 0, forks: 0 };

describe('simulate', () => {
  it('raises quality by the check points spread across all repos', () => {
    const repos = [repo('a', { licence: false }), repo('b')];
    const { attributeGains } = simulate({ ...base, repos }, new Set(['a']), 'licence');
    expect(attributeGains.quality).toBe(5);
  });
});

describe('buildFixPlan', () => {
  it('orders fixes by overall gain and skips archived repos', () => {
    const repos = [
      repo('a', { licence: false, ci: false }),
      repo('b', { licence: false }),
      repo('old', { licence: false }, { archived: true }),
    ];
    const plan = buildFixPlan({ ...base, repos }, context);
    expect(plan.map((group) => group.kind).sort()).toEqual(['about', 'ci', 'licence']);
    expect(plan.find((g) => g.kind === 'licence')?.repos.map((fix) => fix.repo)).toEqual(['a', 'b']);
    for (let i = 1; i < plan.length; i += 1)
      expect(plan[i - 1].overallGain).toBeGreaterThanOrEqual(plan[i].overallGain);
    // A description and topics also raise Docs, so across two repos it beats CI on one.
    expect(plan[0].kind).toBe('about');
    expect(plan[0].attributeGains.docs).toBeGreaterThan(0);
  });

  it('proposes files where it can and links to GitHub where it can’t', () => {
    const repos = [
      repo('a', { ci: false, tests: false }),
      repo('b', { ci: false }, { signals: { ...repo('x').signals, stack: null } }),
    ];
    const plan = buildFixPlan({ ...base, repos }, context);
    const ci = plan.find((group) => group.kind === 'ci');
    expect(ci?.repos[0].file?.path).toBe('.github/workflows/ci.yml');
    expect(ci?.repos[1].manual?.url).toBe('https://github.com/me/b/actions/new');
    expect(plan.find((group) => group.kind === 'tests')?.repos[0].file).toBeUndefined();
  });

  it('returns nothing when every check passes', () => {
    expect(buildFixPlan({ ...base, repos: [repo('a', { descriptionAndTopic: true })] }, context)).toEqual([]);
  });
});

describe('templates', () => {
  it('fills the licence holder and year', () => {
    expect(mitLicence('Abdirahman Abdikadir', 2026)).toContain('Copyright (c) 2026 Abdirahman Abdikadir');
  });

  it.each([
    [{ kind: 'node', packageManager: 'npm', hasLockfile: true } as const, ['npm ci', 'npm run test --if-present']],
    [{ kind: 'node', packageManager: 'npm', hasLockfile: false } as const, ['npm install']],
    [
      { kind: 'node', packageManager: 'pnpm', hasLockfile: true } as const,
      ['pnpm/action-setup', 'pnpm install --frozen-lockfile'],
    ],
    [{ kind: 'maven' } as const, ['mvn -B verify', 'cache: maven']],
    [{ kind: 'gradle' } as const, ['./gradlew build']],
    [{ kind: 'python', requirements: true, pyproject: false } as const, ['pip install -r requirements.txt', 'pytest']],
  ])('builds a workflow for %o', (stack, expected) => {
    const workflow = ciWorkflow(stack) ?? '';
    for (const line of expected) expect(workflow).toContain(line);
    expect(workflow).toContain('actions/checkout@v4');
  });

  it('writes workflows that pass on repos missing a lockfile, scripts or tests', () => {
    expect(ciWorkflow({ kind: 'node', packageManager: 'npm', hasLockfile: false })).not.toContain('cache:');
    expect(ciWorkflow({ kind: 'node', packageManager: 'yarn', hasLockfile: true })).toContain('cache: yarn');
    // Only npm skips a missing script with --if-present: yarn and pnpm pass the flag to it.
    expect(ciWorkflow({ kind: 'node', packageManager: 'pnpm', hasLockfile: true })).toContain(
      'npm run lint --if-present',
    );
    expect(ciWorkflow({ kind: 'python', requirements: true, pyproject: false })).toContain('pytest || [ $? -eq 5 ]');
  });

  it('has no workflow for an unknown stack', () => {
    expect(ciWorkflow(null)).toBeNull();
  });
});

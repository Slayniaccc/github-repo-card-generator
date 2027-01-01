import {
  computeAttributes,
  overallRating,
  SCOUTING_RULES,
  type AttributeInput,
  type Attributes,
  type CheckKey,
  type RepoScore,
} from '../scouting';
import { ciWorkflow, mitLicence } from './templates';

export type FixKind = 'licence' | 'ci' | 'tests' | 'about';

export interface FileChange {
  path: string;
  content: string;
}

export interface RepoFix {
  repo: string;
  /** Set when the fix is a file we can propose in a pull request. */
  file?: FileChange;
  /** Set when the change has to be made by hand, with where to make it. */
  manual?: { url: string; hint: string };
}

export interface FixGroup {
  kind: FixKind;
  title: string;
  why: string;
  repos: RepoFix[];
  /** Change to the overall rating if every repo in the group is fixed. */
  overallGain: number;
  attributeGains: Partial<Attributes>;
}

const CHECK_FOR: Record<FixKind, CheckKey> = {
  licence: 'licence',
  ci: 'ci',
  tests: 'tests',
  about: 'descriptionAndTopic',
};

function withCheck(repos: RepoScore[], names: Set<string>, check: CheckKey): RepoScore[] {
  return repos.map((repo) => {
    if (!names.has(repo.name) || repo.checks[check]) return repo;
    return {
      ...repo,
      checks: { ...repo.checks, [check]: true },
      score: repo.score + SCOUTING_RULES.repoPoints[check],
    };
  });
}

/** What the rating would become if `check` passed on every repo in `names`. */
export function simulate(input: AttributeInput, names: Set<string>, check: CheckKey) {
  const before = computeAttributes(input);
  const after = computeAttributes({ ...input, repos: withCheck(input.repos, names, check) });
  const attributeGains: Partial<Attributes> = {};
  for (const key of Object.keys(after) as Array<keyof Attributes>) {
    if (after[key] !== before[key]) attributeGains[key] = after[key] - before[key];
  }
  return { overallGain: overallRating(after) - overallRating(before), attributeGains };
}

export interface PlanContext {
  owner: string;
  holder: string;
  year: number;
  repoUrl: (name: string) => string;
}

/** Every fix worth making, biggest rating gain first. Archived repos are left alone. */
export function buildFixPlan(input: AttributeInput, context: PlanContext): FixGroup[] {
  const live = input.repos.filter((repo) => !repo.archived);
  const groups: Array<Omit<FixGroup, 'overallGain' | 'attributeGains'>> = [];

  const noLicence = live.filter((repo) => !repo.checks.licence);
  if (noLicence.length) {
    groups.push({
      kind: 'licence',
      title: `Add an MIT licence to ${plural(noLicence.length, 'repo')}`,
      why: 'Without a licence, nobody else is allowed to reuse the code, and reviewers notice.',
      repos: noLicence.map((repo) => ({
        repo: repo.name,
        file: { path: 'LICENSE', content: mitLicence(context.holder, context.year) },
      })),
    });
  }

  const noCi = live.filter((repo) => !repo.checks.ci);
  if (noCi.length) {
    groups.push({
      kind: 'ci',
      title: `Add CI to ${plural(noCi.length, 'repo')}`,
      why: 'A workflow that builds and tests every push shows the code works, not just that it exists.',
      repos: noCi.map((repo) => {
        const workflow = ciWorkflow(repo.signals.stack);
        return workflow
          ? { repo: repo.name, file: { path: '.github/workflows/ci.yml', content: workflow } }
          : {
              repo: repo.name,
              manual: {
                url: `${context.repoUrl(repo.name)}/actions/new`,
                hint: 'No package.json, pom.xml, Gradle or Python setup at the root, so pick a workflow on GitHub.',
              },
            };
      }),
    });
  }

  const noTests = live.filter((repo) => !repo.checks.tests);
  if (noTests.length) {
    groups.push({
      kind: 'tests',
      title: `Write tests for ${plural(noTests.length, 'repo')}`,
      why: 'Tests are the biggest single check. They can’t be generated for you, but even a few count.',
      repos: noTests.map((repo) => ({
        repo: repo.name,
        manual: { url: context.repoUrl(repo.name), hint: 'Add a test folder or *.test.* files.' },
      })),
    });
  }

  const noAbout = live.filter((repo) => !repo.checks.descriptionAndTopic);
  if (noAbout.length) {
    groups.push({
      kind: 'about',
      title: `Add a description and topics to ${plural(noAbout.length, 'repo')}`,
      why: 'Takes a minute per repo and makes them findable. Use the gear icon next to "About" on the repo page.',
      repos: noAbout.map((repo) => ({
        repo: repo.name,
        manual: { url: context.repoUrl(repo.name), hint: 'Edit "About": add a one-line description and a few topics.' },
      })),
    });
  }

  return groups
    .map((group) => ({
      ...group,
      ...simulate(input, new Set(group.repos.map((fix) => fix.repo)), CHECK_FOR[group.kind]),
    }))
    .filter((group) => group.repos.length > 0)
    .sort((a, b) => b.overallGain - a.overallGain || b.repos.length - a.repos.length);
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

import type { TreeEntry } from './detect';
import { detectSignals } from './detect';
import { CHECK_ORDER, SCOUTING_RULES, type CheckKey } from './rules';
import { computeAttributes, overallRating, scoreRepo, type Attributes, type RepoScore } from './score';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** `count` dates a month apart, oldest first, ending with `now`. */
export function monthlyPoints(now: Date, count: number): Date[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now);
    date.setUTCMonth(date.getUTCMonth() - (count - 1 - index));
    // The 31st has no match in a 30-day month and rolls into the next one: use that month's last day.
    if (date.getUTCDate() !== now.getUTCDate()) date.setUTCDate(0);
    return date;
  });
}

export interface RepoSnapshot {
  name: string;
  /** Last commit at or before the point, or null if the repo had no commits yet. */
  commitDate: string | null;
  tree: TreeEntry[];
  truncated: boolean;
  hasLicence: boolean;
  description: string | null;
  topics?: string[];
  homepage?: string | null;
  hasPages?: boolean;
  archived?: boolean;
}

export interface RatingPoint {
  date: string;
  overall: number;
  attributes: Attributes;
  repos: RepoScore[];
}

/**
 * The 26 weeks of commits that ended at `at`, from a 52-week series that ends at `now` (oldest first).
 * Returns null when the series doesn't reach back far enough.
 */
export function weeksEndingAt(series: number[], now: Date, at: Date): number[] | null {
  const weeksBack = Math.round((now.getTime() - at.getTime()) / WEEK_MS);
  const end = series.length - weeksBack;
  const start = end - SCOUTING_RULES.consistencyWeeks;
  if (start < 0 || end > series.length) return null;
  return series.slice(start, end);
}

export interface HistoryInput {
  at: Date;
  now: Date;
  snapshots: RepoSnapshot[];
  /** Commits per week for each repo, 52 weeks ending now, oldest first. */
  weeksByRepo: Record<string, number[]>;
  /** Today's languages and stars: GitHub keeps no history for these, so past points reuse them. */
  languageBytes: Record<string, number>;
  stars: number;
  forks: number;
}

/** The rating as it would have been at `at`, with the same rules as today's. */
export function ratingAt(input: HistoryInput): RatingPoint {
  const existing = input.snapshots.filter((snapshot) => snapshot.commitDate !== null);
  const repos = existing.map((snapshot) =>
    scoreRepo(
      {
        name: snapshot.name,
        description: snapshot.description,
        topics: snapshot.topics,
        pushedAt: snapshot.commitDate ?? input.at.toISOString(),
        homepage: snapshot.homepage,
        hasPages: snapshot.hasPages,
        stars: 0,
        forks: 0,
        archived: snapshot.archived,
      },
      detectSignals(snapshot.tree, { hasLicence: snapshot.hasLicence, truncated: snapshot.truncated }),
      input.at,
    ),
  );
  const weekly = Array.from({ length: SCOUTING_RULES.consistencyWeeks }, () => 0);
  let weeksKnown = false;
  for (const snapshot of existing) {
    const weeks = input.weeksByRepo[snapshot.name];
    const slice = weeks ? weeksEndingAt(weeks, input.now, input.at) : null;
    if (!slice) continue;
    weeksKnown = true;
    slice.forEach((commits, index) => (weekly[index] += commits));
  }
  const attributes = computeAttributes({
    repos,
    weeklyCommits: weeksKnown ? weekly : null,
    languageBytes: input.languageBytes,
    stars: input.stars,
    forks: input.forks,
  });
  return { date: input.at.toISOString(), overall: overallRating(attributes), attributes, repos };
}

export interface Change {
  repo: string;
  check: CheckKey;
  gained: boolean;
  text: string;
}

const CHANGE_WORDS: Record<CheckKey, string> = {
  tests: 'tests',
  ci: 'CI',
  recent: 'recent commits',
  readme: 'a README',
  licence: 'a licence',
  descriptionAndTopic: 'a description and topics',
};

/** Checks that flipped between two points, for "what moved the rating" notes. Recency is left out: it moves on its own. */
export function changesBetween(before: RatingPoint, after: RatingPoint): Change[] {
  const previous = new Map(before.repos.map((repo) => [repo.name, repo]));
  const changes: Change[] = [];
  for (const repo of after.repos) {
    const old = previous.get(repo.name);
    if (!old) {
      changes.push({ repo: repo.name, check: 'recent', gained: true, text: `Started ${repo.name}` });
      continue;
    }
    for (const check of CHECK_ORDER) {
      if (check === 'recent' || old.checks[check] === repo.checks[check]) continue;
      const thing = CHANGE_WORDS[check];
      changes.push({
        repo: repo.name,
        check,
        gained: repo.checks[check],
        text: repo.checks[check] ? `Added ${thing} to ${repo.name}` : `${repo.name} lost ${thing}`,
      });
    }
  }
  return changes;
}

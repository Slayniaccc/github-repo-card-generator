import type { RepoSignals } from './detect';
import { ATTRIBUTE_ORDER, CHECK_ORDER, SCOUTING_RULES, type AttributeKey, type CheckKey } from './rules';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RepoMeta {
  name: string;
  description: string | null;
  topics?: string[];
  pushedAt: string;
  homepage?: string | null;
  hasPages?: boolean;
  stars: number;
  forks: number;
  archived?: boolean;
}

export interface RepoScore {
  name: string;
  score: number;
  checks: Record<CheckKey, boolean>;
  signals: RepoSignals;
  ships: boolean;
  archived: boolean;
}

export type Attributes = Record<AttributeKey, number>;

export function clampRating(value: number): number {
  return Math.max(1, Math.min(99, Math.round(value)));
}

export function scoreRepo(meta: RepoMeta, signals: RepoSignals, now: Date): RepoScore {
  const ageDays = (now.getTime() - new Date(meta.pushedAt).getTime()) / DAY_MS;
  const checks: Record<CheckKey, boolean> = {
    tests: signals.tests.length > 0,
    ci: signals.ci.length > 0,
    recent: ageDays <= SCOUTING_RULES.recentDays,
    readme: (signals.readme?.size ?? 0) >= SCOUTING_RULES.readmeMinBytes,
    licence: signals.licence !== null,
    descriptionAndTopic: Boolean(meta.description?.trim()) && (meta.topics?.length ?? 0) > 0,
  };
  const score = CHECK_ORDER.reduce((sum, key) => sum + (checks[key] ? SCOUTING_RULES.repoPoints[key] : 0), 0);
  return {
    name: meta.name,
    score,
    checks,
    signals,
    ships: Boolean(meta.homepage) || Boolean(meta.hasPages) || signals.deploy.length > 0,
    archived: Boolean(meta.archived),
  };
}

export function rangeRating(languageBytes: Record<string, number>): number {
  const total = Object.values(languageBytes).reduce((sum, bytes) => sum + bytes, 0);
  if (total === 0) return 1;
  const count = Object.values(languageBytes).filter(
    (bytes) => bytes / total >= SCOUTING_RULES.rangeShareThreshold,
  ).length;
  if (count === 0) return 1;
  return SCOUTING_RULES.rangeScores[Math.min(count, SCOUTING_RULES.rangeScores.length) - 1];
}

export function impactRating(stars: number, forks: number): number {
  const { multiplier, forkWeight } = SCOUTING_RULES.impact;
  return clampRating(multiplier * Math.log10(1 + stars + forkWeight * forks));
}

export interface AttributeInput {
  repos: RepoScore[];
  /** Commits per week, oldest first, summed across rated repos. */
  weeklyCommits: number[] | null;
  languageBytes: Record<string, number>;
  stars: number;
  forks: number;
}

export function computeAttributes({ repos, weeklyCommits, languageBytes, stars, forks }: AttributeInput): Attributes {
  const count = Math.max(1, repos.length);
  const points = SCOUTING_RULES.repoPoints;
  const docsMax = points.readme + points.descriptionAndTopic;
  const docsEarned = repos.reduce(
    (sum, repo) =>
      sum +
      (repo.checks.readme ? points.readme : 0) +
      (repo.checks.descriptionAndTopic ? points.descriptionAndTopic : 0),
    0,
  );
  const recentWeeks = weeklyCommits?.slice(-SCOUTING_RULES.consistencyWeeks) ?? [];
  return {
    quality: clampRating(repos.reduce((sum, repo) => sum + repo.score, 0) / count),
    consistency: clampRating(
      (recentWeeks.filter((commits) => commits > 0).length / SCOUTING_RULES.consistencyWeeks) * 99,
    ),
    docs: clampRating((docsEarned / (docsMax * count)) * 99),
    shipping: clampRating((repos.filter((repo) => repo.ships).length / count) * 99),
    range: rangeRating(languageBytes),
    impact: impactRating(stars, forks),
  };
}

export function overallRating(attributes: Attributes): number {
  return clampRating(ATTRIBUTE_ORDER.reduce((sum, key) => sum + attributes[key] * SCOUTING_RULES.weights[key], 0));
}

/** One honest sentence: the two strongest attributes and the weakest. */
export function summarise(attributes: Attributes, labels: Record<AttributeKey, string>): string {
  const ranked = [...ATTRIBUTE_ORDER].sort((a, b) => attributes[b] - attributes[a]);
  const [first, second] = ranked;
  const weakest = ranked[ranked.length - 1];
  return `Strongest on ${labels[first].toLowerCase()} (${attributes[first]}) and ${labels[second].toLowerCase()} (${attributes[second]}). Weakest on ${labels[weakest].toLowerCase()} (${attributes[weakest]}).`;
}

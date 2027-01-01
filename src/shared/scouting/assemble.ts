import type { GitHubRepo } from '../../types';
import { ATTRIBUTE_INFO } from './rules';
import { computeAttributes, overallRating, summarise, type Attributes, type RepoScore, type RepoMeta } from './score';

/** What one rated repo brought back from GitHub. */
export interface RatedRepo {
  repo: GitHubRepo;
  score: RepoScore;
  languages: Record<string, number>;
  /** The owner's commits per week, oldest first, or null if GitHub was still counting. */
  weeks: number[] | null;
}

export interface ScoutingResult {
  login: string;
  repos: RepoScore[];
  attributes: Attributes;
  overall: number;
  summary: string;
  /** Commits per week for the last 52 weeks, oldest first, across rated repos. Null if GitHub was still counting. */
  weeklyCommits: number[] | null;
  /** The owner's commits per week for each rated repo, oldest first. Missing if GitHub was still counting. */
  weeksByRepo: Record<string, number[]>;
  /** Bytes per language for each rated repo. */
  languagesByRepo: Record<string, Record<string, number>>;
  languageBytes: Record<string, number>;
  rated: number;
  eligible: number;
  /** Repos whose tree GitHub cut short. */
  partlyChecked: string[];
  /** Why fewer repos were rated than were eligible, if they were. */
  limitedBy: 'no-token' | 'low-quota' | null;
  ratedAt: string;
  stars: number;
  forks: number;
}

/** Repos worth rating: not the profile README repo, forks and archived only when asked for, newest push first. */
export function eligibleRepos(
  login: string,
  repos: GitHubRepo[],
  options: { includeForks: boolean; includeArchived: boolean },
): GitHubRepo[] {
  return repos
    .filter((repo) => repo.name.toLowerCase() !== login.toLowerCase())
    .filter((repo) => (options.includeForks || !repo.fork) && (options.includeArchived || !repo.archived))
    .sort((a, b) => new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime());
}

/** The repo facts scoreRepo needs, from GitHub's repo object. */
export function repoMeta(repo: GitHubRepo): RepoMeta {
  return {
    name: repo.name,
    description: repo.description,
    topics: repo.topics,
    pushedAt: repo.pushed_at,
    homepage: repo.homepage,
    hasPages: repo.has_pages,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    archived: repo.archived,
  };
}

/** Turns the per-repo results into a profile rating. Pure: the app and the embed server both call it. */
export function assembleScouting(input: {
  login: string;
  eligible: GitHubRepo[];
  rated: RatedRepo[];
  limitedBy: ScoutingResult['limitedBy'];
  now: Date;
}): ScoutingResult {
  const { login, eligible, rated, now } = input;
  const languageBytes: Record<string, number> = {};
  for (const { languages } of rated) {
    for (const [language, bytes] of Object.entries(languages))
      languageBytes[language] = (languageBytes[language] ?? 0) + bytes;
  }
  const activeRepos = rated.filter(({ repo }) => !repo.archived);
  const missingWeeks = activeRepos.some(({ weeks }) => weeks === null);
  const weeklyCommits = missingWeeks
    ? null
    : Array.from({ length: 52 }, (_, week) => activeRepos.reduce((sum, { weeks }) => sum + (weeks?.[week] ?? 0), 0));
  const scores = rated.map(({ score }) => score);
  const weeksByRepo: Record<string, number[]> = {};
  const languagesByRepo: Record<string, Record<string, number>> = {};
  for (const { repo, weeks, languages } of rated) {
    if (weeks) weeksByRepo[repo.name] = weeks;
    languagesByRepo[repo.name] = languages;
  }
  const stars = eligible.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  const forks = eligible.reduce((sum, repo) => sum + repo.forks_count, 0);
  const attributes = computeAttributes({ repos: scores, weeklyCommits, languageBytes, stars, forks });
  const labels = Object.fromEntries(Object.entries(ATTRIBUTE_INFO).map(([key, info]) => [key, info.label])) as Record<
    keyof Attributes,
    string
  >;

  return {
    login,
    repos: scores,
    attributes,
    overall: overallRating(attributes),
    summary: summarise(attributes, labels),
    weeklyCommits,
    weeksByRepo,
    languagesByRepo,
    languageBytes,
    rated: rated.length,
    eligible: eligible.length,
    partlyChecked: scores.filter((score) => score.signals.partlyChecked).map((score) => score.name),
    limitedBy: rated.length < eligible.length ? input.limitedBy : null,
    ratedAt: now.toISOString(),
    stars,
    forks,
  };
}

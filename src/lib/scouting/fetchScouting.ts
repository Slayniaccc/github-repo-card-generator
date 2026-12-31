import {
  ATTRIBUTE_INFO,
  computeAttributes,
  detectSignals,
  overallRating,
  SCOUTING_RULES,
  scoreRepo,
  summarise,
  type Attributes,
  type RepoScore,
  type TreeEntry,
} from '../../shared/scouting';
import type { GitHubRepo } from '../../types';
import { githubFetch, githubRequest, mapWithConcurrency } from '../api/client';
import { GitHubError } from '../api/errors';
import { apiStatus } from '../api/rateLimit';
import { tokenStore } from '../api/token';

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

export interface ScoutingOptions {
  includeForks: boolean;
  includeArchived: boolean;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
  now?: Date;
  /** Wait before retrying a 202 from the statistics endpoint. */
  retryDelayMs?: number;
}

interface TreeResponse {
  truncated: boolean;
  tree: TreeEntry[];
}
interface Participation {
  owner: number[];
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

/** Repos worth rating: not the profile README repo, forks and archived only when asked for, newest push first. */
export function eligibleRepos(
  login: string,
  repos: GitHubRepo[],
  options: Pick<ScoutingOptions, 'includeForks' | 'includeArchived'>,
) {
  return repos
    .filter((repo) => repo.name.toLowerCase() !== login.toLowerCase())
    .filter((repo) => (options.includeForks || !repo.fork) && (options.includeArchived || !repo.archived))
    .sort((a, b) => new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime());
}

export function ratingLimit(): { limit: number; limitedBy: ScoutingResult['limitedBy'] } {
  if (tokenStore.get()) return { limit: SCOUTING_RULES.ratedWithToken, limitedBy: null };
  const remaining = apiStatus.get().quotas.core?.remaining;
  if (remaining !== undefined && remaining < SCOUTING_RULES.lowQuota) {
    return { limit: SCOUTING_RULES.ratedOnLowQuota, limitedBy: 'low-quota' };
  }
  return { limit: SCOUTING_RULES.ratedWithoutToken, limitedBy: 'no-token' };
}

async function fetchParticipation(fullName: string, options: ScoutingOptions): Promise<number[] | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await githubRequest<Participation | Record<string, never>>(
      `/repos/${fullName}/stats/participation`,
      {
        signal: options.signal,
        noCache: attempt > 0,
      },
    );
    if (response.status !== 202 && Array.isArray((response.data as Participation).owner)) {
      return (response.data as Participation).owner;
    }
    if (attempt === 0) await wait(options.retryDelayMs ?? 2000, options.signal);
  }
  return null;
}

export async function scoutProfile(
  login: string,
  repos: GitHubRepo[],
  options: ScoutingOptions,
): Promise<ScoutingResult> {
  const now = options.now ?? new Date();
  const eligible = eligibleRepos(login, repos, options);
  const { limit, limitedBy } = ratingLimit();
  const chosen = eligible.slice(0, limit);
  let done = 0;
  options.onProgress?.(0, chosen.length);

  const perRepo = await mapWithConcurrency(chosen, 4, async (repo) => {
    const branch = encodeURIComponent(repo.default_branch ?? 'HEAD');
    const [tree, languages, weeks] = await Promise.all([
      githubFetch<TreeResponse>(`/repos/${repo.full_name}/git/trees/${branch}?recursive=1`, {
        signal: options.signal,
      }).catch((reason: unknown) => {
        // An empty repo has no tree: score it as having nothing, not as an error.
        if (reason instanceof GitHubError && (reason.kind === 'not-found' || reason.status === 409)) {
          return { truncated: false, tree: [] };
        }
        throw reason;
      }),
      githubFetch<Record<string, number>>(`/repos/${repo.full_name}/languages`, { signal: options.signal }),
      fetchParticipation(repo.full_name, options),
    ]);
    done += 1;
    options.onProgress?.(done, chosen.length);
    const signals = detectSignals(tree.tree, { hasLicence: Boolean(repo.license), truncated: tree.truncated });
    const score = scoreRepo(
      {
        name: repo.name,
        description: repo.description,
        topics: repo.topics,
        pushedAt: repo.pushed_at,
        homepage: repo.homepage,
        hasPages: repo.has_pages,
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        archived: repo.archived,
      },
      signals,
      now,
    );
    return { repo, score, languages, weeks };
  });

  const languageBytes: Record<string, number> = {};
  for (const { languages } of perRepo) {
    for (const [language, bytes] of Object.entries(languages))
      languageBytes[language] = (languageBytes[language] ?? 0) + bytes;
  }
  const activeRepos = perRepo.filter(({ repo }) => !repo.archived);
  const missingWeeks = activeRepos.some(({ weeks }) => weeks === null);
  const weeklyCommits = missingWeeks
    ? null
    : Array.from({ length: 52 }, (_, week) => activeRepos.reduce((sum, { weeks }) => sum + (weeks?.[week] ?? 0), 0));
  const scores = perRepo.map(({ score }) => score);
  const weeksByRepo: Record<string, number[]> = {};
  const languagesByRepo: Record<string, Record<string, number>> = {};
  for (const { repo, weeks, languages } of perRepo) {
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
    rated: chosen.length,
    eligible: eligible.length,
    partlyChecked: scores.filter((score) => score.signals.partlyChecked).map((score) => score.name),
    limitedBy: chosen.length < eligible.length ? limitedBy : null,
    ratedAt: now.toISOString(),
    stars,
    forks,
  };
}

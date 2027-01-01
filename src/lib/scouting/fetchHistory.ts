import { monthlyPoints, ratingAt, type RatingPoint, type RepoSnapshot, type TreeEntry } from '../../shared/scouting';
import type { GitHubRepo } from '../../types';
import { githubFetch, mapWithConcurrency } from '../api/client';
import { GitHubError } from '../api/errors';
import type { ScoutingResult } from './fetchScouting';

interface Commit {
  sha: string;
  commit: { author: { date: string } };
}
interface Tree {
  truncated: boolean;
  tree: TreeEntry[];
}

export const HISTORY_POINTS = 7;

/** Two requests per repo per point: the last commit before it, then that commit's tree. */
export function historyCost(repos: number, points = HISTORY_POINTS): number {
  return repos * (points - 1) * 2;
}

async function snapshotAt(login: string, repo: GitHubRepo, at: Date, signal?: AbortSignal): Promise<RepoSnapshot> {
  const base = `/repos/${encodeURIComponent(login)}/${encodeURIComponent(repo.name)}`;
  const empty: RepoSnapshot = {
    name: repo.name,
    commitDate: null,
    tree: [],
    truncated: false,
    hasLicence: false,
    description: repo.description,
    topics: repo.topics,
    homepage: repo.homepage,
    hasPages: repo.has_pages,
  };
  if (repo.created_at && new Date(repo.created_at) > at) return empty;
  let commits: Commit[];
  try {
    commits = await githubFetch<Commit[]>(`${base}/commits?until=${encodeURIComponent(at.toISOString())}&per_page=1`, {
      signal,
    });
  } catch (reason) {
    // 409: the repo was empty then.
    if (reason instanceof GitHubError && reason.status === 409) return empty;
    throw reason;
  }
  const commit = commits[0];
  if (!commit) return empty;
  // A commit's tree never changes, so this is cached for good after the first look.
  const tree = await githubFetch<Tree>(`${base}/git/trees/${commit.sha}?recursive=1`, { signal });
  return {
    ...empty,
    commitDate: commit.commit.author.date,
    tree: tree.tree,
    truncated: tree.truncated,
    hasLicence: tree.tree.some((entry) => /^(LICEN[CS]E|COPYING)(\.[a-z]+)?$/i.test(entry.path)),
  };
}

/** The rating at monthly points over the last six months, oldest first. The last point is today's real rating. */
export async function fetchHistory(
  login: string,
  repos: GitHubRepo[],
  result: ScoutingResult,
  options: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void; now?: Date } = {},
): Promise<RatingPoint[]> {
  const now = options.now ?? new Date(result.ratedAt);
  const byName = new Map(repos.map((repo) => [repo.name, repo]));
  const rated = result.repos.map((score) => byName.get(score.name)).filter((repo): repo is GitHubRepo => Boolean(repo));
  const points = monthlyPoints(now, HISTORY_POINTS).slice(0, -1);
  const total = points.length * rated.length;
  let done = 0;

  const past = [];
  for (const at of points) {
    const snapshots = await mapWithConcurrency(rated, 4, async (repo) => {
      const snapshot = await snapshotAt(login, repo, at, options.signal);
      done += 1;
      options.onProgress?.(done, total);
      return snapshot;
    });
    past.push(
      ratingAt({
        at,
        now,
        snapshots,
        weeksByRepo: result.weeksByRepo,
        languageBytes: result.languageBytes,
        stars: result.stars,
        forks: result.forks,
      }),
    );
  }
  return [
    ...past,
    { date: result.ratedAt, overall: result.overall, attributes: result.attributes, repos: result.repos },
  ];
}

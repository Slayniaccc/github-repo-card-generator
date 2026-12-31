import {
  assembleScouting,
  detectSignals,
  eligibleRepos,
  repoMeta,
  SCOUTING_RULES,
  scoreRepo,
  type ScoutingResult,
  type TreeEntry,
} from '../../shared/scouting';
import type { GitHubRepo } from '../../types';
import { githubFetch, githubRequest, mapWithConcurrency } from '../api/client';
import { GitHubError } from '../api/errors';
import { apiStatus } from '../api/rateLimit';
import { tokenStore } from '../api/token';

export { eligibleRepos, type ScoutingResult };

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
    const score = scoreRepo(repoMeta(repo), signals, now);
    return { repo, score, languages, weeks };
  });

  return assembleScouting({ login, eligible, rated: perRepo, limitedBy, now });
}

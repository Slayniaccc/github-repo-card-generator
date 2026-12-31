import {
  assembleScouting,
  detectSignals,
  eligibleRepos,
  repoMeta,
  SCOUTING_RULES,
  scoreRepo,
  type RatedRepo,
  type ScoutingResult,
  type TreeEntry,
} from '../src/shared/scouting';
import type { GitHubRepo, GitHubUser } from '../src/types';
import { UpstreamError, type GitHub } from './github';

const MAX_PAGES = 3;

export interface Profile {
  user: GitHubUser;
  repos: GitHubRepo[];
}

export async function fetchProfile(github: GitHub, login: string): Promise<Profile> {
  const { data: user } = await github.get<GitHubUser>(`/users/${encodeURIComponent(login)}`);
  const repos: GitHubRepo[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data } = await github.get<GitHubRepo[]>(
      `/users/${encodeURIComponent(login)}/repos?per_page=100&sort=pushed&type=owner&page=${page}`,
    );
    repos.push(...data);
    if (data.length < 100) break;
  }
  return { user, repos };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Rates a profile the way the app does without a token: the ten most recently pushed repos,
 * forks left out, archived kept. Same rules, so the embed matches what people see in the app.
 */
export async function scoutForEmbed(
  github: GitHub,
  profile: Profile,
  now: Date,
  retryDelayMs = 1500,
): Promise<ScoutingResult> {
  const login = profile.user.login;
  const eligible = eligibleRepos(login, profile.repos, { includeForks: false, includeArchived: true });
  const chosen = eligible.slice(0, SCOUTING_RULES.ratedWithoutToken);

  const rated = await Promise.all(
    chosen.map(async (repo): Promise<RatedRepo> => {
      const base = `/repos/${encodeURIComponent(login)}/${encodeURIComponent(repo.name)}`;
      const branch = encodeURIComponent(repo.default_branch ?? 'HEAD');
      const tree = github
        .get<{ truncated: boolean; tree: TreeEntry[] }>(`${base}/git/trees/${branch}?recursive=1`)
        .then(({ data }) => data)
        .catch((reason: unknown) => {
          if (reason instanceof UpstreamError && (reason.status === 404 || reason.status === 409)) {
            return { truncated: false, tree: [] };
          }
          throw reason;
        });
      const languages = github.get<Record<string, number>>(`${base}/languages`).then(({ data }) => data);
      const weeks = (async () => {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const { status, data } = await github.get<{ owner?: number[] }>(`${base}/stats/participation`);
          if (status !== 202 && Array.isArray(data.owner)) return data.owner;
          if (attempt === 0) await wait(retryDelayMs);
        }
        return null;
      })();
      const [treeData, languageData, weekData] = await Promise.all([tree, languages, weeks]);
      const signals = detectSignals(treeData.tree, {
        hasLicence: Boolean(repo.license),
        truncated: treeData.truncated,
      });
      return { repo, score: scoreRepo(repoMeta(repo), signals, now), languages: languageData, weeks: weekData };
    }),
  );

  return assembleScouting({
    login,
    eligible,
    rated,
    limitedBy: chosen.length < eligible.length ? 'no-token' : null,
    now,
  });
}

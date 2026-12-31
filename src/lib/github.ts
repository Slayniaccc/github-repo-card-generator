import type { GitHubEvent, GitHubRepo, GitHubUser, ProfileBundle } from '../types';
import { githubFetch } from './api/client';
import { GitHubError } from './api/errors';

export const CONFIG = {
  maxRepos: 5,
  reposPerPage: 100,
  suggestionLimit: 5,
  errorDisplayMs: 5000,
  maxRepoPages: 3,
  activityLimit: 10,
} as const;

export const GITHUB_USERNAME_PATTERN = /^[a-zA-Z\d](?:[a-zA-Z\d]|-(?=[a-zA-Z\d])){0,38}$/;

export { LANGUAGE_COLORS } from '../shared/languages';

function userPath(username: string): string {
  return `/users/${encodeURIComponent(username)}`;
}

async function fetchRepos(username: string, signal?: AbortSignal): Promise<GitHubRepo[]> {
  const repos: GitHubRepo[] = [];
  for (let page = 1; page <= CONFIG.maxRepoPages; page += 1) {
    const pageRepos = await githubFetch<GitHubRepo[]>(
      `${userPath(username)}/repos?sort=pushed&per_page=${CONFIG.reposPerPage}&page=${page}`,
      { signal, notFound: `User "${username}" not found.` },
    );
    repos.push(...pageRepos);
    if (pageRepos.length < CONFIG.reposPerPage) break;
  }
  return repos;
}

export async function fetchProfileBundle(username: string, signal?: AbortSignal): Promise<ProfileBundle> {
  const [user, repos] = await Promise.all([
    githubFetch<GitHubUser>(userPath(username), { signal, notFound: `User "${username}" not found.` }),
    fetchRepos(username, signal),
  ]);
  return { user, repos };
}

export const SUGGESTION_MIN_LENGTH = 3;
const suggestionCache = new Map<string, string[]>();
let suggestionsPausedUntil = 0;

/** Search has its own, smaller limit, so this asks as rarely as it can. */
export async function fetchSuggestions(username: string, signal?: AbortSignal): Promise<string[]> {
  const query = username.trim().toLowerCase();
  if (query.length < SUGGESTION_MIN_LENGTH || !GITHUB_USERNAME_PATTERN.test(query)) return [];
  if (Date.now() < suggestionsPausedUntil) return [];

  const cached = suggestionCache.get(query);
  if (cached) return cached;
  for (const [prefix, logins] of suggestionCache) {
    if (query.startsWith(prefix) && logins.length < CONFIG.suggestionLimit) {
      return logins.filter((login) => login.toLowerCase().startsWith(query));
    }
  }

  try {
    const data = await githubFetch<{ items: Array<{ login: string }> }>(
      `/search/users?q=${encodeURIComponent(query)}&per_page=${CONFIG.suggestionLimit}`,
      { signal },
    );
    const logins = data.items.map((user) => user.login);
    suggestionCache.set(query, logins);
    return logins;
  } catch (reason) {
    if (reason instanceof GitHubError && reason.kind === 'rate-limited') {
      suggestionsPausedUntil = Date.now() + 60_000;
      return [];
    }
    throw reason;
  }
}

export async function fetchRecentActivity(username: string, signal?: AbortSignal): Promise<GitHubEvent[]> {
  return githubFetch<GitHubEvent[]>(`${userPath(username)}/events/public?per_page=${CONFIG.activityLimit}`, {
    signal,
    notFound: `User "${username}" not found.`,
  });
}

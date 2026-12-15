import type { GitHubEvent, GitHubRepo, GitHubUser, ProfileBundle } from '../types';

export const CONFIG = {
  api: 'https://api.github.com',
  maxRepos: 5,
  cacheDuration: 5 * 60 * 1000,
  reposPerPage: 100,
  suggestionLimit: 5,
  errorDisplayMs: 5000,
  cacheMaxEntries: 20,
  maxRepoPages: 3,
  activityLimit: 10,
} as const;

export const GITHUB_USERNAME_PATTERN = /^[a-zA-Z\d](?:[a-zA-Z\d]|-(?=[a-zA-Z\d])){0,38}$/;

export const LANGUAGE_COLORS: Record<string, string> = {
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  Java: '#b07219',
  TypeScript: '#3178c6',
  HTML: '#e34c26',
  CSS: '#563d7c',
  C: '#555555',
  'C++': '#f34b7d',
  'C#': '#178600',
  Go: '#00ADD8',
  Rust: '#dea584',
  PHP: '#4F5D95',
  Ruby: '#701516',
  Swift: '#ffac45',
  Kotlin: '#A97BFF',
  Dart: '#00B4AB',
  Vue: '#41b883',
  React: '#61dafb',
  Angular: '#dd0031',
  default: '#8b949e',
};

interface CacheEntry {
  value: unknown;
  timestamp: number;
}

const cache = new Map<string, CacheEntry>();

function cacheGet<T>(key: string, isExpected: (value: unknown) => value is T): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.timestamp >= CONFIG.cacheDuration) {
    cache.delete(key);
    return undefined;
  }
  return isExpected(entry.value) ? entry.value : undefined;
}

function cacheSet(key: string, value: unknown): void {
  if (cache.size >= CONFIG.cacheMaxEntries && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { value, timestamp: Date.now() });
}

function isProfileBundle(value: unknown): value is ProfileBundle {
  return typeof value === 'object' && value !== null && 'user' in value && 'repos' in value;
}

function isEventList(value: unknown): value is GitHubEvent[] {
  return Array.isArray(value);
}

function checkRateLimit(response: Response): void {
  if (response.status === 403 && response.headers.get('X-RateLimit-Remaining') === '0') {
    const resetSeconds = Number(response.headers.get('X-RateLimit-Reset'));
    const minutes = Math.max(1, Math.ceil((resetSeconds * 1000 - Date.now()) / 60_000));
    throw new Error(`GitHub API rate limit exceeded. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`);
  }
}

async function requestJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  checkRateLimit(response);
  if (!response.ok) {
    if (response.status === 404) throw new Error('GitHub user not found.');
    throw new Error(`GitHub request failed with status ${response.status}.`);
  }
  return response.json() as Promise<T>;
}

async function fetchUser(username: string, signal?: AbortSignal): Promise<GitHubUser> {
  const url = `${CONFIG.api}/users/${encodeURIComponent(username)}`;
  const response = await fetch(url, { signal });
  checkRateLimit(response);
  if (!response.ok) {
    if (response.status === 404) throw new Error(`User "${username}" not found.`);
    throw new Error(`Failed to load GitHub profile (HTTP ${response.status}).`);
  }
  return response.json() as Promise<GitHubUser>;
}

async function fetchRepos(username: string, signal?: AbortSignal): Promise<GitHubRepo[]> {
  const repos: GitHubRepo[] = [];
  for (let page = 1; page <= CONFIG.maxRepoPages; page += 1) {
    const url = `${CONFIG.api}/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=${CONFIG.reposPerPage}&page=${page}`;
    const pageRepos = await requestJson<GitHubRepo[]>(url, signal);
    repos.push(...pageRepos);
    if (pageRepos.length < CONFIG.reposPerPage) break;
  }
  return repos;
}

export async function fetchProfileBundle(username: string, signal?: AbortSignal): Promise<ProfileBundle> {
  const cacheKey = `profile:${username.toLowerCase()}`;
  const cached = cacheGet(cacheKey, isProfileBundle);
  if (cached) return cached;

  const [user, repos] = await Promise.all([fetchUser(username, signal), fetchRepos(username, signal)]);
  const result = { user, repos };
  cacheSet(cacheKey, result);
  return result;
}

export async function fetchSuggestions(username: string, signal?: AbortSignal): Promise<string[]> {
  if (username.length < 2) return [];
  const url = `${CONFIG.api}/search/users?q=${encodeURIComponent(username)}&per_page=${CONFIG.suggestionLimit}`;
  const response = await fetch(url, { signal });
  if (!response.ok) return [];
  const data = (await response.json()) as { items: Array<{ login: string }> };
  return data.items.map((user) => user.login);
}

export async function fetchRecentActivity(username: string, signal?: AbortSignal): Promise<GitHubEvent[]> {
  const cacheKey = `activity:${username.toLowerCase()}`;
  const cached = cacheGet(cacheKey, isEventList);
  if (cached) return cached;
  const url = `${CONFIG.api}/users/${encodeURIComponent(username)}/events/public?per_page=${CONFIG.activityLimit}`;
  const events = await requestJson<GitHubEvent[]>(url, signal);
  cacheSet(cacheKey, events);
  return events;
}

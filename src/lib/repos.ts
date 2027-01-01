import type { GitHubRepo } from '../types';

export interface RepoFilter {
  includeForks: boolean;
  includeArchived: boolean;
}

export const DEFAULT_REPO_FILTER: RepoFilter = { includeForks: false, includeArchived: true };

export function filterRepos(repos: GitHubRepo[], filter: RepoFilter): GitHubRepo[] {
  return repos.filter((repo) => (filter.includeForks || !repo.fork) && (filter.includeArchived || !repo.archived));
}

export interface HiddenCounts {
  forks: number;
  archived: number;
}

/** How many repos each switched-off filter hides. A repo that is both a fork and archived counts as a fork. */
export function countHidden(repos: GitHubRepo[], filter: RepoFilter): HiddenCounts {
  let forks = 0;
  let archived = 0;
  for (const repo of repos) {
    if (!filter.includeForks && repo.fork) forks += 1;
    else if (!filter.includeArchived && repo.archived) archived += 1;
  }
  return { forks, archived };
}

export function parseStoredRepoFilter(value: unknown): RepoFilter {
  if (typeof value !== 'object' || value === null) return DEFAULT_REPO_FILTER;
  const record = value as Record<string, unknown>;
  return {
    includeForks: typeof record.includeForks === 'boolean' ? record.includeForks : DEFAULT_REPO_FILTER.includeForks,
    includeArchived:
      typeof record.includeArchived === 'boolean' ? record.includeArchived : DEFAULT_REPO_FILTER.includeArchived,
  };
}

/** Case-insensitive match on name, description and topics. Every word has to appear somewhere. */
export function matchesQuery(repo: GitHubRepo, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [repo.name, repo.description ?? '', ...(repo.topics ?? []), repo.language ?? '']
    .join(' ')
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

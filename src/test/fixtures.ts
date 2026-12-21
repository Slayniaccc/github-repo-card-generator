import type { GitHubRepo } from '../types';

export function makeRepo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    id: 1,
    name: 'demo',
    full_name: 'octocat/demo',
    description: null,
    html_url: 'https://github.com/octocat/demo',
    language: 'TypeScript',
    stargazers_count: 0,
    forks_count: 0,
    updated_at: '2026-01-01T00:00:00Z',
    pushed_at: '2026-01-01T00:00:00Z',
    fork: false,
    archived: false,
    ...overrides,
  };
}

import type { GitHubRepo, RepoAnalysis } from '../types';

const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

export function formatNumber(value: number): string {
  return compactNumber.format(value);
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const diffDays = Math.floor(Math.abs(Date.now() - date.getTime()) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
  }
  if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    return `${months} ${months === 1 ? 'month' : 'months'} ago`;
  }
  const years = Math.floor(diffDays / 365);
  return `${years} ${years === 1 ? 'year' : 'years'} ago`;
}

export function analyzeRepos(repos: GitHubRepo[]): RepoAnalysis {
  const languages: Record<string, number> = {};
  for (const repo of repos) {
    if (repo.language) languages[repo.language] = (languages[repo.language] ?? 0) + 1;
  }
  return {
    totalStars: repos.reduce((sum, repo) => sum + repo.stargazers_count, 0),
    totalForks: repos.reduce((sum, repo) => sum + repo.forks_count, 0),
    languages,
    mostPopular: [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count)[0],
    repoCount: repos.length,
  };
}

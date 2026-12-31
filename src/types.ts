export interface GitHubUser {
  login: string;
  name: string | null;
  bio: string | null;
  avatar_url: string;
  html_url: string;
  followers: number;
  following: number;
  public_repos: number;
  location: string | null;
  company: string | null;
  created_at: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  updated_at: string;
  pushed_at: string;
  created_at?: string;
  fork: boolean;
  archived: boolean;
  topics?: string[];
  default_branch?: string;
  homepage?: string | null;
  has_pages?: boolean;
  license?: { spdx_id: string | null; name: string } | null;
}

export interface GitHubEvent {
  id: string;
  type: string;
  created_at: string;
  repo?: { name: string };
  payload: {
    action?: string;
    ref?: string;
    ref_type?: string;
    commits?: Array<{ sha: string }>;
    size?: number;
    distinct_size?: number;
  };
}

export interface RepoAnalysis {
  totalStars: number;
  totalForks: number;
  languages: Record<string, number>;
  mostPopular?: GitHubRepo;
  repoCount: number;
}

export interface ProfileBundle {
  user: GitHubUser;
  repos: GitHubRepo[];
}

export interface ComparisonBundle {
  user: GitHubUser;
  analysis: RepoAnalysis;
}

export type RepoSort = 'stars' | 'forks' | 'updated' | 'score';
export type Theme = 'light' | 'dark';

import { ArrowSquareOut, Book, CaretDown, Clock, GitBranch, Star } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { CONFIG, LANGUAGE_COLORS } from '../../lib/github';
import { formatDate, formatNumber } from '../../lib/format';
import type { HiddenCounts, RepoFilter } from '../../lib/repos';
import type { GitHubRepo, RepoSort } from '../../types';

interface RepositoryListProps {
  /** Repos left after the fork and archived filter. */
  repos: GitHubRepo[];
  hidden: HiddenCounts;
  filter: RepoFilter;
  onFilterChange: (changes: Partial<RepoFilter>) => void;
  /** Changes when a different profile loads, which resets the language filter and paging. */
  resetKey: string;
}

function hiddenSummary({ forks, archived }: HiddenCounts): string {
  const parts = [];
  if (forks > 0) parts.push(`${forks} ${forks === 1 ? 'fork' : 'forks'} hidden`);
  if (archived > 0) parts.push(`${archived} archived hidden`);
  return parts.join(' · ');
}

export function RepositoryList({ repos, hidden, filter, onFilterChange, resetKey }: RepositoryListProps) {
  const [language, setLanguage] = useState('all');
  const [sort, setSort] = useState<RepoSort>('stars');
  const [displayCount, setDisplayCount] = useState<number>(CONFIG.maxRepos);
  const [previousKey, setPreviousKey] = useState(resetKey);

  if (resetKey !== previousKey) {
    setPreviousKey(resetKey);
    setLanguage('all');
    setDisplayCount(CONFIG.maxRepos);
  }

  const languages = useMemo(
    () => [...new Set(repos.map((repo) => repo.language).filter((value): value is string => Boolean(value)))].sort(),
    [repos],
  );
  const filteredRepos = useMemo(() => {
    const filtered = language === 'all' ? repos : repos.filter((repo) => repo.language === language);
    return [...filtered].sort((a, b) => {
      if (sort === 'forks') return b.forks_count - a.forks_count;
      if (sort === 'updated') return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      return b.stargazers_count - a.stargazers_count;
    });
  }, [language, repos, sort]);
  const visibleRepos = filteredRepos.slice(0, displayCount);

  function resetDisplayCount(): void {
    setDisplayCount(CONFIG.maxRepos);
  }

  function changeFilter(changes: Partial<RepoFilter>): void {
    onFilterChange(changes);
    resetDisplayCount();
  }

  const summary = hiddenSummary(hidden);
  const onlyForks = repos.length === 0 && hidden.forks > 0 && hidden.archived === 0;

  return (
    <section aria-label="Repositories">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-heading">
          Repositories <span className="text-base font-normal text-muted">({repos.length})</span>
          {summary && <span className="ml-2 text-sm font-normal text-muted">· {summary}</span>}
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-app">
            <legend className="sr-only">Repositories to include</legend>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                checked={filter.includeForks}
                className="size-4 accent-accent"
                onChange={(event) => changeFilter({ includeForks: event.target.checked })}
                type="checkbox"
              />
              Include forks
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                checked={filter.includeArchived}
                className="size-4 accent-accent"
                onChange={(event) => changeFilter({ includeArchived: event.target.checked })}
                type="checkbox"
              />
              Include archived
            </label>
          </fieldset>
          {languages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="languageFilter">
                Filter by language
              </label>
              <div className="relative">
                <select
                  className="select-control appearance-none pr-9"
                  id="languageFilter"
                  onChange={(event) => {
                    setLanguage(event.target.value);
                    resetDisplayCount();
                  }}
                  value={language}
                >
                  <option value="all">All languages</option>
                  {languages.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <CaretDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                  size={14}
                />
              </div>

              <label className="sr-only" htmlFor="repoSort">
                Sort repositories
              </label>
              <div className="relative">
                <select
                  className="select-control appearance-none pr-9"
                  id="repoSort"
                  onChange={(event) => {
                    setSort(event.target.value as RepoSort);
                    resetDisplayCount();
                  }}
                  value={sort}
                >
                  <option value="stars">Most stars</option>
                  <option value="forks">Most forks</option>
                  <option value="updated">Recently updated</option>
                </select>
                <CaretDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                  size={14}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {filteredRepos.length === 0 ? (
        onlyForks ? (
          <div className="card p-6 text-center text-muted">
            <p>All of this user's repositories are forks.</p>
            <button
              className="button button-secondary mt-4"
              onClick={() => changeFilter({ includeForks: true })}
              type="button"
            >
              Include forks
            </button>
          </div>
        ) : (
          <p className="card p-6 text-center text-muted">
            {language === 'all' ? 'No repositories found.' : `No ${language} repositories found.`}
          </p>
        )
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visibleRepos.map((repo) => {
            const color = repo.language
              ? (LANGUAGE_COLORS[repo.language] ?? LANGUAGE_COLORS.default)
              : LANGUAGE_COLORS.default;
            return (
              <article
                className="card flex min-h-52 flex-col p-5 transition hover:-translate-y-1 hover:border-accent hover:shadow-xl"
                key={repo.id}
              >
                <h3 className="flex items-center gap-2 break-all text-lg font-semibold text-link">
                  <Book className="shrink-0" size={18} />
                  {repo.name}
                  {repo.fork && <span className="repo-badge">Fork</span>}
                  {repo.archived && <span className="repo-badge">Archived</span>}
                </h3>
                <p className="mt-2 line-clamp-2 min-h-10 text-sm text-muted">
                  {repo.description || 'No description available.'}
                </p>
                <div className="my-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
                  {repo.language && (
                    <span className="inline-flex items-center gap-1.5">
                      <i className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
                      {repo.language}
                    </span>
                  )}
                  {repo.stargazers_count > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Star size={14} weight="fill" className="text-yellow-400" />
                      {formatNumber(repo.stargazers_count)}
                    </span>
                  )}
                  {repo.forks_count > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <GitBranch size={14} />
                      {formatNumber(repo.forks_count)}
                    </span>
                  )}
                  {repo.updated_at && (
                    <span className="inline-flex items-center gap-1">
                      <Clock size={14} />
                      {formatDate(repo.updated_at)}
                    </span>
                  )}
                </div>
                <a
                  className="mt-auto inline-flex items-center gap-1 self-start text-sm font-medium text-link hover:underline"
                  href={repo.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Repository <ArrowSquareOut size={15} />
                </a>
              </article>
            );
          })}
        </div>
      )}

      {displayCount < filteredRepos.length && (
        <div className="mt-6 text-center">
          <button
            className="button button-secondary"
            onClick={() => setDisplayCount((count) => count + CONFIG.maxRepos)}
            type="button"
          >
            Show {Math.min(CONFIG.maxRepos, filteredRepos.length - displayCount)} more (
            {filteredRepos.length - displayCount} left)
          </button>
        </div>
      )}
    </section>
  );
}

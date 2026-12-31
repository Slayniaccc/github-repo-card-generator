import {
  ArrowSquareOut,
  Book,
  CaretDown,
  Check,
  Clock,
  GitBranch,
  IdentificationBadge,
  MagnifyingGlass,
  Minus,
  Star,
} from '@phosphor-icons/react';
import { useEffect, useMemo, useState } from 'react';
import { CONFIG, LANGUAGE_COLORS } from '../../lib/github';
import { formatDate, formatNumber } from '../../lib/format';
import { DEFAULT_LIST, readListState, writeListState } from '../../lib/listUrl';
import { matchesQuery, type HiddenCounts, type RepoFilter } from '../../lib/repos';
import { CHECK_INFO, CHECK_ORDER, type RepoScore } from '../../shared/scouting';
import type { GitHubRepo, RepoSort } from '../../types';

interface RepositoryListProps {
  /** Repos left after the fork and archived filter. */
  repos: GitHubRepo[];
  hidden: HiddenCounts;
  filter: RepoFilter;
  onFilterChange: (changes: Partial<RepoFilter>) => void;
  /** Changes when a different profile loads, which resets the language filter and paging. */
  resetKey: string;
  /** Scores by repo name, once the profile has been rated. */
  scores?: ReadonlyMap<string, RepoScore>;
  onMakeCard?: (repo: GitHubRepo) => void;
}

function hiddenSummary({ forks, archived }: HiddenCounts): string {
  const parts = [];
  if (forks > 0) parts.push(`${forks} ${forks === 1 ? 'fork' : 'forks'} hidden`);
  if (archived > 0) parts.push(`${archived} archived hidden`);
  return parts.join(' · ');
}

export function RepositoryList({
  repos,
  hidden,
  filter,
  onFilterChange,
  resetKey,
  scores,
  onMakeCard,
}: RepositoryListProps) {
  const [initial] = useState(readListState);
  const [query, setQuery] = useState(initial.query);
  const [language, setLanguage] = useState(initial.language);
  const [sort, setSort] = useState<RepoSort>(initial.sort);
  const [displayCount, setDisplayCount] = useState<number>(CONFIG.maxRepos);
  const [previousKey, setPreviousKey] = useState(resetKey);

  if (resetKey !== previousKey) {
    setPreviousKey(resetKey);
    setQuery(DEFAULT_LIST.query);
    setLanguage(DEFAULT_LIST.language);
    setSort(DEFAULT_LIST.sort);
    setDisplayCount(CONFIG.maxRepos);
  }

  useEffect(() => writeListState({ query, language, sort }), [query, language, sort]);

  const languages = useMemo(
    () => [...new Set(repos.map((repo) => repo.language).filter((value): value is string => Boolean(value)))].sort(),
    [repos],
  );
  const filteredRepos = useMemo(() => {
    const filtered = repos.filter(
      (repo) => (language === 'all' || repo.language === language) && matchesQuery(repo, query),
    );
    return [...filtered].sort((a, b) => {
      if (sort === 'forks') return b.forks_count - a.forks_count;
      if (sort === 'updated') return new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime();
      if (sort === 'score') return (scores?.get(b.name)?.score ?? -1) - (scores?.get(a.name)?.score ?? -1);
      return b.stargazers_count - a.stargazers_count;
    });
  }, [language, query, repos, sort, scores]);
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
          <div className="search-control">
            <MagnifyingGlass aria-hidden="true" className="text-muted" size={16} />
            <label className="sr-only" htmlFor="repoSearch">
              Search repositories
            </label>
            <input
              id="repoSearch"
              onChange={(event) => {
                setQuery(event.target.value);
                resetDisplayCount();
              }}
              placeholder="Search repos"
              type="search"
              value={query}
            />
          </div>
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
                  <option value="updated">Recently pushed</option>
                  {scores && <option value="score">Highest score</option>}
                  <option value="stars">Most stars</option>
                  <option value="forks">Most forks</option>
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
          <div className="card p-6 text-center text-muted">
            <p>
              {query.trim()
                ? `No ${language === 'all' ? '' : `${language} `}repositories match “${query.trim()}”.`
                : language === 'all'
                  ? 'No repositories found.'
                  : `No ${language} repositories found.`}
            </p>
            {(query.trim() || language !== 'all') && (
              <button
                className="button button-secondary mt-4"
                onClick={() => {
                  setQuery('');
                  setLanguage('all');
                }}
                type="button"
              >
                Clear search
              </button>
            )}
          </div>
        )
      ) : (
        <div className="card divide-y divide-line overflow-hidden">
          {visibleRepos.map((repo) => {
            const color = repo.language
              ? (LANGUAGE_COLORS[repo.language] ?? LANGUAGE_COLORS.default)
              : LANGUAGE_COLORS.default;
            const scored = scores?.get(repo.name);
            return (
              <article className="repo-row" key={repo.id}>
                <div className="repo-score">
                  {scored ? (
                    <span aria-label={`Score ${scored.score} out of 100`} className="num text-4xl text-heading">
                      {scored.score}
                    </span>
                  ) : (
                    <span className="text-xs text-muted">{scores ? 'Not rated' : ''}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-x-2 text-lg font-medium text-link [overflow-wrap:anywhere]">
                    <Book className="shrink-0" size={18} />
                    {repo.name}
                    {repo.fork && <span className="repo-badge">Fork</span>}
                    {repo.archived && <span className="repo-badge">Archived</span>}
                  </h3>
                  {repo.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{repo.description}</p>}
                  {scored && (
                    <ul aria-label="Checks" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      {CHECK_ORDER.filter((key) => key !== 'recent').map((key) => (
                        <li className={scored.checks[key] ? 'text-app' : 'text-muted'} key={key}>
                          {scored.checks[key] ? (
                            <Check aria-hidden="true" className="mr-1 inline" size={14} />
                          ) : (
                            <Minus aria-hidden="true" className="mr-1 inline" size={14} />
                          )}
                          {scored.checks[key] ? CHECK_INFO[key].label : CHECK_INFO[key].missing}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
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
                    <span className="inline-flex items-center gap-1">
                      <Clock size={14} />
                      Pushed {formatDate(repo.pushed_at).toLowerCase()}
                    </span>
                  </div>
                  {scored && <Evidence repo={repo} score={scored} />}
                </div>
                <div className="flex flex-col gap-2">
                  {scored && onMakeCard && (
                    <button
                      aria-label={`Make a card for ${repo.name}`}
                      className="icon-button"
                      onClick={() => onMakeCard(repo)}
                      type="button"
                    >
                      <IdentificationBadge size={18} />
                    </button>
                  )}
                  <a
                    aria-label={`View ${repo.name} on GitHub`}
                    className="icon-button"
                    href={repo.html_url}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <ArrowSquareOut size={18} />
                  </a>
                </div>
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

function Evidence({ repo, score }: { repo: GitHubRepo; score: RepoScore }) {
  const base = `${repo.html_url}/blob/${repo.default_branch ?? 'HEAD'}/`;
  const { signals } = score;
  const items: Array<[string, string[]]> = [
    ['Tests', signals.tests],
    ['CI', signals.ci],
    ['Deploys', signals.deploy],
    ['README', signals.readme ? [signals.readme.path] : []],
    ['Licence', signals.licence && !signals.licence.includes(' ') ? [signals.licence] : []],
  ];
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-link">What was found</summary>
      <dl className="mt-2 grid gap-1.5 text-muted">
        {items.map(([label, paths]) => (
          <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2" key={label}>
            <dt className="text-app">{label}</dt>
            <dd className="min-w-0">
              {paths.length === 0 ? (
                'Nothing found'
              ) : (
                <>
                  {paths.slice(0, 3).map((path) => (
                    <a
                      className="mr-3 break-all text-link hover:underline"
                      href={base + path}
                      key={path}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {path}
                    </a>
                  ))}
                  {paths.length > 3 && <span>and {paths.length - 3} more</span>}
                  {label === 'README' && signals.readme && <span> ({signals.readme.size.toLocaleString()} bytes)</span>}
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

import {
  ArrowRight,
  ArrowSquareOut,
  ArrowsLeftRight,
  Book,
  Buildings,
  CaretDown,
  Clock,
  ClockCounterClockwise,
  Code,
  DownloadSimple,
  GitBranch,
  GithubLogo,
  Image,
  MagnifyingGlass,
  MapPin,
  Moon,
  ShareNetwork,
  SpinnerGap,
  Star,
  Sun,
  Trophy,
  User,
  Users,
} from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { CONFIG, fetchProfileBundle, fetchRecentActivity, fetchSuggestions, GITHUB_USERNAME_PATTERN, LANGUAGE_COLORS } from './lib/github';
import { analyzeRepos, formatDate, formatNumber } from './lib/format';
import { compareBundles, downloadCard, exportData, shareProfile } from './lib/export';
import type { ComparisonBundle, GitHubEvent, ProfileBundle, RepoSort, Theme } from './types';

const RECENT_SEARCHES_KEY = 'github-card-recent-searches';
const THEME_STORAGE_KEY = 'github-card-theme';

function readRecentSearches(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) ?? '[]');
    return Array.isArray(stored) && stored.every((value) => typeof value === 'string') ? stored : [];
  } catch {
    return [];
  }
}

function preferredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Fall back to the operating system setting when storage is unavailable.
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function ErrorMessage({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200" role="alert">
      <span>{children}</span>
      {onRetry && (
        <button className="button button-secondary border-red-500/30" onClick={onRetry} type="button">
          Retry
        </button>
      )}
    </div>
  );
}

function Stat({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-full bg-soft px-4 py-2 text-sm text-app">
      <span className="text-accent">{icon}</span>
      <span className="font-semibold text-heading">{value}</span>
      <span className="text-muted">{label}</span>
    </div>
  );
}

function ActivityItem({ event }: { event: GitHubEvent }) {
  const action = describeEvent(event);
  return (
    <li className="flex items-start gap-3 border-t border-line py-3 first:border-t-0">
      <span className="mt-0.5 rounded-full bg-soft p-2 text-accent" aria-hidden="true">
        {action.icon}
      </span>
      <p className="min-w-0 flex-1 text-sm leading-6 text-app">
        {action.verb}
        {event.repo && (
          <>
            {' '}
            <a className="font-medium text-link hover:underline" href={`https://github.com/${event.repo.name}`} target="_blank" rel="noopener noreferrer">
              {event.repo.name}
            </a>
          </>
        )}
      </p>
      <time className="shrink-0 pt-1 text-xs text-muted">{formatDate(event.created_at)}</time>
    </li>
  );
}

function describeEvent(event: GitHubEvent): { icon: ReactNode; verb: string } {
  const payload = event.payload;
  const count = payload.commits?.length ?? payload.size ?? payload.distinct_size;
  const verbs: Record<string, string> = {
    PushEvent: count == null ? 'Pushed to' : `Pushed ${count} commit${count === 1 ? '' : 's'} to`,
    CreateEvent: `Created ${payload.ref_type ?? 'a reference'}${payload.ref ? ` "${payload.ref}"` : ''} in`,
    DeleteEvent: `Deleted ${payload.ref_type ?? 'a reference'} "${payload.ref ?? ''}" from`,
    WatchEvent: 'Starred',
    ForkEvent: 'Forked',
    IssuesEvent: `${payload.action ?? 'Updated'} an issue in`,
    IssueCommentEvent: 'Commented on an issue in',
    PullRequestEvent: `${payload.action ?? 'Updated'} a pull request in`,
    PullRequestReviewEvent: 'Reviewed a pull request in',
    PullRequestReviewCommentEvent: 'Commented on a pull request in',
    ReleaseEvent: 'Published a release in',
    PublicEvent: 'Made public',
    MemberEvent: 'Added a collaborator to',
    GollumEvent: 'Updated the wiki for',
  };
  const label = verbs[event.type] ?? event.type.replace(/Event$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  const icon = event.type === 'WatchEvent' ? <Star size={16} weight="fill" /> : <GitBranch size={16} />;
  return { icon, verb: label };
}

function ProfileComparison({ profiles }: { profiles: [ComparisonBundle, ComparisonBundle] }) {
  const [a, b] = profiles;
  const rows = compareBundles(a, b);
  const axes = [
    { label: 'Followers', value: (data: ComparisonBundle) => data.user.followers },
    { label: 'Repos', value: (data: ComparisonBundle) => data.user.public_repos },
    { label: 'Stars', value: (data: ComparisonBundle) => data.analysis.totalStars },
    { label: 'Forks', value: (data: ComparisonBundle) => data.analysis.totalForks },
  ];
  const center = 130;
  const radius = 84;
  const angleFor = (index: number) => (Math.PI * 2 * index) / axes.length - Math.PI / 2;
  const maxes = axes.map((axis) => Math.max(axis.value(a), axis.value(b), 1));
  const pointsFor = (profile: ComparisonBundle) =>
    axes.map((axis, index) => {
      const angle = angleFor(index);
      const value = (axis.value(profile) / maxes[index]) * radius;
      return `${center + value * Math.cos(angle)},${center + value * Math.sin(angle)}`;
    }).join(' ');

  const shared = Object.keys(a.analysis.languages).filter((language) => language in b.analysis.languages).sort();
  const onlyA = Object.keys(a.analysis.languages).filter((language) => !(language in b.analysis.languages)).sort();
  const onlyB = Object.keys(b.analysis.languages).filter((language) => !(language in a.analysis.languages)).sort();

  return (
    <section className="card mt-5 p-5 sm:p-7" aria-label="Profile comparison">
      <div className="mb-6 flex flex-wrap items-center justify-center gap-5">
        {[a, b].map((profile) => (
          <div className="min-w-28 flex-1 text-center" key={profile.user.login}>
            <img className="mx-auto mb-3 size-16 rounded-full border-2 border-accent" src={profile.user.avatar_url} alt={`${profile.user.login}'s avatar`} loading="lazy" />
            <h3 className="font-semibold text-heading">{profile.user.name || profile.user.login}</h3>
            <p className="text-sm text-muted">@{profile.user.login}</p>
          </div>
        ))}
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white">VS</span>
      </div>

      <div className="mx-auto max-w-xl">
        {rows.map(([label, valueA, valueB]) => (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-t border-line py-3 text-center first:border-t-0" key={label}>
            <span className={`font-semibold ${valueA > valueB ? 'text-accent' : 'text-muted'}`}>{formatNumber(valueA)}</span>
            <span className="text-xs uppercase tracking-wide text-muted">{label}</span>
            <span className={`font-semibold ${valueB > valueA ? 'text-accent' : 'text-muted'}`}>{formatNumber(valueB)}</span>
          </div>
        ))}
      </div>

      <div className="mx-auto mt-6 max-w-sm border-t border-line pt-5">
        <svg className="mx-auto w-full max-w-[260px]" viewBox="0 0 260 260" role="img" aria-label={`Radar chart comparing ${a.user.login} and ${b.user.login} across followers, repositories, stars, and forks`}>
          {[0.25, 0.5, 0.75, 1].map((fraction) => (
            <polygon
              className="fill-none stroke-line"
              key={fraction}
              points={axes.map((_, index) => {
                const angle = angleFor(index);
                return `${center + fraction * radius * Math.cos(angle)},${center + fraction * radius * Math.sin(angle)}`;
              }).join(' ')}
              strokeWidth="1"
            />
          ))}
          {axes.map((axis, index) => {
            const angle = angleFor(index);
            return (
              <g key={axis.label}>
                <line x1={center} y1={center} x2={center + radius * Math.cos(angle)} y2={center + radius * Math.sin(angle)} className="stroke-line" />
                <text x={center + (radius + 23) * Math.cos(angle)} y={center + (radius + 23) * Math.sin(angle)} className="fill-muted" dominantBaseline="middle" fontSize="10" textAnchor="middle">{axis.label}</text>
              </g>
            );
          })}
          <polygon points={pointsFor(a)} fill="var(--chart-a-fill)" stroke="var(--chart-a)" strokeWidth="2" />
          <polygon points={pointsFor(b)} fill="var(--chart-b-fill)" stroke="var(--chart-b)" strokeWidth="2" />
        </svg>
        <div className="mt-3 flex justify-center gap-5 text-xs text-muted">
          <span><i className="mr-2 inline-block size-2 rounded-full bg-accent" />{a.user.login}</span>
          <span><i className="mr-2 inline-block size-2 rounded-full bg-blue-400" />{b.user.login}</span>
        </div>
      </div>

      {(shared.length + onlyA.length + onlyB.length > 0) && (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="mb-4 text-center text-lg font-semibold text-heading">Language overlap</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { title: `Shared (${shared.length})`, languages: shared },
              { title: `Only ${a.user.login}`, languages: onlyA },
              { title: `Only ${b.user.login}`, languages: onlyB },
            ].map(({ title, languages }) => (
              <div className="rounded-xl bg-soft p-3" key={title}>
                <h4 className="mb-2 text-xs font-semibold text-muted">{title}</h4>
                <div className="flex flex-wrap gap-2">
                  {languages.length === 0 ? <span className="text-sm text-muted">None</span> : languages.map((language) => (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-1 text-xs text-app" key={language}>
                      <i className="size-2 rounded-full" style={{ backgroundColor: LANGUAGE_COLORS[language] ?? LANGUAGE_COLORS.default }} />
                      {language}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function App() {
  const [username, setUsername] = useState('');
  const [profile, setProfile] = useState<ProfileBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; retry?: () => void } | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState(readRecentSearches);
  const [theme, setTheme] = useState<Theme>(preferredTheme);
  const [showCompare, setShowCompare] = useState(false);
  const [compareNames, setCompareNames] = useState<[string, string]>(['', '']);
  const [comparison, setComparison] = useState<[ComparisonBundle, ComparisonBundle] | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [language, setLanguage] = useState('all');
  const [sort, setSort] = useState<RepoSort>('stars');
  const [repoDisplayCount, setRepoDisplayCount] = useState<number>(CONFIG.maxRepos);
  const [activityVisible, setActivityVisible] = useState(false);
  const [activity, setActivity] = useState<{ username: string; events?: GitHubEvent[]; error?: string; loading?: boolean } | null>(null);
  const searchController = useRef<AbortController | null>(null);
  const compareController = useRef<AbortController | null>(null);
  const activityController = useRef<AbortController | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const showError = useCallback((message: string, retry?: () => void) => setError({ message, retry }), []);

  const searchProfile = useCallback(async (value: string) => {
    const normalized = value.trim();
    if (!normalized) {
      showError('Please enter a GitHub username.');
      return;
    }
    if (!GITHUB_USERNAME_PATTERN.test(normalized)) {
      showError("That username isn't valid. Use letters, numbers, and single hyphens, with no hyphen at either end.");
      return;
    }

    searchController.current?.abort();
    activityController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    setUsername(normalized);
    setProfile(null);
    setActivity(null);
    setActivityVisible(false);
    setLanguage('all');
    setRepoDisplayCount(CONFIG.maxRepos);
    setError(null);
    setLoading(true);
    try {
      const data = await fetchProfileBundle(normalized, controller.signal);
      if (searchController.current !== controller) return;
      setProfile(data);
      const url = new URL(window.location.href);
      url.searchParams.set('user', data.user.login);
      window.history.replaceState(null, '', url);
      const recent = readRecentSearches().filter((item) => item.toLowerCase() !== data.user.login.toLowerCase());
      const nextRecent = [data.user.login, ...recent].slice(0, 5);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(nextRecent));
      } catch (reason) {
        console.error('Could not save recent searches:', reason);
      }
      setRecentSearches(nextRecent);
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      const message = reason instanceof Error ? reason.message : 'Failed to load GitHub profile.';
      showError(message, () => void searchProfile(normalized));
    } finally {
      if (searchController.current === controller) setLoading(false);
    }
  }, [showError]);

  const repos = profile?.repos ?? [];
  const availableLanguages = useMemo(
    () => [...new Set(repos.map((repo) => repo.language).filter((value): value is string => Boolean(value)))].sort(),
    [repos],
  );
  const visibleRepos = useMemo(() => {
    const filtered = language === 'all' ? repos : repos.filter((repo) => repo.language === language);
    const sorted = [...filtered].sort((a, b) => {
      if (sort === 'forks') return b.forks_count - a.forks_count;
      if (sort === 'updated') return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      return b.stargazers_count - a.stargazers_count;
    });
    return { filtered: sorted, visible: sorted.slice(0, repoDisplayCount) };
  }, [language, repos, repoDisplayCount, sort]);
  const analysis = useMemo(() => analyzeRepos(repos), [repos]);
  const topLanguage = Object.entries(analysis.languages).sort((a, b) => b[1] - a[1])[0];
  const languageTotal = Object.values(analysis.languages).reduce((sum, count) => sum + count, 0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f6f8fa' : '#0d1117');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (reason) {
      console.error('Could not save theme preference:', reason);
    }
  }, [theme]);

  useEffect(() => {
    const deepLinkUsername = new URLSearchParams(window.location.search).get('user');
    if (deepLinkUsername && GITHUB_USERNAME_PATTERN.test(deepLinkUsername)) {
      setUsername(deepLinkUsername);
      void searchProfile(deepLinkUsername);
    }
  }, [searchProfile]);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((reason: unknown) => {
          console.error('Service worker registration failed:', reason);
        });
      });
    }
  }, []);

  useEffect(() => {
    if (username.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchSuggestions(username.trim(), controller.signal)
        .then(setSuggestions)
        .catch((reason: unknown) => {
          if (!(reason instanceof Error && reason.name === 'AbortError')) {
            console.error('Suggestion lookup failed:', reason);
          }
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [username]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === '/') {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    if (!error || error.retry) return;
    const timer = window.setTimeout(() => setError(null), CONFIG.errorDisplayMs);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(() => () => {
    searchController.current?.abort();
    compareController.current?.abort();
    activityController.current?.abort();
  }, []);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void searchProfile(username);
  }

  async function handleCompare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const usernameA = compareNames[0].trim();
    const usernameB = compareNames[1].trim();
    if (!usernameA || !usernameB) {
      setCompareError('Enter two GitHub usernames to compare.');
      return;
    }
    if (!GITHUB_USERNAME_PATTERN.test(usernameA) || !GITHUB_USERNAME_PATTERN.test(usernameB)) {
      setCompareError("One of those usernames isn't valid. Use letters, numbers, and single hyphens.");
      return;
    }
    compareController.current?.abort();
    const controller = new AbortController();
    compareController.current = controller;
    setCompareError(null);
    setComparison(null);
    setCompareLoading(true);
    try {
      const [dataA, dataB] = await Promise.all([
        fetchProfileBundle(usernameA, controller.signal),
        fetchProfileBundle(usernameB, controller.signal),
      ]);
      if (compareController.current !== controller) return;
      setComparison([
        { user: dataA.user, analysis: analyzeRepos(dataA.repos) },
        { user: dataB.user, analysis: analyzeRepos(dataB.repos) },
      ]);
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      setCompareError(reason instanceof Error ? reason.message : 'Failed to load profile comparison.');
    } finally {
      if (compareController.current === controller) setCompareLoading(false);
    }
  }

  async function toggleActivity() {
    if (!profile) return;
    if (activityVisible) {
      setActivityVisible(false);
      return;
    }
    setActivityVisible(true);
    if (activity?.username === profile.user.login && (activity.events || activity.error)) return;
    activityController.current?.abort();
    const controller = new AbortController();
    activityController.current = controller;
    setActivity({ username: profile.user.login, loading: true });
    try {
      const events = await fetchRecentActivity(profile.user.login, controller.signal);
      if (activityController.current === controller) {
        setActivity({ username: profile.user.login, events });
      }
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      setActivity({
        username: profile.user.login,
        error: reason instanceof Error ? reason.message : 'Failed to load recent activity.',
      });
    }
  }

  async function handleShare() {
    if (!profile) return;
    try {
      const result = await shareProfile(profile.user.login);
      if (result === 'copied') window.alert('Profile URL copied to clipboard!');
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      showError(reason instanceof Error ? `Could not share this profile: ${reason.message}` : 'Could not share this profile.');
    }
  }

  async function handleCardDownload() {
    if (!profile) return;
    try {
      await downloadCard(profile.user, analysis);
    } catch (reason) {
      showError(reason instanceof Error ? reason.message : 'Could not generate the profile card.');
    }
  }

  return (
    <main id="main" className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
      <header className="relative mb-9 text-center">
        <button
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          className="absolute right-0 top-0 rounded-full border border-line bg-surface p-3 text-app shadow-lg transition hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          type="button"
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <GithubLogo className="mx-auto mb-3 text-heading" size={40} weight="fill" />
        <h1 className="text-balance pr-12 text-3xl font-semibold text-heading sm:pr-0 sm:text-4xl">GitHub Repo Card Generator</h1>
        <p className="mx-auto mt-3 max-w-2xl text-pretty text-base text-muted">Explore a GitHub profile, compare repositories, and create a shareable summary card.</p>
      </header>

      <form className="mb-4" onSubmit={handleSearchSubmit}>
        <label className="sr-only" htmlFor="username">GitHub username</label>
        <div className="flex items-center gap-2 rounded-full border-2 border-line bg-surface p-1.5 shadow-lg transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/20">
          <MagnifyingGlass className="ml-3 shrink-0 text-muted" size={20} aria-hidden="true" />
          <input
            ref={searchInput}
            autoComplete="username"
            className="min-w-0 flex-1 bg-transparent px-1 py-3 text-base text-app outline-none placeholder:text-muted"
            id="username"
            list="usernameSuggestions"
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Enter GitHub username..."
            value={username}
          />
          <datalist id="usernameSuggestions">
            {suggestions.map((suggestion) => <option key={suggestion} value={suggestion} />)}
          </datalist>
          <button className="button button-primary shrink-0" disabled={loading} type="submit">
            {loading ? <SpinnerGap className="animate-spin" size={18} /> : <ArrowRight size={18} />}
            <span>{loading ? 'Searching...' : 'Search'}</span>
          </button>
        </div>
      </form>

      {recentSearches.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="mr-1 text-muted">Recent:</span>
          {recentSearches.map((item) => (
            <button className="rounded-full border border-line bg-soft px-3 py-1 text-app transition hover:border-accent hover:text-heading" key={item} onClick={() => void searchProfile(item)} type="button">
              {item}
            </button>
          ))}
        </div>
      )}

      {error && <div className="mb-5"><ErrorMessage onRetry={error.retry}>{error.message}</ErrorMessage></div>}

      <div className="mb-3 text-center">
        <button
          aria-expanded={showCompare}
          className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-muted transition hover:bg-soft hover:text-heading focus-visible:outline-2 focus-visible:outline-accent"
          onClick={() => {
            setShowCompare((visible) => !visible);
            if (!showCompare) window.setTimeout(() => document.getElementById('compareUsernameA')?.focus(), 0);
          }}
          type="button"
        >
          <ArrowsLeftRight size={17} />
          {showCompare ? 'Hide profile comparison' : 'Compare two profiles'}
        </button>
      </div>

      {showCompare && (
        <section className="mb-6" aria-label="Compare profiles">
          <form className="flex flex-wrap items-center justify-center gap-3" onSubmit={handleCompare}>
            {compareNames.map((value, index) => (
              <div className="min-w-44 flex-1 rounded-full border-2 border-line bg-surface px-4 transition focus-within:border-accent sm:max-w-xs" key={index}>
                <label className="sr-only" htmlFor={index === 0 ? 'compareUsernameA' : 'compareUsernameB'}>{index === 0 ? 'First GitHub username' : 'Second GitHub username'}</label>
                <input
                  autoComplete="username"
                  className="w-full bg-transparent py-3 text-sm text-app outline-none placeholder:text-muted"
                  id={index === 0 ? 'compareUsernameA' : 'compareUsernameB'}
                  onChange={(event) => setCompareNames((names) => names.map((name, current) => current === index ? event.target.value : name) as [string, string])}
                  placeholder={index === 0 ? 'First username...' : 'Second username...'}
                  value={value}
                />
              </div>
            ))}
            <button className="button button-primary" disabled={compareLoading} type="submit">
              {compareLoading ? <SpinnerGap className="animate-spin" size={18} /> : <ArrowsLeftRight size={18} />}
              Compare
            </button>
          </form>
          {compareError && <div className="mt-4"><ErrorMessage>{compareError}</ErrorMessage></div>}
          {compareLoading && <div className="mt-4 text-center text-sm text-muted">Loading comparison...</div>}
          {comparison && <ProfileComparison profiles={comparison} />}
        </section>
      )}

      {loading && (
        <div className="card mb-6 animate-pulse p-8" aria-live="polite" aria-label="Loading profile">
          <div className="mx-auto mb-5 size-28 rounded-full bg-soft" />
          <div className="mx-auto mb-3 h-6 w-48 rounded bg-soft" />
          <div className="mx-auto h-4 w-72 max-w-full rounded bg-soft" />
        </div>
      )}

      {profile && (
        <>
          <section className="card mb-6 p-6 text-center sm:p-8" aria-label={`${profile.user.login} GitHub profile`}>
            <img className="mx-auto mb-5 size-32 rounded-full border-4 border-accent shadow-lg transition-transform hover:scale-105" src={profile.user.avatar_url} alt={`${profile.user.login}'s avatar`} loading="lazy" />
            <h2 className="text-3xl font-semibold text-heading">{profile.user.name || profile.user.login}</h2>
            <p className="mt-1 text-muted">@{profile.user.login}</p>
            <p className="mx-auto mt-4 max-w-2xl text-pretty text-app">{profile.user.bio || 'No bio available'}</p>

            <div className="my-6 flex flex-wrap justify-center gap-3">
              <Stat icon={<Users size={17} />} value={formatNumber(profile.user.followers)} label="followers" />
              <Stat icon={<User size={17} />} value={formatNumber(profile.user.following)} label="following" />
              <Stat icon={<Code size={17} />} value={formatNumber(profile.user.public_repos)} label="repos" />
              {profile.user.location && <Stat icon={<MapPin size={17} />} value={profile.user.location} label="" />}
              {profile.user.company && <Stat icon={<Buildings size={17} />} value={profile.user.company} label="" />}
            </div>

            <div className="flex flex-wrap justify-center gap-2.5">
              <a className="button button-primary" href={profile.user.html_url} target="_blank" rel="noopener noreferrer">
                <GithubLogo size={18} /> View GitHub Profile
              </a>
              <button className="button button-secondary" onClick={() => exportData(profile)} type="button">
                <DownloadSimple size={18} /> Export JSON
              </button>
              <button className="button button-secondary" onClick={() => void handleShare()} type="button">
                <ShareNetwork size={18} /> Share
              </button>
              <button className="button button-secondary" onClick={() => void handleCardDownload()} type="button">
                <Image size={18} /> Download Card
              </button>
              <button className="button button-secondary" onClick={() => void toggleActivity()} type="button">
                <ClockCounterClockwise size={18} /> Recent Activity
              </button>
            </div>
          </section>

          {activityVisible && (
            <section className="card mb-6 p-5 sm:p-6" aria-live="polite">
              <h2 className="mb-4 text-xl font-semibold text-heading">Recent Activity</h2>
              {activity?.loading && <p className="text-sm text-muted">Loading recent activity...</p>}
              {activity?.error && <ErrorMessage>{activity.error}</ErrorMessage>}
              {activity?.events && (
                activity.events.length > 0
                  ? <ul><>{activity.events.map((event) => <ActivityItem event={event} key={event.id} />)}</></ul>
                  : <p className="text-sm text-muted">No recent public activity.</p>
              )}
            </section>
          )}

          {repos.length > 0 && (
            <section className="card mb-6 p-5 sm:p-6" aria-label="Repository analysis">
              <h2 className="mb-5 text-xl font-semibold text-heading">Repository Analysis</h2>
              <div className="flex flex-wrap justify-center gap-3">
                <Stat icon={<Star size={17} weight="fill" />} value={formatNumber(analysis.totalStars)} label="total stars" />
                <Stat icon={<GitBranch size={17} />} value={formatNumber(analysis.totalForks)} label="total forks" />
                {topLanguage && <Stat icon={<Code size={17} />} value={topLanguage[0]} label="most used" />}
                {analysis.mostPopular && <Stat icon={<Trophy size={17} />} value={analysis.mostPopular.name} label="top repo" />}
              </div>
              {languageTotal > 0 && (
                <div className="mx-auto mt-6 max-w-xl space-y-3">
                  {Object.entries(analysis.languages).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => {
                    const percent = Math.round((count / languageTotal) * 100);
                    const color = LANGUAGE_COLORS[name] ?? LANGUAGE_COLORS.default;
                    return (
                      <div className="grid grid-cols-[minmax(6rem,1fr)_2fr_2.5rem] items-center gap-3 text-sm" key={name}>
                        <span className="flex items-center gap-2 text-app"><i className="size-2.5 rounded-full" style={{ backgroundColor: color }} />{name}</span>
                        <div className="h-2 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} /></div>
                        <span className="text-right text-muted">{percent}%</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <section aria-label="Repositories">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-heading">Repositories <span className="text-base font-normal text-muted">({repos.length})</span></h2>
                {availableLanguages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <label className="sr-only" htmlFor="languageFilter">Filter by language</label>
                    <div className="relative">
                      <select
                        className="select-control appearance-none pr-9"
                        id="languageFilter"
                        onChange={(event) => {
                          setLanguage(event.target.value);
                          setRepoDisplayCount(CONFIG.maxRepos);
                        }}
                        value={language}
                      >
                        <option value="all">All languages</option>
                        {availableLanguages.map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                      <CaretDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" size={14} />
                    </div>
                    <label className="sr-only" htmlFor="repoSort">Sort repositories</label>
                    <div className="relative">
                      <select
                        className="select-control appearance-none pr-9"
                        id="repoSort"
                        onChange={(event) => {
                          setSort(event.target.value as RepoSort);
                          setRepoDisplayCount(CONFIG.maxRepos);
                        }}
                        value={sort}
                      >
                        <option value="stars">Most stars</option>
                        <option value="forks">Most forks</option>
                        <option value="updated">Recently updated</option>
                      </select>
                      <CaretDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" size={14} />
                    </div>
                  </div>
                )}
              </div>

              {visibleRepos.filtered.length === 0 ? (
                <p className="card p-6 text-center text-muted">{language === 'all' ? 'No repositories found.' : `No ${language} repositories found.`}</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {visibleRepos.visible.map((repo) => {
                    const color = repo.language ? LANGUAGE_COLORS[repo.language] ?? LANGUAGE_COLORS.default : LANGUAGE_COLORS.default;
                    return (
                      <article className="card flex min-h-52 flex-col p-5 transition hover:-translate-y-1 hover:border-accent hover:shadow-xl" key={repo.id}>
                        <h3 className="flex items-center gap-2 break-all text-lg font-semibold text-link">
                          <Book className="shrink-0" size={18} />
                          {repo.name}
                        </h3>
                        <p className="mt-2 line-clamp-2 min-h-10 text-sm text-muted">{repo.description || 'No description available.'}</p>
                        <div className="my-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
                          {repo.language && <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ backgroundColor: color }} />{repo.language}</span>}
                          {repo.stargazers_count > 0 && <span className="inline-flex items-center gap-1"><Star size={14} weight="fill" className="text-yellow-400" />{formatNumber(repo.stargazers_count)}</span>}
                          {repo.forks_count > 0 && <span className="inline-flex items-center gap-1"><GitBranch size={14} />{formatNumber(repo.forks_count)}</span>}
                          {repo.updated_at && <span className="inline-flex items-center gap-1"><Clock size={14} />{formatDate(repo.updated_at)}</span>}
                        </div>
                        <a className="mt-auto inline-flex items-center gap-1 self-start text-sm font-medium text-link hover:underline" href={repo.html_url} target="_blank" rel="noopener noreferrer">
                          View Repository <ArrowSquareOut size={15} />
                        </a>
                      </article>
                    );
                  })}
                </div>
              )}

              {repoDisplayCount < visibleRepos.filtered.length && (
                <div className="mt-6 text-center">
                  <button className="button button-secondary" onClick={() => setRepoDisplayCount((count) => count + CONFIG.maxRepos)} type="button">
                    Show {Math.min(CONFIG.maxRepos, visibleRepos.filtered.length - repoDisplayCount)} more ({visibleRepos.filtered.length - repoDisplayCount} left)
                  </button>
                </div>
              )}
          </section>
        </>
      )}
      <footer className="mt-12 border-t border-line pt-5 text-center text-xs text-muted">
        GitHub Repo Card Generator · Data from the GitHub REST API
      </footer>
    </main>
  );
}

export default App;

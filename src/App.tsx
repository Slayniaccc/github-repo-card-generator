import { ArrowRight, ArrowsLeftRight, GithubLogo, MagnifyingGlass, Moon, SpinnerGap, Sun } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ErrorMessage } from './components/ErrorMessage';
import { ActivityPanel } from './features/activity/ActivityPanel';
import { ComparisonForm } from './features/comparison/ComparisonForm';
import { ProfileCard } from './features/profile/ProfileCard';
import { RepositoryAnalysis } from './features/repositories/RepositoryAnalysis';
import { RepositoryList } from './features/repositories/RepositoryList';
import { downloadCard, exportData, shareProfile } from './lib/export';
import { analyzeRepos } from './lib/format';
import {
  CONFIG,
  fetchProfileBundle,
  fetchRecentActivity,
  fetchSuggestions,
  GITHUB_USERNAME_PATTERN,
} from './lib/github';
import type { ComparisonBundle, GitHubEvent, ProfileBundle, Theme } from './types';

const RECENT_SEARCHES_KEY = 'github-card-recent-searches';
const THEME_STORAGE_KEY = 'github-card-theme';

interface ActivityState {
  username: string;
  events?: GitHubEvent[];
  error?: string;
  loading?: boolean;
}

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

function App() {
  const [username, setUsername] = useState('');
  const [profile, setProfile] = useState<ProfileBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; retryUsername?: string } | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState(readRecentSearches);
  const [theme, setTheme] = useState<Theme>(preferredTheme);
  const [showCompare, setShowCompare] = useState(false);
  const [compareNames, setCompareNames] = useState<[string, string]>(['', '']);
  const [comparison, setComparison] = useState<[ComparisonBundle, ComparisonBundle] | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [activityVisible, setActivityVisible] = useState(false);
  const [activity, setActivity] = useState<ActivityState | null>(null);

  const searchController = useRef<AbortController | null>(null);
  const compareController = useRef<AbortController | null>(null);
  const activityController = useRef<AbortController | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const showError = useCallback((message: string, retryUsername?: string) => {
    setError({ message, retryUsername });
  }, []);

  const searchProfile = useCallback(
    async (value: string) => {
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
        showError(message, normalized);
      } finally {
        if (searchController.current === controller) setLoading(false);
      }
    },
    [showError],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'light' ? '#f6f8fa' : '#0d1117');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (reason) {
      console.error('Could not save theme preference:', reason);
    }
  }, [theme]);

  useEffect(() => {
    const deepLinkUsername = new URLSearchParams(window.location.search).get('user');
    if (deepLinkUsername && GITHUB_USERNAME_PATTERN.test(deepLinkUsername)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a ?user= deep link starts its search on mount
      void searchProfile(deepLinkUsername);
    }
  }, [searchProfile]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const registerServiceWorker = () => {
      void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((reason: unknown) => {
        console.error('Service worker registration failed:', reason);
      });
    };

    if (document.readyState === 'complete') {
      registerServiceWorker();
      return;
    }
    window.addEventListener('load', registerServiceWorker, { once: true });
    return () => window.removeEventListener('load', registerServiceWorker);
  }, []);

  useEffect(() => {
    if (username.trim().length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clears stale suggestions when the input gets too short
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
    if (!error || error.retryUsername) return;
    const timer = window.setTimeout(() => setError(null), CONFIG.errorDisplayMs);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(
    () => () => {
      searchController.current?.abort();
      compareController.current?.abort();
      activityController.current?.abort();
    },
    [],
  );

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
      showError(
        reason instanceof Error ? `Could not share this profile: ${reason.message}` : 'Could not share this profile.',
      );
    }
  }

  async function handleCardDownload() {
    if (!profile) return;
    try {
      await downloadCard(profile.user, analyzeRepos(profile.repos));
    } catch (reason) {
      showError(reason instanceof Error ? reason.message : 'Could not generate the profile card.');
    }
  }

  const retryUsername = error?.retryUsername;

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
        <h1 className="text-balance pr-12 text-3xl font-semibold text-heading sm:pr-0 sm:text-4xl">
          GitHub Repo Card Generator
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-pretty text-base text-muted">
          Explore a GitHub profile, compare repositories, and create a shareable summary card.
        </p>
      </header>

      <form className="mb-4" onSubmit={handleSearchSubmit}>
        <label className="sr-only" htmlFor="username">
          GitHub username
        </label>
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
            {suggestions.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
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
            <button
              className="rounded-full border border-line bg-soft px-3 py-1 text-app transition hover:border-accent hover:text-heading"
              key={item}
              onClick={() => void searchProfile(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mb-5">
          <ErrorMessage onRetry={retryUsername ? () => void searchProfile(retryUsername) : undefined}>
            {error.message}
          </ErrorMessage>
        </div>
      )}

      <div className="mb-3 text-center">
        <button
          aria-expanded={showCompare}
          className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-muted transition hover:bg-soft hover:text-heading focus-visible:outline-2 focus-visible:outline-accent"
          onClick={() => {
            setShowCompare((visible) => !visible);
            if (!showCompare) {
              window.setTimeout(() => document.getElementById('compareUsernameA')?.focus(), 0);
            }
          }}
          type="button"
        >
          <ArrowsLeftRight size={17} />
          {showCompare ? 'Hide profile comparison' : 'Compare two profiles'}
        </button>
      </div>

      {showCompare && (
        <ComparisonForm
          names={compareNames}
          onNamesChange={setCompareNames}
          onSubmit={(event) => void handleCompare(event)}
          error={compareError}
          loading={compareLoading}
          profiles={comparison}
        />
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
          <ProfileCard
            profile={profile}
            onActivity={() => void toggleActivity()}
            onDownloadCard={() => void handleCardDownload()}
            onExport={() => exportData(profile)}
            onShare={() => void handleShare()}
          />
          {activityVisible && (
            <ActivityPanel events={activity?.events} error={activity?.error} loading={activity?.loading} />
          )}
          <RepositoryAnalysis repos={profile.repos} />
          <RepositoryList repos={profile.repos} />
        </>
      )}

      <footer className="mt-12 border-t border-line pt-5 text-center text-xs text-muted">
        GitHub Repo Card Generator · Data from the GitHub REST API
      </footer>
    </main>
  );
}

export default App;

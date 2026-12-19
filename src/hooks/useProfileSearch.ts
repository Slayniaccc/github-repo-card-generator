import { useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG, fetchProfileBundle, GITHUB_USERNAME_PATTERN } from '../lib/github';
import type { ProfileBundle } from '../types';

const RECENT_SEARCHES_KEY = 'github-card-recent-searches';

function readRecentSearches(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) ?? '[]');
    return Array.isArray(stored) && stored.every((value) => typeof value === 'string') ? stored : [];
  } catch {
    return [];
  }
}

/** `onSearchStart` runs once a valid search begins. Keep it stable: the deep link effect depends on it. */
export function useProfileSearch(onSearchStart: () => void) {
  const [username, setUsername] = useState('');
  const [profile, setProfile] = useState<ProfileBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; retryUsername?: string } | null>(null);
  const [recent, setRecent] = useState(readRecentSearches);
  const searchController = useRef<AbortController | null>(null);

  const showError = useCallback((message: string, retryUsername?: string) => {
    setError({ message, retryUsername });
  }, []);

  const search = useCallback(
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
      onSearchStart();
      const controller = new AbortController();
      searchController.current = controller;
      setUsername(normalized);
      setProfile(null);
      setError(null);
      setLoading(true);

      try {
        const data = await fetchProfileBundle(normalized, controller.signal);
        if (searchController.current !== controller) return;

        setProfile(data);
        const url = new URL(window.location.href);
        url.searchParams.set('user', data.user.login);
        window.history.replaceState(null, '', url);

        const others = readRecentSearches().filter((item) => item.toLowerCase() !== data.user.login.toLowerCase());
        const nextRecent = [data.user.login, ...others].slice(0, 5);
        try {
          localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(nextRecent));
        } catch (reason) {
          console.error('Could not save recent searches:', reason);
        }
        setRecent(nextRecent);
      } catch (reason) {
        if (reason instanceof Error && reason.name === 'AbortError') return;
        const message = reason instanceof Error ? reason.message : 'Failed to load GitHub profile.';
        showError(message, normalized);
      } finally {
        if (searchController.current === controller) setLoading(false);
      }
    },
    [onSearchStart, showError],
  );

  useEffect(() => {
    const deepLinkUsername = new URLSearchParams(window.location.search).get('user');
    if (deepLinkUsername && GITHUB_USERNAME_PATTERN.test(deepLinkUsername)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a ?user= deep link starts its search on mount
      void search(deepLinkUsername);
    }
  }, [search]);

  useEffect(() => {
    if (!error || error.retryUsername) return;
    const timer = window.setTimeout(() => setError(null), CONFIG.errorDisplayMs);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(() => () => searchController.current?.abort(), []);

  return { username, setUsername, profile, loading, error, showError, search, recent };
}

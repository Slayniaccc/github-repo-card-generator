import { useEffect, useMemo, useRef, useState } from 'react';
import { readCompare, setCompareInUrl } from '../lib/compareUrl';
import { analyzeRepos } from '../lib/format';
import { fetchProfileBundle, GITHUB_USERNAME_PATTERN } from '../lib/github';
import { filterRepos, type RepoFilter } from '../lib/repos';
import type { ComparisonBundle, ProfileBundle } from '../types';

function toComparison({ user, repos }: ProfileBundle, filter: RepoFilter): ComparisonBundle {
  return { user, analysis: analyzeRepos(filterRepos(repos, filter)) };
}

/** Keeps the fetched repos so a filter change re-analyses them without refetching. Starts from `?compare=a,b`. */
export function useComparison(filter: RepoFilter) {
  const [linked] = useState(() => readCompare());
  const [names, setNames] = useState<[string, string]>(linked ?? ['', '']);
  const [bundles, setBundles] = useState<[ProfileBundle, ProfileBundle] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const compareController = useRef<AbortController | null>(null);

  async function compare(target: [string, string] = names) {
    const usernameA = target[0].trim();
    const usernameB = target[1].trim();
    if (!usernameA || !usernameB) {
      setError('Enter two GitHub usernames to compare.');
      return;
    }
    if (!GITHUB_USERNAME_PATTERN.test(usernameA) || !GITHUB_USERNAME_PATTERN.test(usernameB)) {
      setError("One of those usernames isn't valid. Use letters, numbers, and single hyphens.");
      return;
    }

    compareController.current?.abort();
    const controller = new AbortController();
    compareController.current = controller;
    setError(null);
    setBundles(null);
    setLoading(true);
    try {
      const [dataA, dataB] = await Promise.all([
        fetchProfileBundle(usernameA, controller.signal),
        fetchProfileBundle(usernameB, controller.signal),
      ]);
      if (compareController.current !== controller) return;
      setBundles([dataA, dataB]);
      setCompareInUrl([dataA.user.login, dataB.user.login]);
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      setError(reason instanceof Error ? reason.message : 'Failed to load profile comparison.');
    } finally {
      if (compareController.current === controller) setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a shared link opens with its comparison loaded
    if (linked) void compare(linked);
    return () => compareController.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on load
  }, []);

  function clear() {
    compareController.current?.abort();
    setBundles(null);
    setError(null);
    setLoading(false);
    setCompareInUrl(null);
  }

  const comparison = useMemo<[ComparisonBundle, ComparisonBundle] | null>(
    () => (bundles ? [toComparison(bundles[0], filter), toComparison(bundles[1], filter)] : null),
    [bundles, filter],
  );

  return { names, setNames, comparison, error, loading, compare, clear, linked: linked !== null };
}

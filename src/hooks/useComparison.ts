import { useEffect, useRef, useState } from 'react';
import { analyzeRepos } from '../lib/format';
import { fetchProfileBundle, GITHUB_USERNAME_PATTERN } from '../lib/github';
import type { ComparisonBundle } from '../types';

export function useComparison() {
  const [names, setNames] = useState<[string, string]>(['', '']);
  const [comparison, setComparison] = useState<[ComparisonBundle, ComparisonBundle] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const compareController = useRef<AbortController | null>(null);

  useEffect(() => () => compareController.current?.abort(), []);

  async function compare() {
    const usernameA = names[0].trim();
    const usernameB = names[1].trim();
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
    setComparison(null);
    setLoading(true);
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
      setError(reason instanceof Error ? reason.message : 'Failed to load profile comparison.');
    } finally {
      if (compareController.current === controller) setLoading(false);
    }
  }

  return { names, setNames, comparison, error, loading, compare };
}

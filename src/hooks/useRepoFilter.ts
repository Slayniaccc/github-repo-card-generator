import { useCallback, useState } from 'react';
import { parseStoredRepoFilter, type RepoFilter } from '../lib/repos';

const REPO_FILTER_KEY = 'github-card-repo-filter';

function readRepoFilter(): RepoFilter {
  try {
    return parseStoredRepoFilter(JSON.parse(localStorage.getItem(REPO_FILTER_KEY) ?? 'null'));
  } catch {
    return parseStoredRepoFilter(null);
  }
}

export function useRepoFilter() {
  const [filter, setFilter] = useState(readRepoFilter);

  const updateFilter = useCallback((changes: Partial<RepoFilter>) => {
    setFilter((current) => {
      const next = { ...current, ...changes };
      try {
        localStorage.setItem(REPO_FILTER_KEY, JSON.stringify(next));
      } catch {
        // Storage can be full or blocked; the filter still works for this visit.
      }
      return next;
    });
  }, []);

  return { filter, updateFilter };
}

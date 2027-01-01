import type { RepoSort } from '../types';

/** The repo list's search, language and sort, kept in the address so a filtered list can be shared. */
export interface ListState {
  query: string;
  language: string;
  sort: RepoSort;
}

const SORTS: RepoSort[] = ['updated', 'score', 'stars', 'forks'];
export const DEFAULT_LIST: ListState = { query: '', language: 'all', sort: 'updated' };

export function readListState(search = window.location.search): ListState {
  const params = new URLSearchParams(search);
  const sort = params.get('sort') as RepoSort | null;
  return {
    query: (params.get('q') ?? '').slice(0, 100),
    language: params.get('lang') || 'all',
    sort: sort && SORTS.includes(sort) ? sort : 'updated',
  };
}

export function listStateUrl(state: ListState, from = window.location.href): string {
  const url = new URL(from);
  const set = (key: string, value: string, fallback: string) =>
    value && value !== fallback ? url.searchParams.set(key, value) : url.searchParams.delete(key);
  set('q', state.query.trim(), '');
  set('lang', state.language, 'all');
  set('sort', state.sort, 'updated');
  return url.toString();
}

/** Replaces the current entry, so typing in the search box doesn't fill the back button. */
export function writeListState(state: ListState): void {
  const next = listStateUrl(state);
  if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
}

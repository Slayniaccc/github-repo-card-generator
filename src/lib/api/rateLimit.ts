import { createStore } from './store';

export interface Quota {
  remaining: number;
  limit: number;
  /** Unix time in milliseconds. */
  resetAt: number;
}

export interface ApiStatus {
  quotas: Partial<Record<string, Quota>>;
  /** Set when a request failed offline and cached data was shown instead: when that data was saved. */
  offlineSavedAt?: number;
}

export const apiStatus = createStore<ApiStatus>({ quotas: {} });

export function recordQuota(headers: Headers): void {
  const remaining = headers.get('x-ratelimit-remaining');
  const limit = headers.get('x-ratelimit-limit');
  const reset = headers.get('x-ratelimit-reset');
  if (remaining === null || limit === null || reset === null) return;
  const resource = headers.get('x-ratelimit-resource') ?? 'core';
  const current = apiStatus.get();
  apiStatus.set({
    ...current,
    offlineSavedAt: undefined,
    quotas: {
      ...current.quotas,
      [resource]: { remaining: Number(remaining), limit: Number(limit), resetAt: Number(reset) * 1000 },
    },
  });
}

export function recordOffline(savedAt: number): void {
  apiStatus.set({ ...apiStatus.get(), offlineSavedAt: savedAt });
}

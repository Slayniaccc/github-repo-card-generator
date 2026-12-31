import { useSyncExternalStore } from 'react';
import { apiStatus } from '../lib/api/rateLimit';
import { tokenStore } from '../lib/api/token';

export function useApiStatus() {
  return useSyncExternalStore(apiStatus.subscribe, apiStatus.get);
}

export function useToken() {
  return useSyncExternalStore(tokenStore.subscribe, tokenStore.get);
}

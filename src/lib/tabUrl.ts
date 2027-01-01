/** Which part of a profile is open, kept in the address as `?tab=` so a link opens the same view. */
export const PROFILE_TABS = ['report', 'squad', 'fixes', 'jobs', 'history', 'security', 'repos', 'activity'] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

export function readTab(search = window.location.search): ProfileTab {
  const value = new URLSearchParams(search).get('tab');
  return PROFILE_TABS.find((tab) => tab === value) ?? 'report';
}

export function tabUrl(tab: ProfileTab, from = window.location.href): string {
  const url = new URL(from);
  if (tab === 'report') url.searchParams.delete('tab');
  else url.searchParams.set('tab', tab);
  return url.toString();
}

export function setTabInUrl(tab: ProfileTab): void {
  const next = tabUrl(tab);
  if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
}

export type View = 'scout' | 'evidence';

export function readView(): View {
  return new URLSearchParams(window.location.search).get('view') === 'evidence' ? 'evidence' : 'scout';
}

/** The shareable address of a profile's evidence page. */
export function evidenceUrl(login: string, from = window.location.href): string {
  const url = new URL(from);
  url.search = '';
  url.hash = '';
  url.searchParams.set('user', login);
  url.searchParams.set('view', 'evidence');
  return url.toString();
}

export function setViewInUrl(view: View): void {
  const url = new URL(window.location.href);
  if (view === 'evidence') url.searchParams.set('view', 'evidence');
  else url.searchParams.delete('view');
  window.history.pushState(null, '', url);
}

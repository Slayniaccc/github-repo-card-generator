import { GITHUB_USERNAME_PATTERN } from './github';

/** `?compare=a,b`: two profiles side by side, from a link. */
export function readCompare(search = window.location.search): [string, string] | null {
  const value = new URLSearchParams(search).get('compare');
  if (!value) return null;
  const names = value.split(',').map((name) => name.trim());
  if (names.length !== 2 || !names.every((name) => GITHUB_USERNAME_PATTERN.test(name))) return null;
  return [names[0], names[1]];
}

/** A clean link to a comparison, with nothing else from the current address. */
export function compareUrl(names: [string, string], from = window.location.href): string {
  const url = new URL(from);
  url.search = '';
  url.hash = '';
  url.searchParams.set('compare', names.join(','));
  return url.toString().replace('%2C', ',');
}

export function setCompareInUrl(names: [string, string] | null): void {
  const url = new URL(window.location.href);
  if (names) url.searchParams.set('compare', names.join(','));
  else url.searchParams.delete('compare');
  window.history.replaceState(window.history.state, '', url.toString().replace('%2C', ','));
}

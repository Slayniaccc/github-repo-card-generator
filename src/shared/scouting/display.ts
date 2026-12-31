/** Short codes for the "position" slot on a player card. */
export const LANGUAGE_SHORT: Record<string, string> = {
  TypeScript: 'TS',
  JavaScript: 'JS',
  Python: 'PY',
  Java: 'JAV',
  'C#': 'C#',
  'C++': 'C++',
  Go: 'GO',
  Rust: 'RS',
  Kotlin: 'KT',
  Swift: 'SWF',
  Ruby: 'RB',
  PHP: 'PHP',
};

export function topLanguage(bytes: Record<string, number>): string | null {
  return Object.entries(bytes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function languageCode(language: string | null): string | null {
  if (!language) return null;
  return LANGUAGE_SHORT[language] ?? language.slice(0, 3).toUpperCase();
}

export function initialsFor(name: string | null, login: string): string {
  const source = name?.trim() || login;
  const parts = source.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : source.slice(0, 2)).toUpperCase();
}

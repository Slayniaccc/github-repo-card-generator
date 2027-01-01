import { describe, expect, it } from 'vitest';
import { listStateUrl, readListState } from './listUrl';

describe('list state in the address', () => {
  it('reads search, language and sort', () => {
    expect(readListState('?user=a&q=react%20api&lang=TypeScript&sort=score')).toEqual({
      query: 'react api',
      language: 'TypeScript',
      sort: 'score',
    });
  });

  it('falls back on defaults for missing or unknown values', () => {
    expect(readListState('?sort=nonsense')).toEqual({ query: '', language: 'all', sort: 'updated' });
  });

  it('writes only what differs from the defaults and keeps other params', () => {
    expect(listStateUrl({ query: ' cli ', language: 'all', sort: 'stars' }, 'https://x.dev/?user=a&lang=Go')).toBe(
      'https://x.dev/?user=a&q=cli&sort=stars',
    );
  });
});

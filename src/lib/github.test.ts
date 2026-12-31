import { describe, expect, it, vi } from 'vitest';
import { fetchSuggestions, GITHUB_USERNAME_PATTERN } from './github';

describe('GITHUB_USERNAME_PATTERN', () => {
  it.each([
    ['a', true],
    ['a-b', true],
    ['a'.repeat(39), true],
    ['', false],
    ['-a', false],
    ['a-', false],
    ['a--b', false],
    ['a'.repeat(40), false],
  ])('tests "%s" as %s', (username, valid) => {
    expect(GITHUB_USERNAME_PATTERN.test(username)).toBe(valid);
  });
});

describe('fetchSuggestions', () => {
  it('makes no request for short or invalid input', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchSuggestions('ab')).toEqual([]);
    expect(await fetchSuggestions('-ab')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('filters a short earlier result locally instead of asking again', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ login: 'slayniaccc' }, { login: 'slaybot' }] }), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchSuggestions('slay')).toEqual(['slayniaccc', 'slaybot']);
    expect(await fetchSuggestions('slayn')).toEqual(['slayniaccc']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

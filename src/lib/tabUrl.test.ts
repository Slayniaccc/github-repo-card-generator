import { describe, expect, it } from 'vitest';
import { readTab, tabUrl } from './tabUrl';

describe('profile tab in the address', () => {
  it('reads known tabs and falls back to the report', () => {
    expect(readTab('?user=a&tab=squad')).toBe('squad');
    expect(readTab('?tab=nope')).toBe('report');
    expect(readTab('')).toBe('report');
  });

  it('leaves the default out and keeps other params', () => {
    expect(tabUrl('fixes', 'https://x.dev/?user=a')).toBe('https://x.dev/?user=a&tab=fixes');
    expect(tabUrl('report', 'https://x.dev/?user=a&tab=fixes')).toBe('https://x.dev/?user=a');
  });
});

import { describe, expect, it } from 'vitest';
import { compareUrl, readCompare } from './compareUrl';

describe('compare links', () => {
  it('reads two valid usernames', () => {
    expect(readCompare('?compare=Slayniaccc,%20torvalds')).toEqual(['Slayniaccc', 'torvalds']);
  });

  it('ignores anything else', () => {
    expect(readCompare('?compare=one')).toBeNull();
    expect(readCompare('?compare=a,b,c')).toBeNull();
    expect(readCompare('?compare=bad--name,ok')).toBeNull();
    expect(readCompare('?user=a')).toBeNull();
  });

  it('builds a clean link', () => {
    expect(compareUrl(['a', 'b'], 'https://x.dev/app/?user=z&q=y#top')).toBe('https://x.dev/app/?compare=a,b');
  });
});

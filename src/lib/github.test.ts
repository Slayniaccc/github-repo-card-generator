import { describe, expect, it } from 'vitest';
import { GITHUB_USERNAME_PATTERN } from './github';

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

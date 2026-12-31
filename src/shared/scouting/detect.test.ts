import { describe, expect, it } from 'vitest';
import { detectSignals, isTestPath } from './detect';

describe('isTestPath', () => {
  it.each([
    ['src/app.test.ts', true],
    ['src/app.spec.tsx', true],
    ['tests/test_api.py', true],
    ['__tests__/index.js', true],
    ['src/test/java/com/example/AppTest.java', true],
    ['pkg/handler_test.go', true],
    ['spec/models/user_spec.rb', true],
    ['node_modules/lib/thing.test.js', false],
    ['src/testing-utils.ts', false],
    ['docs/test-plan.md', false],
  ])('%s → %s', (path, expected) => {
    expect(isTestPath(path)).toBe(expected);
  });
});

describe('detectSignals', () => {
  const tree = [
    { path: 'README.md', size: 1200 },
    { path: 'docs/README.md', size: 9000 },
    { path: 'LICENSE', size: 1070 },
    { path: '.github/workflows/ci.yml', size: 400 },
    { path: '.github/workflows/deploy-pages.yml', size: 500 },
    { path: '.github/dependabot.yml', size: 100 },
    { path: 'src/a.test.ts', size: 10 },
    { path: 'src', type: 'tree' },
  ];

  it('reads tests, CI, licence, the root README and deploy setup from paths', () => {
    expect(detectSignals(tree, { hasLicence: false })).toEqual({
      tests: ['src/a.test.ts'],
      ci: ['.github/workflows/ci.yml', '.github/workflows/deploy-pages.yml'],
      licence: 'LICENSE',
      readme: { path: 'README.md', size: 1200 },
      deploy: ['.github/workflows/deploy-pages.yml'],
      partlyChecked: false,
    });
  });

  it('accepts a licence GitHub knows about without a file', () => {
    expect(detectSignals([], { hasLicence: true }).licence).toBe('Licence set on GitHub');
  });

  it('marks a truncated tree as partly checked', () => {
    expect(detectSignals([], { hasLicence: false, truncated: true }).partlyChecked).toBe(true);
  });
});

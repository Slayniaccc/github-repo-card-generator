import { describe, expect, it } from 'vitest';
import { detectSignals, detectStack, isTestPath } from './detect';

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
      stack: null,
      rootFiles: ['README.md', 'LICENSE'],
      security: { risky: [], policy: null, updates: '.github/dependabot.yml' },
    });
  });

  it('accepts a licence GitHub knows about without a file', () => {
    expect(detectSignals([], { hasLicence: true }).licence).toBe('Licence set on GitHub');
  });

  it('marks a truncated tree as partly checked', () => {
    expect(detectSignals([], { hasLicence: false, truncated: true }).partlyChecked).toBe(true);
  });
});

describe('detectStack', () => {
  it.each([
    [['package.json', 'pnpm-lock.yaml'], { kind: 'node', packageManager: 'pnpm', hasLockfile: true }],
    [['package.json', 'package-lock.json'], { kind: 'node', packageManager: 'npm', hasLockfile: true }],
    [['package.json'], { kind: 'node', packageManager: 'npm', hasLockfile: false }],
    [['pom.xml'], { kind: 'maven' }],
    [['build.gradle.kts'], { kind: 'gradle' }],
    [['pyproject.toml'], { kind: 'python', requirements: false, pyproject: true }],
    [['README.md'], null],
  ])('%o', (files, expected) => {
    expect(detectStack(new Set(files))).toEqual(expected);
  });

  it('only looks at the repo root', () => {
    expect(detectSignals([{ path: 'web/package.json', size: 1 }], { hasLicence: false }).stack).toBeNull();
  });
});

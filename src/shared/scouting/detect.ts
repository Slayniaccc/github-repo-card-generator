import { detectSecurity, type SecuritySignals } from '../security/paths';

/** What a repo's file tree says about it. Path rules only: nothing here reads file contents. */
export interface TreeEntry {
  path: string;
  size?: number;
  type?: string;
}

export type Stack =
  | { kind: 'node'; packageManager: 'npm' | 'yarn' | 'pnpm'; hasLockfile: boolean }
  | { kind: 'maven' }
  | { kind: 'gradle' }
  | { kind: 'python'; requirements: boolean; pyproject: boolean };

export interface RepoSignals {
  tests: string[];
  ci: string[];
  licence: string | null;
  readme: { path: string; size: number } | null;
  deploy: string[];
  /** True when GitHub cut the tree short, so some files weren't seen. */
  partlyChecked: boolean;
  /** The build setup at the repo root, used to pick a CI template. */
  stack: Stack | null;
  /** File names at the repo root (up to 200), for skill and dependency checks. */
  rootFiles: string[];
  /** Risky paths, a security policy and update config. */
  security: SecuritySignals;
}

const TEST_PATTERNS = [
  /(^|\/)(test|tests|__tests__|spec)\//,
  /\.(test|spec)\.[a-z0-9]+$/i,
  /_test\.[a-z0-9]+$/i,
  /(^|\/)test_[^/]+\.py$/,
  /(^|\/)src\/test\//,
];
const IGNORED = /(^|\/)(node_modules|dist|build|vendor|coverage|target|\.next)\//;
const CI_PATTERN = /^\.github\/workflows\/[^/]+\.ya?ml$|^\.gitlab-ci\.yml$|^\.circleci\/config\.yml$/;
const LICENCE_PATTERN = /^(LICEN[CS]E|COPYING)(\.[a-z]+)?$/i;
const README_PATTERN = /^README(\.[a-z]+)?$/i;
const DEPLOY_FILES = /^(Dockerfile|vercel\.json|netlify\.toml|fly\.toml|render\.yaml|Procfile|app\.yaml)$/;
const DEPLOY_WORKFLOW = /^\.github\/workflows\/[^/]*(deploy|pages|release|publish)[^/]*\.ya?ml$/i;

export function isTestPath(path: string): boolean {
  return !IGNORED.test(path) && TEST_PATTERNS.some((pattern) => pattern.test(path));
}

export function detectStack(rootFiles: Set<string>): Stack | null {
  if (rootFiles.has('package.json')) {
    if (rootFiles.has('pnpm-lock.yaml')) return { kind: 'node', packageManager: 'pnpm', hasLockfile: true };
    if (rootFiles.has('yarn.lock')) return { kind: 'node', packageManager: 'yarn', hasLockfile: true };
    return { kind: 'node', packageManager: 'npm', hasLockfile: rootFiles.has('package-lock.json') };
  }
  if (rootFiles.has('pom.xml')) return { kind: 'maven' };
  if (rootFiles.has('build.gradle') || rootFiles.has('build.gradle.kts')) return { kind: 'gradle' };
  if (rootFiles.has('requirements.txt') || rootFiles.has('pyproject.toml')) {
    return {
      kind: 'python',
      requirements: rootFiles.has('requirements.txt'),
      pyproject: rootFiles.has('pyproject.toml'),
    };
  }
  return null;
}

export function detectSignals(tree: TreeEntry[], meta: { hasLicence: boolean; truncated?: boolean }): RepoSignals {
  const files = tree.filter((entry) => entry.type === undefined || entry.type === 'blob');
  const rootFiles = files.filter((entry) => !entry.path.includes('/')).map((entry) => entry.path);
  const readme = files.find((entry) => README_PATTERN.test(entry.path));
  const licence = files.find((entry) => LICENCE_PATTERN.test(entry.path));
  return {
    tests: files.filter((entry) => isTestPath(entry.path)).map((entry) => entry.path),
    ci: files.filter((entry) => CI_PATTERN.test(entry.path)).map((entry) => entry.path),
    licence: licence?.path ?? (meta.hasLicence ? 'Licence set on GitHub' : null),
    readme: readme ? { path: readme.path, size: readme.size ?? 0 } : null,
    deploy: files
      .filter((entry) => DEPLOY_FILES.test(entry.path) || DEPLOY_WORKFLOW.test(entry.path))
      .map((entry) => entry.path),
    partlyChecked: Boolean(meta.truncated),
    stack: detectStack(new Set(rootFiles)),
    rootFiles: rootFiles.slice(0, 200),
    security: detectSecurity(
      tree.filter((entry) => entry.type === undefined || entry.type === 'blob').map((entry) => entry.path),
    ),
  };
}

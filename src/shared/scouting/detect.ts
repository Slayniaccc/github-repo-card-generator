/** What a repo's file tree says about it. Path rules only: nothing here reads file contents. */
export interface TreeEntry {
  path: string;
  size?: number;
  type?: string;
}

export interface RepoSignals {
  tests: string[];
  ci: string[];
  licence: string | null;
  readme: { path: string; size: number } | null;
  deploy: string[];
  /** True when GitHub cut the tree short, so some files weren't seen. */
  partlyChecked: boolean;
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

export function detectSignals(tree: TreeEntry[], meta: { hasLicence: boolean; truncated?: boolean }): RepoSignals {
  const files = tree.filter((entry) => entry.type === undefined || entry.type === 'blob');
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
  };
}

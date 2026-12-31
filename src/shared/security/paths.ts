/**
 * Security signals read from file paths alone. Scouted never opens a flagged file,
 * so a leaked secret is never downloaded, shown or cached.
 */
export type RiskLevel = 'high' | 'check';

export interface RiskyPath {
  path: string;
  level: RiskLevel;
  reason: string;
}

export interface SecuritySignals {
  risky: RiskyPath[];
  /** SECURITY.md in the root, docs/ or .github/. */
  policy: string | null;
  /** .github/dependabot.yml or a Renovate config. */
  updates: string | null;
}

interface Rule {
  test: RegExp;
  level: RiskLevel;
  reason: string;
}

const SAFE_SUFFIX = /\.(example|sample|template|dist|defaults?)$|[-_.]example(\.[a-z]+)?$/i;
const IGNORED = /(^|\/)(node_modules|vendor|test|tests|__tests__|fixtures?|testdata|spec)\//i;

const RULES: Rule[] = [
  {
    test: /(^|\/)\.env(\.[\w-]+)?$/i,
    level: 'high',
    reason: 'Environment file. These usually hold API keys and passwords.',
  },
  { test: /(^|\/)id_(rsa|dsa|ecdsa|ed25519)$/, level: 'high', reason: 'Private SSH key.' },
  { test: /\.(pem|key|p12|pfx|jks|keystore|ppk)$/i, level: 'high', reason: 'Private key or certificate store.' },
  {
    test: /(^|\/)(credentials|client_secrets?|service[-_]?account[\w-]*|[\w-]*firebase-adminsdk[\w-]*)\.json$/i,
    level: 'high',
    reason: 'Cloud credentials file.',
  },
  { test: /(^|\/)\.aws\/credentials$/, level: 'high', reason: 'AWS credentials.' },
  {
    test: /(^|\/)\.(npmrc|pypirc|netrc)$/,
    level: 'check',
    reason: 'Can hold a registry or login token. Check it has none.',
  },
  {
    test: /(^|\/)secrets?\.(json|ya?ml|toml|txt|ini)$/i,
    level: 'check',
    reason: 'Named like a secrets file. Check what’s in it.',
  },
  { test: /\.(sqlite3?|db)$/i, level: 'check', reason: 'Database file. Check it holds no real user data.' },
];

const POLICY = /^(\.github\/|docs\/)?SECURITY\.md$/i;
const UPDATES = /^\.github\/dependabot\.ya?ml$|^(\.github\/)?renovate\.json5?$|^\.renovaterc(\.json)?$/;

export function findRiskyPaths(paths: string[]): RiskyPath[] {
  const found: RiskyPath[] = [];
  for (const path of paths) {
    if (IGNORED.test(path) || SAFE_SUFFIX.test(path)) continue;
    const rule = RULES.find((candidate) => candidate.test.test(path));
    if (rule) found.push({ path, level: rule.level, reason: rule.reason });
  }
  return found.sort((a, b) => (a.level === b.level ? a.path.localeCompare(b.path) : a.level === 'high' ? -1 : 1));
}

export function detectSecurity(paths: string[]): SecuritySignals {
  return {
    risky: findRiskyPaths(paths).slice(0, 50),
    policy: paths.find((path) => POLICY.test(path)) ?? null,
    updates: paths.find((path) => UPDATES.test(path)) ?? null,
  };
}

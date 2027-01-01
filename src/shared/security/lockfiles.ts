/** Exact dependency versions, which advisory databases need. Text in, packages out: nothing is run. */
export type Ecosystem = 'npm' | 'PyPI';

export interface PinnedPackage {
  ecosystem: Ecosystem;
  name: string;
  version: string;
  /** True for a direct dependency, false for one pulled in by another package. */
  direct: boolean;
}

interface LockEntry {
  version?: string;
  dev?: boolean;
  link?: boolean;
}

interface PackageLock {
  lockfileVersion?: number;
  packages?: Record<
    string,
    LockEntry & { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }
  >;
}

/** Every package in an npm v2/v3 lockfile, direct ones marked. Older v1 lockfiles give nothing. */
export function parsePackageLock(text: string): PinnedPackage[] {
  let lock: PackageLock;
  try {
    lock = JSON.parse(text) as PackageLock;
  } catch {
    return [];
  }
  const packages = lock.packages;
  if (!packages) return [];
  const root = packages[''] ?? {};
  const direct = new Set([...Object.keys(root.dependencies ?? {}), ...Object.keys(root.devDependencies ?? {})]);
  const seen = new Set<string>();
  const found: PinnedPackage[] = [];
  for (const [path, entry] of Object.entries(packages)) {
    const index = path.lastIndexOf('node_modules/');
    if (index === -1 || !entry.version || entry.link) continue;
    const name = path.slice(index + 'node_modules/'.length);
    const key = `${name}@${entry.version}`;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({
      ecosystem: 'npm',
      name,
      version: entry.version,
      direct: direct.has(name) && path === `node_modules/${name}`,
    });
  }
  return found;
}

/** Only `name==version` lines: a range like `>=2` has no single version to check. */
export function parseRequirementsPins(text: string): PinnedPackage[] {
  return text
    .split('\n')
    .map((line) => line.replace(/#.*/, '').trim())
    .map((line) => /^([A-Za-z0-9_.-]+)(?:\[[^\]]*\])?\s*==\s*([A-Za-z0-9_.+!-]+)/.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => ({ ecosystem: 'PyPI' as const, name: match[1].toLowerCase(), version: match[2], direct: true }));
}

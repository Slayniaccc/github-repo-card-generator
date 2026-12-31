import { parsePackageLock, parseRequirementsPins, type PinnedPackage } from '../../shared/security/lockfiles';
import type { RiskyPath } from '../../shared/security/paths';
import { githubFetch, mapWithConcurrency } from '../api/client';
import { GitHubError } from '../api/errors';
import type { ScoutingResult } from '../scouting/fetchScouting';
import { checkPackages, type VulnerablePackage } from './osv';

export interface RepoSecurity {
  name: string;
  risky: RiskyPath[];
  policy: string | null;
  updates: string | null;
  /** Which file the versions came from, or null when there's nothing exact to check. */
  lockfile: string | null;
  packages: number;
  vulnerable: VulnerablePackage[];
}

export interface SecurityReport {
  repos: RepoSecurity[];
  /** Set when OSV couldn't be reached: the path checks still stand. */
  advisoryError: string | null;
}

const LOCKFILES = [
  { file: 'package-lock.json', parse: parsePackageLock },
  { file: 'requirements.txt', parse: parseRequirementsPins },
] as const;

export async function fetchSecurity(
  login: string,
  result: ScoutingResult,
  signal?: AbortSignal,
): Promise<SecurityReport> {
  const pinned = await mapWithConcurrency(result.repos, 4, async (score) => {
    const source = LOCKFILES.find(({ file }) => score.signals.rootFiles.includes(file));
    if (!source) return { lockfile: null, packages: [] as PinnedPackage[] };
    try {
      const text = await githubFetch<string>(
        `/repos/${encodeURIComponent(login)}/${encodeURIComponent(score.name)}/contents/${source.file}`,
        { signal, accept: 'application/vnd.github.raw+json', raw: true },
      );
      return { lockfile: source.file, packages: source.parse(text) };
    } catch (reason) {
      // Anything but a missing file has to surface: an unread lockfile must not look like a clean one.
      if (!(reason instanceof GitHubError && reason.kind === 'not-found')) throw reason;
      return { lockfile: null, packages: [] as PinnedPackage[] };
    }
  });

  // One OSV lookup for every repo, with each name@version asked once.
  const unique = new Map<string, PinnedPackage>();
  for (const { packages } of pinned) {
    for (const pkg of packages) {
      const key = `${pkg.ecosystem}:${pkg.name}@${pkg.version}`;
      const existing = unique.get(key);
      if (!existing || (pkg.direct && !existing.direct)) unique.set(key, pkg);
    }
  }
  let found: VulnerablePackage[] = [];
  let advisoryError: string | null = null;
  if (unique.size > 0) {
    try {
      found = await checkPackages([...unique.values()], signal);
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') throw reason;
      advisoryError = 'Could not reach osv.dev, so dependencies weren’t checked. The file checks below still stand.';
    }
  }
  const byKey = new Map(found.map((hit) => [`${hit.pkg.ecosystem}:${hit.pkg.name}@${hit.pkg.version}`, hit]));

  return {
    advisoryError,
    repos: result.repos.map((score, index) => {
      const { lockfile, packages } = pinned[index];
      return {
        name: score.name,
        risky: score.signals.security.risky,
        policy: score.signals.security.policy,
        updates: score.signals.security.updates,
        lockfile,
        packages: packages.length,
        vulnerable: packages
          .map((pkg) => {
            const hit = byKey.get(`${pkg.ecosystem}:${pkg.name}@${pkg.version}`);
            return hit ? { pkg, advisories: hit.advisories } : null;
          })
          .filter((hit): hit is VulnerablePackage => hit !== null)
          .sort((a, b) => Number(b.pkg.direct) - Number(a.pkg.direct)),
      };
    }),
  };
}

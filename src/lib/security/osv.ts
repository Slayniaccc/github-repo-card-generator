import type { PinnedPackage } from '../../shared/security/lockfiles';

/**
 * Known vulnerabilities from OSV (osv.dev), Google's open advisory database.
 * Only package names and versions are sent: never a token, repo name or file.
 */
export const OSV_ROOT = 'https://api.osv.dev/v1';
const BATCH = 500;
const MAX_DETAILS = 40;

export interface Advisory {
  id: string;
  summary: string;
  severity: 'critical' | 'high' | 'moderate' | 'low' | 'unknown';
  fixedIn: string | null;
  url: string;
}

export interface VulnerablePackage {
  pkg: PinnedPackage;
  advisories: Advisory[];
}

interface OsvVuln {
  id: string;
  summary?: string;
  details?: string;
  aliases?: string[];
  database_specific?: { severity?: string };
  affected?: { package?: { name?: string; ecosystem?: string }; ranges?: { events?: { fixed?: string }[] }[] }[];
}

const SEVERITIES = ['critical', 'high', 'moderate', 'low'] as const;

export function toAdvisory(vuln: OsvVuln, pkg: PinnedPackage): Advisory {
  const raw = vuln.database_specific?.severity?.toLowerCase();
  const severity = raw === 'medium' ? 'moderate' : (SEVERITIES.find((level) => level === raw) ?? 'unknown');
  const fixes = (vuln.affected ?? [])
    .filter((affected) => affected.package?.name?.toLowerCase() === pkg.name.toLowerCase())
    .flatMap((affected) => affected.ranges ?? [])
    .flatMap((range) => range.events ?? [])
    .map((event) => event.fixed)
    .filter((fixed): fixed is string => Boolean(fixed));
  const id = vuln.aliases?.find((alias) => alias.startsWith('GHSA-')) ?? vuln.id;
  return {
    id,
    summary: vuln.summary ?? vuln.details?.split('\n')[0] ?? 'No summary given.',
    severity,
    fixedIn: fixes[0] ?? null,
    url: `https://osv.dev/vulnerability/${encodeURIComponent(vuln.id)}`,
  };
}

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${OSV_ROOT}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(`OSV answered ${response.status}.`);
  return (await response.json()) as T;
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${OSV_ROOT}${path}`, { signal });
  if (!response.ok) throw new Error(`OSV answered ${response.status}.`);
  return (await response.json()) as T;
}

export async function checkPackages(packages: PinnedPackage[], signal?: AbortSignal): Promise<VulnerablePackage[]> {
  const hits: { pkg: PinnedPackage; ids: string[] }[] = [];
  for (let start = 0; start < packages.length; start += BATCH) {
    const chunk = packages.slice(start, start + BATCH);
    const answer = await post<{ results: { vulns?: { id: string }[] }[] }>(
      '/querybatch',
      {
        queries: chunk.map((pkg) => ({ package: { name: pkg.name, ecosystem: pkg.ecosystem }, version: pkg.version })),
      },
      signal,
    );
    answer.results.forEach((result, index) => {
      if (result.vulns?.length) hits.push({ pkg: chunk[index], ids: result.vulns.map((vuln) => vuln.id) });
    });
  }

  // Direct dependencies first: they're the ones a person can bump themselves.
  hits.sort((a, b) => Number(b.pkg.direct) - Number(a.pkg.direct));
  const details = new Map<string, OsvVuln>();
  const wanted = [...new Set(hits.flatMap((hit) => hit.ids))].slice(0, MAX_DETAILS);
  await Promise.all(
    wanted.map(async (id) => {
      try {
        details.set(id, await get<OsvVuln>(`/vulns/${encodeURIComponent(id)}`, signal));
      } catch {
        // A missing detail still leaves the id, which links to OSV.
      }
    }),
  );

  const rank = (advisory: Advisory) => (SEVERITIES as readonly string[]).indexOf(advisory.severity) >>> 0;
  return hits.map(({ pkg, ids }) => ({
    pkg,
    advisories: ids.map((id) => toAdvisory(details.get(id) ?? { id }, pkg)).sort((a, b) => rank(a) - rank(b)),
  }));
}

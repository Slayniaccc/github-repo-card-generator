import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkPackages, toAdvisory } from './osv';

const react = { ecosystem: 'npm' as const, name: 'react', version: '1.0.0', direct: true };
const deep = { ecosystem: 'npm' as const, name: 'minimist', version: '0.0.8', direct: false };

afterEach(() => vi.unstubAllGlobals());

describe('toAdvisory', () => {
  it('prefers the GHSA id, maps severity and finds the fix', () => {
    expect(
      toAdvisory(
        {
          id: 'OSV-1',
          aliases: ['CVE-1', 'GHSA-aaaa'],
          summary: 'Bad thing',
          database_specific: { severity: 'MEDIUM' },
          affected: [
            { package: { name: 'react' }, ranges: [{ events: [{ introduced: '0' } as never, { fixed: '1.2.0' }] }] },
          ],
        },
        react,
      ),
    ).toMatchObject({ id: 'GHSA-aaaa', severity: 'moderate', fixedIn: '1.2.0', summary: 'Bad thing' });
  });
});

describe('checkPackages', () => {
  it('sends names and versions only, then reads each advisory', async () => {
    const calls: { url: string; body?: string }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body as string | undefined });
        if (url.endsWith('/querybatch')) {
          return Promise.resolve(
            Response.json({ results: [{ vulns: [{ id: 'GHSA-low' }] }, {}, { vulns: [{ id: 'GHSA-x' }] }] }),
          );
        }
        const id = url.split('/').pop();
        return Promise.resolve(
          Response.json({ id, summary: id, database_specific: { severity: id === 'GHSA-x' ? 'CRITICAL' : 'LOW' } }),
        );
      }),
    );
    const safe = { ...react, name: 'safe' };
    const found = await checkPackages([deep, safe, react]);
    expect(JSON.parse(calls[0].body ?? '{}')).toEqual({
      queries: [
        { package: { name: 'minimist', ecosystem: 'npm' }, version: '0.0.8' },
        { package: { name: 'safe', ecosystem: 'npm' }, version: '1.0.0' },
        { package: { name: 'react', ecosystem: 'npm' }, version: '1.0.0' },
      ],
    });
    expect(found.map((hit) => [hit.pkg.name, hit.advisories[0].severity])).toEqual([
      ['react', 'critical'],
      ['minimist', 'low'],
    ]);
  });
});

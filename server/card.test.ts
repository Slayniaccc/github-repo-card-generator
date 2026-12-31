import { beforeEach, describe, expect, it } from 'vitest';
import { clearRatings, handleCard, type CardDeps } from './card';

const now = new Date('2026-12-30T12:00:00Z');
const repo = (name: string, extra: Record<string, unknown> = {}) => ({
  id: name.length,
  name,
  full_name: `octo/${name}`,
  description: `About ${name}`,
  topics: ['demo'],
  pushed_at: '2026-12-20T00:00:00Z',
  homepage: null,
  has_pages: false,
  stargazers_count: 3,
  forks_count: 0,
  archived: false,
  fork: false,
  license: { key: 'mit' },
  language: 'TypeScript',
  default_branch: 'main',
  html_url: `https://github.com/octo/${name}`,
  ...extra,
});

function routes(requests: string[]): CardDeps['fetch'] {
  const json = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));
  return (input) => {
    requests.push(input);
    const path = input.replace('https://api.github.com', '');
    if (path === '/users/octo')
      return json({ login: 'octo', name: 'Octo Cat', avatar_url: 'https://evil.example/x.png' });
    if (path === '/users/ghost') return json({ message: 'Not Found' }, 404);
    if (path.startsWith('/users/octo/repos'))
      return json([repo('api'), repo('old-fork', { fork: true }), repo('octo')]);
    if (path.includes('/git/trees/')) {
      return json({
        truncated: false,
        tree: [
          { path: 'README.md', size: 900 },
          { path: 'src/a.test.ts', size: 10 },
        ],
      });
    }
    if (path.endsWith('/languages')) return json({ TypeScript: 1000 });
    if (path.endsWith('/stats/participation')) return json({ owner: Array<number>(52).fill(2) });
    return json({ message: 'Not Found' }, 404);
  };
}

describe('handleCard', () => {
  beforeEach(clearRatings);

  it('rates the profile and draws the player card', async () => {
    const requests: string[] = [];
    const result = await handleCard(new URL('https://x.dev/api/card?user=octo&kit=paper'), {
      fetch: routes(requests),
      token: 't',
      now: () => now,
    });
    expect(result.headers['Content-Type']).toBe('image/svg+xml; charset=utf-8');
    expect(result.headers['Cache-Control']).toContain('s-maxage=21600');
    expect(result.body).toContain('Scouted player card for octo');
    // Forks and the profile README repo aren't rated; the avatar host isn't GitHub's, so it isn't fetched.
    expect(requests.some((url) => url.includes('old-fork'))).toBe(false);
    expect(requests.some((url) => url.includes('/repos/octo/octo/'))).toBe(false);
    expect(requests.some((url) => url.includes('evil.example'))).toBe(false);
  });

  it('draws a repo card and reuses the warm rating', async () => {
    const requests: string[] = [];
    const deps = { fetch: routes(requests), token: 't', now: () => now };
    await handleCard(new URL('https://x.dev/api/card?user=octo'), deps);
    const before = requests.length;
    const result = await handleCard(new URL('https://x.dev/api/card?user=octo&repo=API&checks=0'), deps);
    expect(requests.length).toBe(before);
    expect(result.body).toContain('Scouted card for octo/api');
    expect(result.body).toContain('About api');
  });

  it('answers with a short-lived error card for bad input and unknown users', async () => {
    const deps = { fetch: routes([]), token: 't', now: () => now };
    const bad = await handleCard(new URL('https://x.dev/api/card?user=<script>'), deps);
    expect(bad.body).toContain('Add ?user=');
    expect(bad.headers['Cache-Control']).toContain('max-age=300');
    const missing = await handleCard(new URL('https://x.dev/api/card?user=ghost'), deps);
    expect(missing.body).toContain('No GitHub user called ghost');
    const noRepo = await handleCard(new URL('https://x.dev/api/card?user=octo&repo=nope'), deps);
    expect(noRepo.body).toContain('No repo called nope');
  });
});

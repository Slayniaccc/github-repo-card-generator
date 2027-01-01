import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../api/cache';
import { openFilePullRequest, toBase64 } from './pullRequest';

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(async () => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  await clearCache();
});
afterEach(() => vi.unstubAllGlobals());

const input = {
  owner: 'me',
  repo: 'app',
  base: 'main',
  branch: 'scouted/add-licence',
  file: { path: 'LICENSE', content: 'MIT — ©' },
  title: 'Add MIT licence',
  body: 'Body',
};

function calls() {
  return fetchMock.mock.calls.map(
    ([url, init]) => `${init?.method ?? 'GET'} ${(url as string).replace('https://api.github.com', '')}`,
  );
}

describe('toBase64', () => {
  it('encodes text outside Latin-1', () => {
    expect(new TextDecoder().decode(Uint8Array.from(atob(toBase64('MIT — ©')), (c) => c.charCodeAt(0)))).toBe(
      'MIT — ©',
    );
  });
});

describe('openFilePullRequest', () => {
  it('branches from the base, adds the file and opens the pull request', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ object: { sha: 'abc' } }))
      .mockResolvedValueOnce(json({}, 201))
      .mockResolvedValueOnce(json({}, 201))
      .mockResolvedValueOnce(json({ html_url: 'https://github.com/me/app/pull/3', number: 3 }, 201));
    const pr = await openFilePullRequest(input);
    expect(pr.number).toBe(3);
    expect(calls()).toEqual([
      'GET /repos/me/app/git/ref/heads/main',
      'POST /repos/me/app/git/refs',
      'PUT /repos/me/app/contents/LICENSE',
      'POST /repos/me/app/pulls',
    ]);
    const put = JSON.parse(fetchMock.mock.calls[2][1]?.body as string) as { branch: string; content: string };
    expect(put.branch).toBe('scouted/add-licence');
  });

  it('uses a numbered branch when the first one exists', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ object: { sha: 'abc' } }))
      .mockResolvedValueOnce(json({ message: 'Reference already exists' }, 422))
      .mockResolvedValueOnce(json({}, 201))
      .mockResolvedValueOnce(json({}, 201))
      .mockResolvedValueOnce(json({ html_url: 'u', number: 4 }, 201));
    await openFilePullRequest(input);
    const ref = JSON.parse(fetchMock.mock.calls[2][1]?.body as string) as { ref: string };
    expect(ref.ref).toBe('refs/heads/scouted/add-licence-2');
  });

  it('explains missing permissions', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ object: { sha: 'abc' } }))
      .mockResolvedValueOnce(json({ message: 'no' }, 403));
    await expect(openFilePullRequest(input)).rejects.toThrow(/Contents and Pull requests write access/);
  });
});

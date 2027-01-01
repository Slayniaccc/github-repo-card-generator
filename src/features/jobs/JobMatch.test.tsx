import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearCache } from '../../lib/api/cache';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import { makeRepo } from '../../test/fixtures';
import { JobMatch } from './JobMatch';

const result = {
  repos: [{ name: 'app', checks: { tests: true, ci: true }, signals: { rootFiles: ['package.json'] } }],
  languagesByRepo: { app: { TypeScript: 100 } },
} as unknown as ScoutingResult;
const fetchMock = vi.fn<typeof fetch>();

function show() {
  render(
    <StrictMode>
      <JobMatch
        initialAd="You will write TypeScript and React every day."
        login="octocat"
        onOpenEvidence={() => undefined}
        repos={[makeRepo({ name: 'app' })]}
        result={result}
      />
    </StrictMode>,
  );
}

beforeEach(async () => {
  vi.stubGlobal('fetch', fetchMock);
  await clearCache();
});
afterEach(() => vi.unstubAllGlobals());

it('matches the ad from the first screen', async () => {
  fetchMock.mockImplementation((_, init) =>
    init?.signal?.aborted
      ? Promise.reject(new DOMException('Aborted', 'AbortError'))
      : Promise.resolve(new Response(JSON.stringify({ dependencies: { react: '19' } }))),
  );
  show();
  expect(await screen.findByText('2/2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Match' })).toBeEnabled();
});

it('says so when GitHub’s limit runs out, instead of listing gaps', async () => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0' } })),
  );
  show();
  expect(await screen.findByText(/used all your GitHub requests/)).toBeInTheDocument();
  expect(screen.queryByText('Not shown')).not.toBeInTheDocument();
});

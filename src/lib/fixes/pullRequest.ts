import type { FileChange } from '../../shared/fixes/plan';
import { githubFetch } from '../api/client';
import { GitHubError } from '../api/errors';

interface Ref {
  object: { sha: string };
}
interface PullRequest {
  html_url: string;
  number: number;
}

export interface PullRequestInput {
  owner: string;
  repo: string;
  base: string;
  branch: string;
  file: FileChange;
  title: string;
  body: string;
}

/** Base64 for any text, including characters outside Latin-1. */
export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

const PERMISSION_HELP =
  'Your token can’t write to this repo. Give it Contents and Pull requests write access for this repo, then try again.';

/**
 * Opens a pull request that adds one file on a new branch. Never touches the default branch:
 * the owner reviews and merges it on GitHub.
 */
export async function openFilePullRequest(input: PullRequestInput): Promise<PullRequest> {
  const repoPath = `/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repo)}`;
  try {
    const base = await githubFetch<Ref>(`${repoPath}/git/ref/heads/${encodeURIComponent(input.base)}`, {
      noCache: true,
    });

    let branch = input.branch;
    for (let attempt = 1; ; attempt += 1) {
      try {
        await githubFetch(`${repoPath}/git/refs`, {
          method: 'POST',
          body: { ref: `refs/heads/${branch}`, sha: base.object.sha },
        });
        break;
      } catch (reason) {
        // 422: the branch already exists, maybe from an earlier attempt. Try a numbered one.
        if (reason instanceof GitHubError && reason.status === 422 && attempt < 5) {
          branch = `${input.branch}-${attempt + 1}`;
          continue;
        }
        throw reason;
      }
    }

    await githubFetch(`${repoPath}/contents/${input.file.path.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'PUT',
      body: { message: input.title, content: toBase64(input.file.content), branch },
    });

    return await githubFetch<PullRequest>(`${repoPath}/pulls`, {
      method: 'POST',
      body: { title: input.title, head: branch, base: input.base, body: input.body },
    });
  } catch (reason) {
    if (reason instanceof GitHubError && (reason.kind === 'forbidden' || reason.kind === 'not-found')) {
      throw new GitHubError('forbidden', PERMISSION_HELP, { status: reason.status });
    }
    throw reason;
  }
}

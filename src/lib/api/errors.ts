export type GitHubErrorKind = 'not-found' | 'rate-limited' | 'unauthorized' | 'forbidden' | 'network' | 'server';

export class GitHubError extends Error {
  readonly kind: GitHubErrorKind;
  readonly status?: number;
  /** When the caller may try again, as a Unix time in milliseconds. */
  readonly retryAt?: number;

  constructor(kind: GitHubErrorKind, message: string, options: { status?: number; retryAt?: number } = {}) {
    super(message);
    this.name = 'GitHubError';
    this.kind = kind;
    this.status = options.status;
    this.retryAt = options.retryAt;
  }
}

export function formatClock(time: number): string {
  return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Turns a failed response into a typed error. `notFound` is the caller's own wording for a 404. */
export function errorFromResponse(response: Response, notFound: string, now = Date.now()): GitHubError {
  const { status, headers } = response;
  const remaining = headers.get('x-ratelimit-remaining');
  const reset = Number(headers.get('x-ratelimit-reset'));
  const retryAfter = Number(headers.get('retry-after'));

  if (status === 404) return new GitHubError('not-found', notFound, { status });
  if (status === 401) {
    return new GitHubError('unauthorized', 'GitHub rejected your token. It has been removed; add a new one.', {
      status,
    });
  }
  if ((status === 403 || status === 429) && retryAfter > 0) {
    const retryAt = now + retryAfter * 1000;
    return new GitHubError('rate-limited', `GitHub asked us to slow down. Try again at ${formatClock(retryAt)}.`, {
      status,
      retryAt,
    });
  }
  if ((status === 403 || status === 429) && remaining === '0') {
    const retryAt = reset > 0 ? reset * 1000 : now + 60_000;
    return new GitHubError(
      'rate-limited',
      `You've used all your GitHub requests for now. They reset at ${formatClock(retryAt)}, or add a token for 5,000 an hour.`,
      { status, retryAt },
    );
  }
  if (status === 403) return new GitHubError('forbidden', 'GitHub refused this request.', { status });
  return new GitHubError('server', `GitHub answered with an error (HTTP ${status}). Try again in a moment.`, {
    status,
  });
}

export function isAbortError(reason: unknown): boolean {
  return reason instanceof Error && reason.name === 'AbortError';
}

export function errorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

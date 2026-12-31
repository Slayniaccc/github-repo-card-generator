/** A small GitHub client for the embed server. Uses the server's own token, never a visitor's. */
export class UpstreamError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface GitHub {
  get<T>(path: string): Promise<{ status: number; data: T }>;
}

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export function createGitHub(fetchImpl: Fetch, token: string | undefined): GitHub {
  return {
    async get<T>(path: string) {
      const response = await fetchImpl(`https://api.github.com${path}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'scouted-card',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (response.status === 202) return { status: 202, data: {} as T };
      if (!response.ok) {
        const remaining = response.headers.get('x-ratelimit-remaining');
        if ((response.status === 403 || response.status === 429) && remaining === '0') {
          throw new UpstreamError(429, 'GitHub rate limit reached. Try again later.');
        }
        throw new UpstreamError(
          response.status,
          response.status === 404 ? 'Not found' : `GitHub answered ${response.status}`,
        );
      }
      return { status: response.status, data: (await response.json()) as T };
    },
  };
}

import font from '@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2';
import { handleCard } from './card';

/** The Node request and response, only as much as this handler uses. */
interface NodeRequest {
  url?: string;
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}
interface NodeResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
}

declare const process: { env: Record<string, string | undefined> };

export default async function handler(request: NodeRequest, response: NodeResponse): Promise<void> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.statusCode = 405;
    response.setHeader('Allow', 'GET, HEAD');
    response.end();
    return;
  }
  const url = new URL(request.url ?? '/', 'http://localhost');
  const result = await handleCard(url, {
    fetch: (input, init) => fetch(input, init),
    token: process.env.GITHUB_TOKEN,
    now: () => new Date(),
    font,
  });
  response.statusCode = result.status;
  for (const [name, value] of Object.entries(result.headers)) response.setHeader(name, value);
  response.end(request.method === 'HEAD' ? undefined : result.body);
}

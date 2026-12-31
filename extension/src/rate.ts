import { createGitHub, UpstreamError, type Fetch } from '../../src/shared/rating/github';
import { fetchProfile, scoutRecent } from '../../src/shared/rating/scout';
import { languageCode, topLanguage } from '../../src/shared/scouting';
import type { ScoutReply, ScoutSummary } from './messages';

export const CACHE_MS = 6 * 60 * 60 * 1000;
const LOGIN = /^[a-zA-Z\d](?:[a-zA-Z\d]|-(?=[a-zA-Z\d])){0,38}$/;

export interface CacheStore {
  get(key: string): Promise<ScoutSummary | undefined>;
  set(key: string, value: ScoutSummary): Promise<void>;
}

/** Rates a login, from the cache when the rating is under six hours old. */
export async function rate(
  login: string,
  options: { fetch: Fetch; token: string; cache: CacheStore; now: Date; fresh?: boolean },
): Promise<ScoutReply> {
  if (!LOGIN.test(login)) return { ok: false, error: 'Not a GitHub username.' };
  const key = `rating:${login.toLowerCase()}`;
  if (!options.fresh) {
    const cached = await options.cache.get(key);
    if (cached && options.now.getTime() - new Date(cached.ratedAt).getTime() < CACHE_MS) {
      return { ok: true, data: cached, cached: true };
    }
  }
  try {
    const github = createGitHub(options.fetch, options.token || undefined);
    const profile = await fetchProfile(github, login);
    const result = await scoutRecent(github, profile, options.now);
    const data: ScoutSummary = {
      login: profile.user.login,
      overall: result.overall,
      attributes: result.attributes,
      position: languageCode(topLanguage(result.languageBytes)),
      summary: result.summary,
      rated: result.rated,
      eligible: result.eligible,
      ratedAt: result.ratedAt,
    };
    await options.cache.set(key, data);
    return { ok: true, data, cached: false };
  } catch (reason) {
    if (reason instanceof UpstreamError) {
      if (reason.status === 429) {
        return {
          ok: false,
          error: options.token
            ? 'GitHub’s rate limit is used up. Try again in a while.'
            : 'GitHub’s rate limit is used up. Add a token in the extension’s options for more.',
        };
      }
      if (reason.status === 401) return { ok: false, error: 'GitHub didn’t accept the token in the options.' };
      if (reason.status === 404) return { ok: false, error: 'GitHub couldn’t find this user.' };
    }
    return { ok: false, error: 'Couldn’t reach GitHub. Try again.' };
  }
}

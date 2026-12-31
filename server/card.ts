import { KITS, playerCardLayout, repoCardLayout, type KitKey } from '../src/shared/card/layout';
import { errorSvg, estimateMeasure, renderSvg } from '../src/shared/card/svg';
import { LANGUAGE_COLORS } from '../src/shared/languages';
import { initialsFor, languageCode, topLanguage, type ScoutingResult } from '../src/shared/scouting';
import { createGitHub, UpstreamError, type Fetch } from '../src/shared/rating/github';
import { fetchProfile, scoutRecent, type Profile } from '../src/shared/rating/scout';

/**
 * GET /api/card?user=<login>[&repo=<name>][&kit=pitch|floodlight|paper|away]
 *   [&face=0][&position=0][&checks=0][&description=0]
 * Returns the player card, or the repo card when `repo` is given, as an SVG.
 */
export interface CardDeps {
  fetch: Fetch;
  token: string | undefined;
  now: () => Date;
  /** Base64 woff2 of Barlow Condensed 500, embedded so numbers render inside <img>. */
  font?: string;
  retryDelayMs?: number;
}

export interface CardResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

const USERNAME = /^[a-zA-Z\d](?:[a-zA-Z\d]|-(?=[a-zA-Z\d])){0,38}$/;
const REPO_NAME = /^[\w.-]{1,100}$/;
const CARD_CACHE = 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400';
const ERROR_CACHE = 'public, max-age=300, s-maxage=300';

// Warm instances keep a rating for ten minutes, so a busy README doesn't re-rate every request.
const RATINGS = new Map<string, { at: number; profile: Profile; result: ScoutingResult }>();
const RATING_TTL = 10 * 60 * 1000;

function svgResponse(body: string, cache: string, status = 200): CardResponse {
  return {
    status,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': cache,
      // The SVG only ever holds our own markup; this stops it running anything if opened directly.
      'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:",
      'X-Content-Type-Options': 'nosniff',
    },
    body,
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

async function avatarDataUri(fetchImpl: Fetch, url: string): Promise<string | undefined> {
  try {
    const avatar = new URL(url);
    if (avatar.hostname !== 'avatars.githubusercontent.com') return undefined;
    avatar.searchParams.set('s', '160');
    const response = await fetchImpl(avatar.toString());
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !/^image\/(png|jpeg|gif|webp)$/.test(type)) return undefined;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length > 200_000) return undefined;
    return `data:${type};base64,${bytesToBase64(bytes)}`;
  } catch {
    return undefined;
  }
}

const flag = (params: URLSearchParams, name: string) => params.get(name) !== '0' && params.get(name) !== 'false';

export async function handleCard(url: URL, deps: CardDeps): Promise<CardResponse> {
  const params = url.searchParams;
  const login = params.get('user') ?? '';
  const repoName = params.get('repo');
  const kitParam = params.get('kit') ?? 'pitch';
  const kit: KitKey = kitParam in KITS ? (kitParam as KitKey) : 'pitch';

  if (!USERNAME.test(login)) return svgResponse(errorSvg('Add ?user=<GitHub username>'), ERROR_CACHE);
  if (repoName !== null && !REPO_NAME.test(repoName))
    return svgResponse(errorSvg('That repo name isn’t valid'), ERROR_CACHE);

  const now = deps.now();
  try {
    const key = login.toLowerCase();
    let cached = RATINGS.get(key);
    if (!cached || now.getTime() - cached.at > RATING_TTL) {
      const github = createGitHub(deps.fetch, deps.token, 'scouted-card');
      const profile = await fetchProfile(github, login);
      const result = await scoutRecent(github, profile, now, deps.retryDelayMs);
      cached = { at: now.getTime(), profile, result };
      RATINGS.set(key, cached);
    }
    const { profile, result } = cached;
    const fontDataUri = deps.font ? `data:font/woff2;base64,${deps.font}` : undefined;

    if (repoName !== null) {
      const repo = profile.repos.find((candidate) => candidate.name.toLowerCase() === repoName.toLowerCase());
      const score = result.repos.find((candidate) => candidate.name.toLowerCase() === repoName.toLowerCase());
      if (!repo) return svgResponse(errorSvg(`No repo called ${repoName}`), ERROR_CACHE);
      if (!score) return svgResponse(errorSvg(`${repo.name} isn’t among the rated repos`), ERROR_CACHE);
      const layout = repoCardLayout(
        {
          owner: profile.user.login,
          name: repo.name,
          description: repo.description,
          score: score.score,
          language: repo.language,
          languageColor: LANGUAGE_COLORS[repo.language ?? ''] ?? LANGUAGE_COLORS.default,
          stars: repo.stargazers_count,
          checks: score.checks,
          pushed: `Pushed ${new Date(repo.pushed_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`,
        },
        { kit, showChecks: flag(params, 'checks'), showDescription: flag(params, 'description') },
        estimateMeasure,
      );
      return svgResponse(renderSvg(layout, { fontDataUri }), CARD_CACHE);
    }

    const showFace = flag(params, 'face');
    const layout = playerCardLayout(
      {
        login: profile.user.login,
        initials: initialsFor(profile.user.name, profile.user.login),
        overall: result.overall,
        position: languageCode(topLanguage(result.languageBytes)),
        attributes: result.attributes,
        ratedOn: now.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
      },
      { kit, showPosition: flag(params, 'position'), showFace },
      estimateMeasure,
    );
    const avatar = showFace ? await avatarDataUri(deps.fetch, profile.user.avatar_url) : undefined;
    return svgResponse(renderSvg(layout, { fontDataUri, avatarDataUri: avatar }), CARD_CACHE);
  } catch (reason) {
    if (reason instanceof UpstreamError) {
      const message = reason.status === 404 ? `No GitHub user called ${login}` : reason.message;
      return svgResponse(errorSvg(message), ERROR_CACHE);
    }
    return svgResponse(errorSvg('Something went wrong. Try again later.'), ERROR_CACHE);
  }
}

/** For tests: forget warm ratings. */
export function clearRatings(): void {
  RATINGS.clear();
}

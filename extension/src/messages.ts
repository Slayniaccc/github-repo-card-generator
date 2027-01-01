import type { Attributes } from '../../src/shared/scouting';

/** What the content script asks for and what the background worker answers. */
export interface ScoutRequest {
  type: 'scout';
  login: string;
  /** Skip the cache, from the badge's refresh button. */
  fresh?: boolean;
}

export interface ScoutSummary {
  login: string;
  overall: number;
  attributes: Attributes;
  position: string | null;
  summary: string;
  rated: number;
  eligible: number;
  ratedAt: string;
}

export type ScoutReply = { ok: true; data: ScoutSummary; cached: boolean } | { ok: false; error: string };

export interface Settings {
  token: string;
  appUrl: string;
}

export const DEFAULT_SETTINGS: Settings = {
  token: '',
  appUrl: 'https://slayniaccc.github.io/github-repo-card-generator/',
};

/** Reads settings with a fallback per field. */
export function parseSettings(value: unknown): Settings {
  const record = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const appUrl =
    typeof record.appUrl === 'string' && /^https:\/\//.test(record.appUrl) ? record.appUrl : DEFAULT_SETTINGS.appUrl;
  return { token: typeof record.token === 'string' ? record.token.trim() : '', appUrl };
}

/** The app's address for a profile's full report. */
export function reportUrl(appUrl: string, login: string): string {
  const url = new URL(appUrl);
  url.search = '';
  url.searchParams.set('user', login);
  return url.toString();
}

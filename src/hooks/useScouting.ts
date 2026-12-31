import { useEffect, useState } from 'react';
import { errorMessage, isAbortError } from '../lib/api/errors';
import type { RepoFilter } from '../lib/repos';
import { scoutProfile, type ScoutingResult } from '../lib/scouting/fetchScouting';
import type { ProfileBundle } from '../types';
import { useToken } from './useApi';

export type ScoutingState =
  | { status: 'idle' }
  | { status: 'loading'; done: number; total: number }
  | { status: 'ready'; result: ScoutingResult }
  | { status: 'error'; message: string };

/** Rates the loaded profile. Re-runs when the profile, the fork and archive filter or the token changes. */
export function useScouting(profile: ProfileBundle | null, filter: RepoFilter, attempt = 0): ScoutingState {
  const token = useToken();
  const [state, setState] = useState<ScoutingState>({ status: 'idle' });

  useEffect(() => {
    if (!profile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clears the rating when the profile goes away
      setState({ status: 'idle' });
      return;
    }
    const controller = new AbortController();
    setState({ status: 'loading', done: 0, total: 0 });
    scoutProfile(profile.user.login, profile.repos, {
      ...filter,
      signal: controller.signal,
      onProgress: (done, total) => {
        if (!controller.signal.aborted) setState({ status: 'loading', done, total });
      },
    })
      .then((result) => {
        if (!controller.signal.aborted) setState({ status: 'ready', result });
      })
      .catch((reason: unknown) => {
        if (isAbortError(reason) || controller.signal.aborted) return;
        setState({ status: 'error', message: errorMessage(reason, 'Could not rate this profile.') });
      });
    return () => controller.abort();
  }, [profile, filter, token, attempt]);

  return state;
}

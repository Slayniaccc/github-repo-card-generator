import { ErrorMessage } from '../../components/ErrorMessage';
import type { ScoutingState } from '../../hooks/useScouting';
import type { GitHubUser } from '../../types';
import { PlayerCard } from './PlayerCard';

interface PlayerPanelProps {
  user: GitHubUser;
  state: ScoutingState;
  onRetry: () => void;
  onMakeCard: () => void;
}

/** The player card, or the card-shaped space it fills while the repos are checked. */
export function PlayerPanel({ user, state, onRetry, onMakeCard }: PlayerPanelProps) {
  if (state.status === 'idle') return null;
  if (state.status === 'error') return <ErrorMessage onRetry={onRetry}>{state.message}</ErrorMessage>;
  if (state.status === 'loading') {
    return (
      <div aria-busy="true" aria-label="Scouting" className="player-placeholder">
        <p aria-live="polite" className="text-sm">
          {state.total ? `Checking repos: ${state.done} of ${state.total}` : `Scouting ${user.login}`}
        </p>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-[rgb(255_255_255/12%)]">
          <div
            className="h-full bg-[var(--chalk)] transition-transform duration-300"
            style={{
              transform: `scaleX(${state.total ? state.done / state.total : 0.04})`,
              transformOrigin: 'left',
            }}
          />
        </div>
      </div>
    );
  }
  return <PlayerCard onMakeCard={onMakeCard} result={state.result} user={user} />;
}

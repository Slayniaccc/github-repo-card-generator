import { ErrorMessage } from '../../components/ErrorMessage';
import type { ScoutingState } from '../../hooks/useScouting';
import type { GitHubUser } from '../../types';
import { PlayerCard } from './PlayerCard';
import { ScoutingReport } from './ScoutingReport';

interface ScoutingSectionProps {
  user: GitHubUser;
  state: ScoutingState;
  onRetry: () => void;
  onMakeCard: () => void;
  onEvidence?: () => void;
}

export function ScoutingSection({ user, state, onRetry, onMakeCard, onEvidence }: ScoutingSectionProps) {
  if (state.status === 'idle') return null;
  if (state.status === 'error') {
    return (
      <div className="mb-6">
        <ErrorMessage onRetry={onRetry}>{state.message}</ErrorMessage>
      </div>
    );
  }
  if (state.status === 'loading') {
    return (
      <section aria-busy="true" aria-label="Scouting" className="mb-6 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="skeleton h-[420px] rounded-2xl" />
        <div className="card p-6">
          <p aria-live="polite" className="text-app">
            {state.total ? `Checking ${user.login}’s repos: ${state.done} of ${state.total}` : `Scouting ${user.login}`}
          </p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-soft">
            <div
              className="h-full bg-accent transition-[width]"
              style={{ width: state.total ? `${(state.done / state.total) * 100}%` : '4%' }}
            />
          </div>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Scouting" className="mb-6 grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <PlayerCard onMakeCard={onMakeCard} result={state.result} user={user} />
      <ScoutingReport onEvidence={onEvidence} result={state.result} />
    </section>
  );
}

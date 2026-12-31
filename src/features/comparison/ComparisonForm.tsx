import { ArrowsLeftRight, LinkSimple, SpinnerGap } from '@phosphor-icons/react';
import type { FormEvent } from 'react';
import { ErrorMessage } from '../../components/ErrorMessage';
import { useToast } from '../../components/Toaster';
import { compareUrl } from '../../lib/compareUrl';
import { ProfileComparison } from './ProfileComparison';
import type { ComparisonBundle } from '../../types';

interface ComparisonFormProps {
  names: [string, string];
  onNamesChange: (names: [string, string]) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  error: string | null;
  loading: boolean;
  profiles: [ComparisonBundle, ComparisonBundle] | null;
}

export function ComparisonForm({ names, onNamesChange, onSubmit, error, loading, profiles }: ComparisonFormProps) {
  const toast = useToast();

  async function copyLink(logins: [string, string]) {
    try {
      await navigator.clipboard.writeText(compareUrl(logins));
      toast('Comparison link copied');
    } catch {
      toast('Your browser blocked copying. The address bar has the same link.', 'error');
    }
  }

  return (
    <section className="mb-6" aria-label="Compare profiles">
      <form className="flex flex-wrap items-center justify-center gap-3" onSubmit={onSubmit}>
        {names.map((value, index) => {
          const inputId = index === 0 ? 'compareUsernameA' : 'compareUsernameB';
          const label = index === 0 ? 'First GitHub username' : 'Second GitHub username';

          return (
            <div
              className="min-w-44 flex-1 rounded-full border-2 border-line bg-surface px-4 transition focus-within:border-accent sm:max-w-xs"
              key={inputId}
            >
              <label className="sr-only" htmlFor={inputId}>
                {label}
              </label>
              <input
                autoComplete="username"
                className="w-full bg-transparent py-3 text-sm text-app outline-none placeholder:text-muted"
                id={inputId}
                onChange={(event) => {
                  const nextNames = [...names] as [string, string];
                  nextNames[index] = event.target.value;
                  onNamesChange(nextNames);
                }}
                placeholder={index === 0 ? 'First username...' : 'Second username...'}
                value={value}
              />
            </div>
          );
        })}
        <button className="button button-primary" disabled={loading} type="submit">
          {loading ? <SpinnerGap className="animate-spin" size={18} /> : <ArrowsLeftRight size={18} />}
          Compare
        </button>
      </form>

      {error && (
        <div className="mt-4">
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      )}
      {loading && <div className="mt-4 text-center text-sm text-muted">Loading comparison...</div>}
      {profiles && (
        <>
          <div className="mt-4 text-center">
            <button
              className="button button-secondary"
              onClick={() => void copyLink([profiles[0].user.login, profiles[1].user.login])}
              type="button"
            >
              <LinkSimple size={18} /> Copy comparison link
            </button>
          </div>
          <ProfileComparison profiles={profiles} />
        </>
      )}
    </section>
  );
}

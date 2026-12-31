import { ArrowsLeftRight } from '@phosphor-icons/react';
import { useEffect, useMemo, useState } from 'react';
import { ApiFooter, OfflineBanner } from './components/ApiFooter';
import { ErrorMessage } from './components/ErrorMessage';
import { Header } from './components/Header';
import { useToast } from './components/Toaster';
import { ActivityPanel } from './features/activity/ActivityPanel';
import { ComparisonForm } from './features/comparison/ComparisonForm';
import { ProfileCard } from './features/profile/ProfileCard';
import { ProfileSkeleton } from './features/profile/ProfileSkeleton';
import { RecentSearches } from './features/profile/RecentSearches';
import { SearchForm } from './features/profile/SearchForm';
import { RepositoryAnalysis } from './features/repositories/RepositoryAnalysis';
import { RepositoryList } from './features/repositories/RepositoryList';
import { CardStudio, type CardSubject } from './features/card/CardStudio';
import { EvidencePage } from './features/evidence/EvidencePage';
import { FixPlan } from './features/fixes/FixPlan';
import { RatingHistory } from './features/history/RatingHistory';
import { SecurityCheck } from './features/security/SecurityCheck';
import { JobMatch } from './features/jobs/JobMatch';
import { ScoutingSection } from './features/scouting/ScoutingSection';
import { useActivity } from './hooks/useActivity';
import { useComparison } from './hooks/useComparison';
import { useProfileSearch } from './hooks/useProfileSearch';
import { useRepoFilter } from './hooks/useRepoFilter';
import { useScouting } from './hooks/useScouting';
import { useSuggestions } from './hooks/useSuggestions';
import { useTheme } from './hooks/useTheme';
import { readView, setViewInUrl, type View } from './lib/evidence/url';
import { exportData, shareProfile } from './lib/export';
import { countHidden, filterRepos } from './lib/repos';
import type { ProfileBundle } from './types';

function App() {
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const { activity, visible: activityVisible, toggle: toggleActivity, reset: resetActivity } = useActivity();
  const { username, setUsername, profile, loading, error, showError, search, recent } = useProfileSearch(resetActivity);
  const suggestions = useSuggestions(username);
  const { filter, updateFilter } = useRepoFilter();
  const comparison = useComparison(filter);
  const [showCompare, setShowCompare] = useState(comparison.linked);
  const visibleRepos = useMemo(() => (profile ? filterRepos(profile.repos, filter) : []), [profile, filter]);
  const hiddenRepos = useMemo(() => countHidden(profile?.repos ?? [], filter), [profile, filter]);
  const [scoutAttempt, setScoutAttempt] = useState(0);
  const scouting = useScouting(profile, filter, scoutAttempt);
  const [cardSubject, setCardSubject] = useState<CardSubject | null>(null);
  const [view, setView] = useState<View>(readView);

  useEffect(() => {
    const onPop = () => setView(readView());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function changeView(next: View) {
    setViewInUrl(next);
    setView(next);
    window.scrollTo({ top: 0 });
  }
  const scores = useMemo(
    () =>
      scouting.status === 'ready' ? new Map(scouting.result.repos.map((score) => [score.name, score])) : undefined,
    [scouting],
  );

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const registerServiceWorker = () => {
      void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((reason: unknown) => {
        console.error('Service worker registration failed:', reason);
      });
    };

    if (document.readyState === 'complete') {
      registerServiceWorker();
      return;
    }
    window.addEventListener('load', registerServiceWorker, { once: true });
    return () => window.removeEventListener('load', registerServiceWorker);
  }, []);

  async function handleShare({ user }: ProfileBundle) {
    try {
      const result = await shareProfile(user.login);
      if (result === 'copied') toast('Profile link copied');
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      showError(
        reason instanceof Error ? `Could not share this profile: ${reason.message}` : 'Could not share this profile.',
      );
    }
  }

  function openCard(subject: CardSubject) {
    if (scouting.status !== 'ready') {
      toast('The rating is still loading. Try again in a moment.', 'info');
      return;
    }
    setCardSubject(subject);
  }

  const retryUsername = error?.retryUsername;

  if (view === 'evidence') {
    return (
      <main id="main" className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
        <OfflineBanner />
        {error && (
          <div className="mb-5">
            <ErrorMessage onRetry={retryUsername ? () => void search(retryUsername) : undefined}>
              {error.message}
            </ErrorMessage>
          </div>
        )}
        {loading && <ProfileSkeleton />}
        {profile && scouting.status === 'ready' ? (
          <EvidencePage
            onBack={() => changeView('scout')}
            repos={profile.repos}
            result={scouting.result}
            user={profile.user}
          />
        ) : (
          profile && (
            <ScoutingSection
              onMakeCard={() => undefined}
              onRetry={() => setScoutAttempt((n) => n + 1)}
              state={scouting}
              user={profile.user}
            />
          )
        )}
        {!profile && !loading && !error && (
          <button className="button button-secondary" onClick={() => changeView('scout')} type="button">
            Search for a profile
          </button>
        )}
        <ApiFooter />
      </main>
    );
  }

  return (
    <main id="main" className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
      <Header theme={theme} onToggleTheme={toggleTheme} />
      <SearchForm
        username={username}
        onUsernameChange={setUsername}
        onSearch={(value) => void search(value)}
        loading={loading}
        suggestions={suggestions}
      />
      <RecentSearches items={recent} onSelect={(value) => void search(value)} />

      <OfflineBanner />

      {error && (
        <div className="mb-5">
          <ErrorMessage onRetry={retryUsername ? () => void search(retryUsername) : undefined}>
            {error.message}
          </ErrorMessage>
        </div>
      )}

      <div className="mb-3 text-center">
        <button
          aria-expanded={showCompare}
          className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-muted transition hover:bg-soft hover:text-heading focus-visible:outline-2 focus-visible:outline-accent"
          onClick={() => {
            setShowCompare((visible) => !visible);
            if (showCompare) comparison.clear();
            else {
              window.setTimeout(() => document.getElementById('compareUsernameA')?.focus(), 0);
            }
          }}
          type="button"
        >
          <ArrowsLeftRight size={17} />
          {showCompare ? 'Hide profile comparison' : 'Compare two profiles'}
        </button>
      </div>

      {showCompare && (
        <ComparisonForm
          names={comparison.names}
          onNamesChange={comparison.setNames}
          onSubmit={(event) => {
            event.preventDefault();
            void comparison.compare();
          }}
          error={comparison.error}
          loading={comparison.loading}
          profiles={comparison.comparison}
        />
      )}

      {loading && <ProfileSkeleton />}

      {profile && (
        <>
          <ProfileCard
            profile={profile}
            onActivity={() => void toggleActivity(profile.user.login)}
            onDownloadCard={() => openCard({ kind: 'profile' })}
            onExport={() => exportData(profile)}
            onShare={() => void handleShare(profile)}
          />
          <ScoutingSection
            onEvidence={() => changeView('evidence')}
            onMakeCard={() => openCard({ kind: 'profile' })}
            onRetry={() => setScoutAttempt((n) => n + 1)}
            state={scouting}
            user={profile.user}
          />
          {scouting.status === 'ready' && (
            <FixPlan repos={profile.repos} result={scouting.result} user={profile.user} />
          )}
          {scouting.status === 'ready' && (
            <JobMatch login={profile.user.login} repos={profile.repos} result={scouting.result} />
          )}
          {scouting.status === 'ready' && (
            <RatingHistory login={profile.user.login} repos={profile.repos} result={scouting.result} />
          )}
          {scouting.status === 'ready' && (
            <SecurityCheck repos={profile.repos} result={scouting.result} user={profile.user} />
          )}
          {activityVisible && (
            <ActivityPanel events={activity?.events} error={activity?.error} loading={activity?.loading} />
          )}
          <RepositoryAnalysis
            languageBytes={scouting.status === 'ready' ? scouting.result.languageBytes : undefined}
            repos={visibleRepos}
          />
          <RepositoryList
            filter={filter}
            hidden={hiddenRepos}
            onFilterChange={updateFilter}
            repos={visibleRepos}
            resetKey={profile.user.login}
            onMakeCard={(repo) => {
              const score = scores?.get(repo.name);
              if (score) openCard({ kind: 'repo', repo, score });
            }}
            scores={scores}
          />
          {scouting.status === 'ready' && (
            <CardStudio
              onClose={() => setCardSubject(null)}
              result={scouting.result}
              subject={cardSubject}
              user={profile.user}
            />
          )}
        </>
      )}

      <ApiFooter />
    </main>
  );
}

export default App;

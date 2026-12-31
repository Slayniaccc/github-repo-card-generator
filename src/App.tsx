import { useEffect, useMemo, useState } from 'react';
import { ApiFooter, OfflineBanner } from './components/ApiFooter';
import { ErrorMessage } from './components/ErrorMessage';
import { Header } from './components/Header';
import { Tabs, type TabItem } from './components/Tabs';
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
import { PlayerPanel } from './features/scouting/ScoutingSection';
import { ScoutingReport } from './features/scouting/ScoutingReport';
import { Landing } from './features/landing/Landing';
import { useActivity } from './hooks/useActivity';
import { useComparison } from './hooks/useComparison';
import { useProfileSearch } from './hooks/useProfileSearch';
import { useRepoFilter } from './hooks/useRepoFilter';
import { useScouting } from './hooks/useScouting';
import { useSuggestions } from './hooks/useSuggestions';
import { useTheme } from './hooks/useTheme';
import { evidenceUrl, readRole, readView, setViewInUrl, type Role, type View } from './lib/evidence/url';
import { readTab, setTabInUrl, type ProfileTab } from './lib/tabUrl';
import { exportData, shareProfile } from './lib/export';
import { countHidden, filterRepos } from './lib/repos';
import type { ProfileBundle } from './types';

function App() {
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const { activity, open: openActivity, reset: resetActivity } = useActivity();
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
  const [tab, setTab] = useState<ProfileTab>(readTab);
  const [role, setRole] = useState<Role | null>(readRole);
  const [pendingAd, setPendingAd] = useState('');

  useEffect(() => {
    const onPop = () => {
      setView(readView());
      setRole(readRole());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function changeTab(next: ProfileTab) {
    setTabInUrl(next);
    setTab(next);
    if (next === 'activity' && profile) void openActivity(profile.user.login);
  }

  // A shared link straight to the activity tab loads it once the profile is in.
  const login = profile?.user.login;
  useEffect(() => {
    if (login && readTab() === 'activity') void openActivity(login);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per profile
  }, [login]);

  function toggleCompare() {
    setShowCompare((visible) => !visible);
    if (showCompare) comparison.clear();
    else window.setTimeout(() => document.getElementById('compareUsernameA')?.focus(), 0);
  }

  function changeView(next: View) {
    setViewInUrl(next);
    setView(next);
    if (next === 'scout') setRole(null);
    window.scrollTo({ top: 0 });
  }

  function openRole(next: Role) {
    if (!profile) return;
    window.history.pushState(null, '', evidenceUrl(profile.user.login, window.location.href, next));
    setRole(next);
    setView('evidence');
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
      <main id="main" className="page page-narrow">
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
            role={role}
            result={scouting.result}
            user={profile.user}
          />
        ) : (
          profile && (
            <div className="max-w-xs">
              <PlayerPanel
                onMakeCard={() => undefined}
                onRetry={() => setScoutAttempt((n) => n + 1)}
                state={scouting}
                user={profile.user}
              />
            </div>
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

  const searchForm = () => (
    <SearchForm
      compact
      loading={loading}
      onSearch={(value) => {
        setPendingAd('');
        void search(value);
      }}
      onUsernameChange={setUsername}
      suggestions={suggestions}
      username={username}
    />
  );

  const result = scouting.status === 'ready' ? scouting.result : null;
  const fixCount = result ? result.repos.filter((repo) => repo.score < 100).length : 0;
  const risky = result ? result.repos.reduce((sum, repo) => sum + repo.signals.security.risky.length, 0) : 0;
  const tabs: TabItem<ProfileTab>[] = [
    { key: 'jobs', label: 'Job match' },
    { key: 'report', label: 'Rating' },
    { key: 'fixes', label: 'Fixes', meta: result && fixCount ? String(fixCount) : undefined },
    { key: 'history', label: 'History' },
    { key: 'security', label: 'Security', meta: risky ? String(risky) : undefined },
    { key: 'repos', label: 'Repos', meta: profile ? String(visibleRepos.length) : undefined },
    { key: 'activity', label: 'Activity' },
  ];
  const activeTab = tabs.some((item) => item.key === tab) ? tab : 'report';
  const needsRating = (node: React.ReactNode) =>
    result ? node : <p className="text-sm text-muted">This appears once the rating is in.</p>;

  return (
    <>
      <Header
        comparing={showCompare}
        onToggleCompare={toggleCompare}
        onToggleTheme={toggleTheme}
        search={profile || loading ? searchForm() : undefined}
        theme={theme}
      />
      <main className="page" id="main">
        <OfflineBanner />

        {error && (
          <div className="mb-5">
            <ErrorMessage onRetry={retryUsername ? () => void search(retryUsername) : undefined}>
              {error.message}
            </ErrorMessage>
          </div>
        )}

        {showCompare && (
          <div className="mb-8">
            <ComparisonForm
              error={comparison.error}
              loading={comparison.loading}
              names={comparison.names}
              onNamesChange={comparison.setNames}
              onSubmit={(event) => {
                event.preventDefault();
                void comparison.compare();
              }}
              profiles={comparison.comparison}
            />
          </div>
        )}

        {!profile && !loading && (
          <Landing
            loading={loading}
            onSubmit={(value, ad) => {
              setPendingAd(ad);
              if (ad.trim()) changeTab('jobs');
              void search(value);
            }}
            onUsernameChange={setUsername}
            recent={<RecentSearches items={recent} onSelect={(value) => void search(value)} />}
            suggestions={suggestions}
            username={username}
          />
        )}

        {loading && !profile && <ProfileSkeleton />}

        {profile && (
          <div className="profile-layout enter">
            <aside className="profile-aside">
              <div className="aside-card">
                <PlayerPanel
                  onMakeCard={() => openCard({ kind: 'profile' })}
                  onRetry={() => setScoutAttempt((n) => n + 1)}
                  state={scouting}
                  user={profile.user}
                />
              </div>
              <ProfileCard
                onActivity={() => changeTab('activity')}
                onExport={() => exportData(profile)}
                onShare={() => void handleShare(profile)}
                profile={profile}
              />
            </aside>
            <div className="profile-main min-w-0">
              <Tabs active={activeTab} items={tabs} label={`${profile.user.login} scouting`} onChange={changeTab}>
                {activeTab === 'report' &&
                  needsRating(result && <ScoutingReport onEvidence={() => changeView('evidence')} result={result} />)}
                {activeTab === 'fixes' &&
                  needsRating(result && <FixPlan repos={profile.repos} result={result} user={profile.user} />)}
                {activeTab === 'jobs' &&
                  needsRating(
                    result && (
                      <JobMatch
                        initialAd={pendingAd}
                        key={profile.user.login}
                        login={profile.user.login}
                        onOpenEvidence={openRole}
                        repos={profile.repos}
                        result={result}
                      />
                    ),
                  )}
                {activeTab === 'history' &&
                  needsRating(
                    result && <RatingHistory login={profile.user.login} repos={profile.repos} result={result} />,
                  )}
                {activeTab === 'security' &&
                  needsRating(result && <SecurityCheck repos={profile.repos} result={result} user={profile.user} />)}
                {activeTab === 'repos' && (
                  <div className="grid gap-6">
                    <RepositoryAnalysis languageBytes={result?.languageBytes} repos={visibleRepos} />
                    <RepositoryList
                      filter={filter}
                      hidden={hiddenRepos}
                      onFilterChange={updateFilter}
                      onMakeCard={(repo) => {
                        const score = scores?.get(repo.name);
                        if (score) openCard({ kind: 'repo', repo, score });
                      }}
                      repos={visibleRepos}
                      resetKey={profile.user.login}
                      scores={scores}
                    />
                  </div>
                )}
                {activeTab === 'activity' && (
                  <ActivityPanel
                    events={activity?.events}
                    error={activity?.error}
                    loading={activity?.loading ?? !activity}
                  />
                )}
              </Tabs>
            </div>
          </div>
        )}

        {result && profile && (
          <CardStudio onClose={() => setCardSubject(null)} result={result} subject={cardSubject} user={profile.user} />
        )}

        <ApiFooter />
      </main>
    </>
  );
}

export default App;

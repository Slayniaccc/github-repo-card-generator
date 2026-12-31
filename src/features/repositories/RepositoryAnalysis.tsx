import { analyzeRepos, formatNumber } from '../../lib/format';
import { LANGUAGE_COLORS } from '../../lib/github';
import type { GitHubRepo } from '../../types';

interface RepositoryAnalysisProps {
  repos: GitHubRepo[];
  /** Bytes per language from the rated repos. When given, shares are by code size instead of repo count. */
  languageBytes?: Record<string, number>;
}

export function RepositoryAnalysis({ repos, languageBytes }: RepositoryAnalysisProps) {
  if (repos.length === 0) return null;

  const analysis = analyzeRepos(repos);
  const languages = languageBytes ?? analysis.languages;
  const topLanguage = Object.entries(languages).sort((a, b) => b[1] - a[1])[0];
  const languageTotal = Object.values(languages).reduce((sum, count) => sum + count, 0);

  return (
    <section className="card p-5 sm:p-6" aria-label="Repository analysis">
      <h2 className="section-title">Languages and totals</h2>
      <dl className="stat-row mt-4">
        <div>
          <dt>Stars</dt>
          <dd className="num">{formatNumber(analysis.totalStars)}</dd>
        </div>
        <div>
          <dt>Forks</dt>
          <dd className="num">{formatNumber(analysis.totalForks)}</dd>
        </div>
        {topLanguage && (
          <div>
            <dt>Most used</dt>
            <dd className="truncate">{topLanguage[0]}</dd>
          </div>
        )}
        {analysis.mostPopular && (
          <div>
            <dt>Most starred</dt>
            <dd className="truncate">{analysis.mostPopular.name}</dd>
          </div>
        )}
      </dl>

      {languageTotal > 0 && (
        <div className="mt-6 max-w-2xl space-y-3">
          <p className="text-sm text-muted">
            {languageBytes ? 'Share of code in rated repos' : 'Share of repos by main language'}
          </p>
          {Object.entries(languages)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, count]) => {
              const percent = Math.round((count / languageTotal) * 100);
              const color = LANGUAGE_COLORS[name] ?? LANGUAGE_COLORS.default;
              return (
                <div className="grid grid-cols-[minmax(6rem,1fr)_2fr_2.5rem] items-center gap-3 text-sm" key={name}>
                  <span className="flex items-center gap-2 text-app">
                    <i className="size-2 rounded-full" style={{ backgroundColor: color }} />
                    {name}
                  </span>
                  <div className="h-1.5 overflow-hidden rounded-full bg-soft">
                    <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
                  </div>
                  <span className="num text-right text-muted">{percent}%</span>
                </div>
              );
            })}
        </div>
      )}
    </section>
  );
}

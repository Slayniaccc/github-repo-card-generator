import { Code, GitBranch, Star, Trophy } from '@phosphor-icons/react';
import { analyzeRepos, formatNumber } from '../../lib/format';
import { LANGUAGE_COLORS } from '../../lib/github';
import type { GitHubRepo } from '../../types';
import { Stat } from '../../components/Stat';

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
    <section className="card mb-6 p-5 sm:p-6" aria-label="Repository analysis">
      <h2 className="mb-5 text-xl font-medium text-heading">Languages and totals</h2>
      <div className="flex flex-wrap justify-center gap-3">
        <Stat icon={<Star size={17} weight="fill" />} value={formatNumber(analysis.totalStars)} label="total stars" />
        <Stat icon={<GitBranch size={17} />} value={formatNumber(analysis.totalForks)} label="total forks" />
        {topLanguage && <Stat icon={<Code size={17} />} value={topLanguage[0]} label="most used" />}
        {analysis.mostPopular && (
          <Stat icon={<Trophy size={17} />} value={analysis.mostPopular.name} label="top repo" />
        )}
      </div>

      {languageTotal > 0 && (
        <div className="mx-auto mt-6 max-w-xl space-y-3">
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
                    <i className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
                    {name}
                  </span>
                  <div className="h-2 overflow-hidden rounded-full bg-soft">
                    <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
                  </div>
                  <span className="text-right text-muted">{percent}%</span>
                </div>
              );
            })}
        </div>
      )}
    </section>
  );
}

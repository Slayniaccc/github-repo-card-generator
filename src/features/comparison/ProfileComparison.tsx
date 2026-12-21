import type { ComparisonBundle } from '../../types';
import { compareBundles } from '../../lib/export';
import { formatNumber } from '../../lib/format';
import { LANGUAGE_COLORS } from '../../lib/github';

interface ProfileComparisonProps {
  profiles: [ComparisonBundle, ComparisonBundle];
}

const axes = [
  { label: 'Followers', value: (profile: ComparisonBundle) => profile.user.followers },
  { label: 'Repos', value: (profile: ComparisonBundle) => profile.analysis.repoCount },
  { label: 'Stars', value: (profile: ComparisonBundle) => profile.analysis.totalStars },
  { label: 'Forks', value: (profile: ComparisonBundle) => profile.analysis.totalForks },
];

function RadarChart({ a, b }: { a: ComparisonBundle; b: ComparisonBundle }) {
  const center = 130;
  const radius = 84;
  const angleFor = (index: number) => (Math.PI * 2 * index) / axes.length - Math.PI / 2;
  const maxes = axes.map((axis) => Math.max(axis.value(a), axis.value(b), 1));
  const pointsFor = (profile: ComparisonBundle) =>
    axes
      .map((axis, index) => {
        const angle = angleFor(index);
        const value = (axis.value(profile) / maxes[index]) * radius;
        return `${center + value * Math.cos(angle)},${center + value * Math.sin(angle)}`;
      })
      .join(' ');

  return (
    <div className="mx-auto mt-6 max-w-sm border-t border-line pt-5">
      <svg
        className="mx-auto w-full max-w-[260px]"
        viewBox="0 0 260 260"
        role="img"
        aria-label={`Radar chart comparing ${a.user.login} and ${b.user.login} across followers, repositories, stars, and forks`}
      >
        {[0.25, 0.5, 0.75, 1].map((fraction) => (
          <polygon
            className="fill-none stroke-line"
            key={fraction}
            points={axes
              .map((_, index) => {
                const angle = angleFor(index);
                return `${center + fraction * radius * Math.cos(angle)},${center + fraction * radius * Math.sin(angle)}`;
              })
              .join(' ')}
            strokeWidth="1"
          />
        ))}
        {axes.map((axis, index) => {
          const angle = angleFor(index);
          return (
            <g key={axis.label}>
              <line
                x1={center}
                y1={center}
                x2={center + radius * Math.cos(angle)}
                y2={center + radius * Math.sin(angle)}
                className="stroke-line"
              />
              <text
                x={center + (radius + 23) * Math.cos(angle)}
                y={center + (radius + 23) * Math.sin(angle)}
                className="fill-muted"
                dominantBaseline="middle"
                fontSize="10"
                textAnchor="middle"
              >
                {axis.label}
              </text>
            </g>
          );
        })}
        <polygon points={pointsFor(a)} fill="var(--chart-a-fill)" stroke="var(--chart-a)" strokeWidth="2" />
        <polygon points={pointsFor(b)} fill="var(--chart-b-fill)" stroke="var(--chart-b)" strokeWidth="2" />
      </svg>
      <div className="mt-3 flex justify-center gap-5 text-xs text-muted">
        <span>
          <i className="mr-2 inline-block size-2 rounded-full bg-accent" />
          {a.user.login}
        </span>
        <span>
          <i className="mr-2 inline-block size-2 rounded-full bg-blue-400" />
          {b.user.login}
        </span>
      </div>
    </div>
  );
}

function LanguageOverlap({ a, b }: { a: ComparisonBundle; b: ComparisonBundle }) {
  const languagesA = Object.keys(a.analysis.languages);
  const languagesB = Object.keys(b.analysis.languages);
  const shared = languagesA.filter((language) => languagesB.includes(language)).sort();
  const onlyA = languagesA.filter((language) => !languagesB.includes(language)).sort();
  const onlyB = languagesB.filter((language) => !languagesA.includes(language)).sort();

  if (shared.length + onlyA.length + onlyB.length === 0) return null;

  const columns = [
    { title: `Shared (${shared.length})`, languages: shared },
    { title: `Only ${a.user.login}`, languages: onlyA },
    { title: `Only ${b.user.login}`, languages: onlyB },
  ];

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="mb-4 text-center text-lg font-semibold text-heading">Language overlap</h3>
      <div className="grid gap-4 sm:grid-cols-3">
        {columns.map(({ title, languages }) => (
          <div className="rounded-xl bg-soft p-3" key={title}>
            <h4 className="mb-2 text-xs font-semibold text-muted">{title}</h4>
            <div className="flex flex-wrap gap-2">
              {languages.length === 0 ? (
                <span className="text-sm text-muted">None</span>
              ) : (
                languages.map((language) => (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-1 text-xs text-app"
                    key={language}
                  >
                    <i
                      className="size-2 rounded-full"
                      style={{ backgroundColor: LANGUAGE_COLORS[language] ?? LANGUAGE_COLORS.default }}
                    />
                    {language}
                  </span>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProfileComparison({ profiles }: ProfileComparisonProps) {
  const [a, b] = profiles;
  const rows = compareBundles(a, b);

  return (
    <section className="card mt-5 p-5 sm:p-7" aria-label="Profile comparison">
      <div className="mb-6 flex flex-wrap items-center justify-center gap-5">
        {[a, b].map((profile) => (
          <div className="min-w-28 flex-1 text-center" key={profile.user.login}>
            <img
              className="mx-auto mb-3 size-16 rounded-full border-2 border-accent"
              src={profile.user.avatar_url}
              alt={`${profile.user.login}'s avatar`}
              loading="lazy"
            />
            <h3 className="font-semibold text-heading">{profile.user.name || profile.user.login}</h3>
            <p className="text-sm text-muted">@{profile.user.login}</p>
          </div>
        ))}
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white">VS</span>
      </div>

      <div className="mx-auto max-w-xl">
        {rows.map(([label, valueA, valueB]) => (
          <div
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-t border-line py-3 text-center first:border-t-0"
            key={label}
          >
            <span className={`font-semibold ${valueA > valueB ? 'text-accent' : 'text-muted'}`}>
              {formatNumber(valueA)}
            </span>
            <span className="text-xs uppercase tracking-wide text-muted">{label}</span>
            <span className={`font-semibold ${valueB > valueA ? 'text-accent' : 'text-muted'}`}>
              {formatNumber(valueB)}
            </span>
          </div>
        ))}
      </div>

      <RadarChart a={a} b={b} />
      <LanguageOverlap a={a} b={b} />
    </section>
  );
}

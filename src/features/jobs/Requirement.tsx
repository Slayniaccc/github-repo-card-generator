import { CheckCircle, Circle, HalfMoon } from 'iconoir-react';
import type { SkillMatch } from '../../shared/jobs/match';

const STRENGTH = {
  proven: { label: 'Shown', icon: CheckCircle, tone: 'text-accent-strong' },
  some: { label: 'Some evidence', icon: HalfMoon, tone: 'text-app' },
  gap: { label: 'Not shown', icon: Circle, tone: 'text-muted' },
} as const;

/** One requirement from a role, with the repos that show it. */
export function Requirement({ item }: { item: SkillMatch }) {
  const { label, icon: Icon, tone } = STRENGTH[item.strength];
  const tested = item.repos.filter((repo) => repo.tested).length;
  return (
    <li className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 border-t border-line pt-2">
      <Icon aria-hidden="true" className={`mt-0.5 ${tone}`} />
      <div>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium text-heading">{item.skill.label}</span>
          <span className="text-sm text-muted">
            {label}
            {item.repos.length > 0 &&
              `: ${item.repos.length} repo${item.repos.length === 1 ? '' : 's'}, tests in ${tested}`}
          </span>
        </p>
        {item.repos.length > 0 ? (
          <p className="text-sm text-muted">
            {item.repos.slice(0, 4).map((repo, index) => (
              <span key={repo.name}>
                {index > 0 && ', '}
                <a className="text-link underline" href={repo.url} rel="noopener noreferrer" target="_blank">
                  {repo.name}
                </a>{' '}
                ({repo.why})
              </span>
            ))}
            {item.repos.length > 4 && ` and ${item.repos.length - 4} more`}
          </p>
        ) : (
          <p className="text-sm text-muted">
            No public repo shows this yet. A small project using it would close the gap.
          </p>
        )}
      </div>
    </li>
  );
}

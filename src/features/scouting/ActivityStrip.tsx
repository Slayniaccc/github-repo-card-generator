import { SCOUTING_RULES } from '../../shared/scouting';

/** 52 weekly bars, oldest first. The last 26 count towards Consistency and are drawn stronger. */
export function ActivityStrip({ weeks }: { weeks: number[] }) {
  const peak = Math.max(1, ...weeks);
  const counted = weeks.slice(-SCOUTING_RULES.consistencyWeeks);
  const active = counted.filter((commits) => commits > 0).length;
  const total = weeks.reduce((sum, commits) => sum + commits, 0);

  return (
    <figure className="mt-6">
      <div aria-hidden="true" className="activity-strip">
        {weeks.map((commits, index) => (
          <span
            className={index >= weeks.length - SCOUTING_RULES.consistencyWeeks ? 'is-counted' : ''}
            key={index}
            style={{ height: commits === 0 ? '2px' : `${Math.max(12, (Math.sqrt(commits) / Math.sqrt(peak)) * 100)}%` }}
            title={`${commits} commits`}
          />
        ))}
      </div>
      <figcaption className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
        <span>{total.toLocaleString()} commits in the last year</span>
        <span>
          Active in {active} of the last {SCOUTING_RULES.consistencyWeeks} weeks
        </span>
      </figcaption>
    </figure>
  );
}

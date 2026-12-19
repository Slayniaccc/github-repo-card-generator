import { GitBranch, Star } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { formatDate } from '../../lib/format';
import type { GitHubEvent } from '../../types';
import { ErrorMessage } from '../../components/ErrorMessage';

interface ActivityPanelProps {
  events?: GitHubEvent[];
  error?: string;
  loading?: boolean;
}

interface EventDescription {
  icon: ReactNode;
  verb: string;
}

function describeEvent(event: GitHubEvent): EventDescription {
  const { payload } = event;
  const count = payload.commits?.length ?? payload.size ?? payload.distinct_size;
  const descriptions: Record<string, string> = {
    PushEvent: count == null ? 'Pushed to' : `Pushed ${count} commit${count === 1 ? '' : 's'} to`,
    CreateEvent: `Created ${payload.ref_type ?? 'a reference'}${payload.ref ? ` "${payload.ref}"` : ''} in`,
    DeleteEvent: `Deleted ${payload.ref_type ?? 'a reference'} "${payload.ref ?? ''}" from`,
    WatchEvent: 'Starred',
    ForkEvent: 'Forked',
    IssuesEvent: `${payload.action ?? 'Updated'} an issue in`,
    IssueCommentEvent: 'Commented on an issue in',
    PullRequestEvent: `${payload.action ?? 'Updated'} a pull request in`,
    PullRequestReviewEvent: 'Reviewed a pull request in',
    PullRequestReviewCommentEvent: 'Commented on a pull request in',
    ReleaseEvent: 'Published a release in',
    PublicEvent: 'Made public',
    MemberEvent: 'Added a collaborator to',
    GollumEvent: 'Updated the wiki for',
  };
  const verb =
    descriptions[event.type] ??
    event.type
      .replace(/Event$/, '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase();
  const icon = event.type === 'WatchEvent' ? <Star size={16} weight="fill" /> : <GitBranch size={16} />;

  return { icon, verb };
}

function ActivityItem({ event }: { event: GitHubEvent }) {
  const { icon, verb } = describeEvent(event);

  return (
    <li className="flex items-start gap-3 border-t border-line py-3 first:border-t-0">
      <span className="mt-0.5 rounded-full bg-soft p-2 text-accent" aria-hidden="true">
        {icon}
      </span>
      <p className="min-w-0 flex-1 text-sm leading-6 text-app">
        {verb}
        {event.repo && (
          <>
            {' '}
            <a
              className="font-medium text-link hover:underline"
              href={`https://github.com/${event.repo.name}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {event.repo.name}
            </a>
          </>
        )}
      </p>
      <time className="shrink-0 pt-1 text-xs text-muted">{formatDate(event.created_at)}</time>
    </li>
  );
}

export function ActivityPanel({ events, error, loading }: ActivityPanelProps) {
  return (
    <section className="card mb-6 p-5 sm:p-6" aria-live="polite">
      <h2 className="mb-4 text-xl font-semibold text-heading">Recent Activity</h2>
      {loading && <p className="text-sm text-muted">Loading recent activity...</p>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {events &&
        (events.length > 0 ? (
          <ul>
            {events.map((event) => (
              <ActivityItem event={event} key={event.id} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No recent public activity.</p>
        ))}
    </section>
  );
}

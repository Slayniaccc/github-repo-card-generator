import { useApiStatus } from '../hooks/useApi';
import { formatClock } from '../lib/api/errors';

export function ApiFooter() {
  const { quotas } = useApiStatus();
  const core = quotas.core;
  const tone = !core ? '' : core.remaining === 0 ? 'text-danger' : core.remaining < 10 ? 'text-warning' : '';

  return (
    <footer className="mt-16 flex flex-wrap justify-between gap-2 border-t border-line py-6 text-xs text-muted">
      <span>Data from the GitHub REST API</span>
      {core && (
        <span className={tone}>
          GitHub API: {core.remaining.toLocaleString()} of {core.limit.toLocaleString()} requests left, resets at{' '}
          {formatClock(core.resetAt)}
        </span>
      )}
    </footer>
  );
}

export function OfflineBanner() {
  const { offlineSavedAt } = useApiStatus();
  if (!offlineSavedAt) return null;
  return (
    <p className="mb-5 rounded-lg border border-line bg-soft px-4 py-3 text-sm text-app" role="status">
      Offline. Showing data saved at {formatClock(offlineSavedAt)}.
    </p>
  );
}

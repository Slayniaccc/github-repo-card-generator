import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchRecentActivity } from '../lib/github';
import type { GitHubEvent } from '../types';

interface ActivityState {
  username: string;
  events?: GitHubEvent[];
  error?: string;
  loading?: boolean;
}

export function useActivity() {
  const [visible, setVisible] = useState(false);
  const [activity, setActivity] = useState<ActivityState | null>(null);
  const activityController = useRef<AbortController | null>(null);

  useEffect(() => () => activityController.current?.abort(), []);

  const reset = useCallback(() => {
    activityController.current?.abort();
    setActivity(null);
    setVisible(false);
  }, []);

  async function toggle(username: string) {
    if (visible) {
      setVisible(false);
      return;
    }

    setVisible(true);
    if (activity?.username === username && (activity.events || activity.error)) return;

    activityController.current?.abort();
    const controller = new AbortController();
    activityController.current = controller;
    setActivity({ username, loading: true });
    try {
      const events = await fetchRecentActivity(username, controller.signal);
      if (activityController.current === controller) {
        setActivity({ username, events });
      }
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      setActivity({
        username,
        error: reason instanceof Error ? reason.message : 'Failed to load recent activity.',
      });
    }
  }

  return { activity, visible, toggle, reset };
}

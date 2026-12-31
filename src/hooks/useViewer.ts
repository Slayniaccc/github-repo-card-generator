import { useEffect, useState } from 'react';
import { githubFetch } from '../lib/api/client';
import { useToken } from './useApi';

/** The login the saved token belongs to, or null without a token. */
export function useViewer(): string | null {
  const token = useToken();
  const [viewer, setViewer] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no token, no viewer
      setViewer(null);
      return;
    }
    const controller = new AbortController();
    githubFetch<{ login: string }>('/user', { signal: controller.signal })
      .then((user) => setViewer(user.login))
      .catch(() => setViewer(null));
    return () => controller.abort();
  }, [token]);

  return viewer;
}

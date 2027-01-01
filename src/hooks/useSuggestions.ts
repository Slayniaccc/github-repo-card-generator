import { useEffect, useState } from 'react';
import { fetchSuggestions, SUGGESTION_MIN_LENGTH } from '../lib/github';

export function useSuggestions(username: string): string[] {
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (username.trim().length < SUGGESTION_MIN_LENGTH) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clears stale suggestions when the input gets too short
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchSuggestions(username.trim(), controller.signal)
        .then(setSuggestions)
        .catch((reason: unknown) => {
          if (!(reason instanceof Error && reason.name === 'AbortError')) {
            console.error('Suggestion lookup failed:', reason);
          }
        });
    }, 400);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [username]);

  return suggestions;
}

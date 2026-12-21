import { ArrowRight, MagnifyingGlass, SpinnerGap } from '@phosphor-icons/react';
import { useEffect, useRef } from 'react';

interface SearchFormProps {
  username: string;
  onUsernameChange: (username: string) => void;
  onSearch: (username: string) => void;
  loading: boolean;
  suggestions: string[];
}

export function SearchForm({ username, onUsernameChange, onSearch, loading, suggestions }: SearchFormProps) {
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === '/') {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  return (
    <form
      className="mb-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(username);
      }}
    >
      <label className="sr-only" htmlFor="username">
        GitHub username
      </label>
      <div className="flex items-center gap-2 rounded-full border-2 border-line bg-surface p-1.5 shadow-lg transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/20">
        <MagnifyingGlass className="ml-3 shrink-0 text-muted" size={20} aria-hidden="true" />
        <input
          ref={searchInput}
          autoComplete="username"
          className="min-w-0 flex-1 bg-transparent px-1 py-3 text-base text-app outline-none placeholder:text-muted"
          id="username"
          list="usernameSuggestions"
          onChange={(event) => onUsernameChange(event.target.value)}
          placeholder="Enter GitHub username..."
          value={username}
        />
        <datalist id="usernameSuggestions">
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
        <button className="button button-primary shrink-0" disabled={loading} type="submit">
          {loading ? <SpinnerGap className="animate-spin" size={18} /> : <ArrowRight size={18} />}
          <span>{loading ? 'Searching...' : 'Search'}</span>
        </button>
      </div>
    </form>
  );
}

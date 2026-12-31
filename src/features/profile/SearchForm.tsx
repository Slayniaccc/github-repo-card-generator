import { ArrowRight, Search } from 'iconoir-react';
import { useEffect, useRef } from 'react';
import { Spinner } from '../../components/Spinner';

interface SearchFormProps {
  username: string;
  onUsernameChange: (username: string) => void;
  onSearch: (username: string) => void;
  loading: boolean;
  suggestions: string[];
  /** The small version in the top bar. */
  compact?: boolean;
}

export function SearchForm({ username, onUsernameChange, onSearch, loading, suggestions, compact }: SearchFormProps) {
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

  const id = compact ? 'usernameCompact' : 'username';
  return (
    <form
      className={compact ? 'search search-compact' : 'search'}
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(username);
      }}
      role="search"
    >
      <label className="sr-only" htmlFor={id}>
        GitHub username
      </label>
      <Search className="search-icon" />
      <input
        ref={searchInput}
        autoComplete="username"
        id={id}
        list={`${id}Suggestions`}
        onChange={(event) => onUsernameChange(event.target.value)}
        placeholder="GitHub username"
        spellCheck={false}
        value={username}
      />
      <datalist id={`${id}Suggestions`}>
        {suggestions.map((suggestion) => (
          <option key={suggestion} value={suggestion} />
        ))}
      </datalist>
      {compact ? (
        <kbd className="keycap hidden md:inline-flex">Ctrl /</kbd>
      ) : (
        <button className="button button-primary button-lg" disabled={loading} type="submit">
          {loading ? <Spinner /> : <ArrowRight />}
          {loading ? 'Scouting' : 'Scout'}
        </button>
      )}
    </form>
  );
}

import { DataTransferBoth, HalfMoon, SunLight } from 'iconoir-react';
import type { ReactNode } from 'react';
import type { Theme } from '../types';
import { TokenSettings } from './TokenSettings';

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
  comparing: boolean;
  onToggleCompare: () => void;
  /** The compact search, shown once a profile is open. */
  search?: ReactNode;
}

export function Header({ theme, onToggleTheme, comparing, onToggleCompare, search }: HeaderProps) {
  return (
    <header className="topbar no-print">
      <div className="topbar-inner">
        <a className="wordmark num" href={import.meta.env.BASE_URL}>
          Scouted
        </a>
        <div className="topbar-search">{search}</div>
        <div className="flex items-center gap-1">
          <button
            aria-pressed={comparing}
            className="button button-quiet hidden sm:inline-flex"
            onClick={onToggleCompare}
            type="button"
          >
            <DataTransferBoth /> Compare
          </button>
          <button
            aria-label={comparing ? 'Hide comparison' : 'Compare two profiles'}
            aria-pressed={comparing}
            className="icon-button sm:hidden"
            onClick={onToggleCompare}
            type="button"
          >
            <DataTransferBoth />
          </button>
          <TokenSettings />
          <button
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="icon-button"
            onClick={onToggleTheme}
            type="button"
          >
            {theme === 'dark' ? <SunLight /> : <HalfMoon />}
          </button>
        </div>
      </div>
    </header>
  );
}

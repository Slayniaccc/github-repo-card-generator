import { HalfMoon, SunLight } from 'iconoir-react';
import type { Theme } from '../types';
import { TokenSettings } from './TokenSettings';

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="relative mb-9 text-center">
      <div className="absolute right-0 top-0 flex gap-2">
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
      <h1 className="num pr-28 text-5xl text-heading sm:pr-0 sm:text-6xl">Scouted</h1>
      <p className="mx-auto mt-3 max-w-2xl text-pretty text-base text-muted">
        Scout any GitHub profile: what’s well made, what’s missing, and a player card to share it.
      </p>
    </header>
  );
}

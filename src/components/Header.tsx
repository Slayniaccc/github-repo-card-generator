import { GithubLogo, Moon, Sun } from '@phosphor-icons/react';
import type { Theme } from '../types';

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="relative mb-9 text-center">
      <button
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        className="absolute right-0 top-0 rounded-full border border-line bg-surface p-3 text-app shadow-lg transition hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        onClick={onToggleTheme}
        type="button"
      >
        {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
      </button>
      <GithubLogo className="mx-auto mb-3 text-heading" size={40} weight="fill" />
      <h1 className="text-balance pr-12 text-3xl font-semibold text-heading sm:pr-0 sm:text-4xl">
        GitHub Repo Card Generator
      </h1>
      <p className="mx-auto mt-3 max-w-2xl text-pretty text-base text-muted">
        Explore a GitHub profile, compare repositories, and create a shareable summary card.
      </p>
    </header>
  );
}

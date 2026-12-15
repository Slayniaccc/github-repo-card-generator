import type { ReactNode } from 'react';

interface ErrorMessageProps {
  children: ReactNode;
  onRetry?: () => void;
}

export function ErrorMessage({ children, onRetry }: ErrorMessageProps) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
      role="alert"
    >
      <span>{children}</span>
      {onRetry && (
        <button
          className="button button-secondary border-red-500/30"
          onClick={onRetry}
          type="button"
        >
          Retry
        </button>
      )}
    </div>
  );
}

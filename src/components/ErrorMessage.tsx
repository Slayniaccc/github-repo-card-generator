import type { ReactNode } from 'react';

interface ErrorMessageProps {
  children: ReactNode;
  onRetry?: () => void;
}

export function ErrorMessage({ children, onRetry }: ErrorMessageProps) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/40 bg-[var(--danger-bg)] px-4 py-3 text-sm text-danger"
      role="alert"
    >
      <span>{children}</span>
      {onRetry && (
        <button className="button button-secondary border-danger/40" onClick={onRetry} type="button">
          Retry
        </button>
      )}
    </div>
  );
}

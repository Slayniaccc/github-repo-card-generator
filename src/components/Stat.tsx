import type { ReactNode } from 'react';

interface StatProps {
  icon: ReactNode;
  value: string;
  label?: string;
}

export function Stat({ icon, value, label }: StatProps) {
  return (
    <div className="flex items-center gap-2 rounded-full bg-soft px-4 py-2 text-sm text-app">
      <span className="text-accent">{icon}</span>
      <span className="font-semibold text-heading">{value}</span>
      {label && <span className="text-muted">{label}</span>}
    </div>
  );
}

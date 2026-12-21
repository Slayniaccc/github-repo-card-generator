interface RecentSearchesProps {
  items: string[];
  onSelect: (username: string) => void;
}

export function RecentSearches({ items, onSelect }: RecentSearchesProps) {
  if (items.length === 0) return null;

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
      <span className="mr-1 text-muted">Recent:</span>
      {items.map((item) => (
        <button
          className="rounded-full border border-line bg-soft px-3 py-1 text-app transition hover:border-accent hover:text-heading"
          key={item}
          onClick={() => onSelect(item)}
          type="button"
        >
          {item}
        </button>
      ))}
    </div>
  );
}

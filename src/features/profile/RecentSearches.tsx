interface RecentSearchesProps {
  items: string[];
  onSelect: (username: string) => void;
}

export function RecentSearches({ items, onSelect }: RecentSearchesProps) {
  if (items.length === 0) return null;

  return (
    <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted">
      <span>Recent</span>
      {items.map((item) => (
        <button className="text-link hover:underline" key={item} onClick={() => onSelect(item)} type="button">
          {item}
        </button>
      ))}
    </p>
  );
}

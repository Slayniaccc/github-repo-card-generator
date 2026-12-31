import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  /** Quiet text after the label, like a count. */
  meta?: string;
}

interface TabsProps<K extends string> {
  label: string;
  items: TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  children: ReactNode;
}

/** A tab list with arrow-key movement, following the WAI-ARIA tabs pattern. */
export function Tabs<K extends string>({ label, items, active, onChange, children }: TabsProps<K>) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent, index: number) {
    const last = items.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    onChange(items[next].key);
    buttons.current[next]?.focus();
  }

  return (
    <div>
      <div aria-label={label} className="tab-list" role="tablist">
        {items.map((item, index) => (
          <button
            aria-controls={`panel-${item.key}`}
            aria-selected={item.key === active}
            className="tab"
            id={`tab-${item.key}`}
            key={item.key}
            onClick={() => onChange(item.key)}
            onKeyDown={(event) => onKeyDown(event, index)}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            role="tab"
            tabIndex={item.key === active ? 0 : -1}
            type="button"
          >
            {item.label}
            {item.meta && <span className="tab-meta">{item.meta}</span>}
          </button>
        ))}
      </div>
      <div aria-labelledby={`tab-${active}`} className="tab-panel" id={`panel-${active}`} role="tabpanel" tabIndex={0}>
        {children}
      </div>
    </div>
  );
}

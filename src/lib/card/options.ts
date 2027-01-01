import { KITS, type KitKey } from '../../shared/card/layout';

export interface CardOptions {
  kit: KitKey;
  showPosition: boolean;
  showFace: boolean;
  showChecks: boolean;
  showDescription: boolean;
}

export const DEFAULT_CARD_OPTIONS: CardOptions = {
  kit: 'pitch',
  showPosition: true,
  showFace: true,
  showChecks: true,
  showDescription: true,
};

const KEY = 'scouted-card-options';

/** Falls back to the default field by field, so one bad value doesn't lose the rest. */
export function parseCardOptions(value: unknown): CardOptions {
  if (typeof value !== 'object' || value === null) return DEFAULT_CARD_OPTIONS;
  const record = value as Record<string, unknown>;
  const flag = (key: keyof Omit<CardOptions, 'kit'>) =>
    typeof record[key] === 'boolean' ? record[key] : DEFAULT_CARD_OPTIONS[key];
  return {
    kit: typeof record.kit === 'string' && record.kit in KITS ? (record.kit as KitKey) : DEFAULT_CARD_OPTIONS.kit,
    showPosition: flag('showPosition'),
    showFace: flag('showFace'),
    showChecks: flag('showChecks'),
    showDescription: flag('showDescription'),
  };
}

export function readCardOptions(): CardOptions {
  try {
    return parseCardOptions(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return DEFAULT_CARD_OPTIONS;
  }
}

export function saveCardOptions(options: CardOptions): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(options));
  } catch {
    // Not saved; the studio still works.
  }
}

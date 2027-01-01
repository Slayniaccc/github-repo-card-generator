import { describe, expect, it } from 'vitest';
import { DEFAULT_CARD_OPTIONS, parseCardOptions } from './options';

describe('parseCardOptions', () => {
  it.each([null, 'pitch', 4, []])('uses the defaults for %o', (value) => {
    expect(parseCardOptions(value)).toEqual(DEFAULT_CARD_OPTIONS);
  });

  it('keeps valid fields and replaces bad ones', () => {
    expect(parseCardOptions({ kit: 'paper', showFace: false, showChecks: 'yes' })).toEqual({
      ...DEFAULT_CARD_OPTIONS,
      kit: 'paper',
      showFace: false,
    });
    expect(parseCardOptions({ kit: 'neon' }).kit).toBe('pitch');
  });
});

import { describe, expect, it } from 'vitest';
import { evidenceUrl } from './url';

describe('evidenceUrl', () => {
  it('keeps only the user and view, so nothing else leaks into a shared link', () => {
    expect(evidenceUrl('Slayniaccc', 'https://scouted.dev/app/?user=x&compare=a,b#top')).toBe(
      'https://scouted.dev/app/?user=Slayniaccc&view=evidence',
    );
  });
});

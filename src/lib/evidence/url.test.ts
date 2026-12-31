import { describe, expect, it } from 'vitest';
import { evidenceUrl, readRole } from './url';

describe('evidenceUrl', () => {
  it('keeps only the user and view, so nothing else leaks into a shared link', () => {
    expect(evidenceUrl('Slayniaccc', 'https://scouted.dev/app/?user=x&compare=a,b#top')).toBe(
      'https://scouted.dev/app/?user=Slayniaccc&view=evidence',
    );
  });
});

describe('role links', () => {
  it('carries skill ids and a title, never the ad', () => {
    const url = evidenceUrl('octo', 'https://x.dev/', {
      skills: ['typescript', 'react', 'ci'],
      title: 'Software placement',
    });
    expect(url).toBe('https://x.dev/?user=octo&view=evidence&skills=typescript,react,ci&role=Software+placement');
    expect(readRole(new URL(url).search)).toEqual({
      skills: ['typescript', 'react', 'ci'],
      title: 'Software placement',
    });
  });

  it('ignores junk and missing skills', () => {
    expect(readRole('?skills=<script>,react')).toEqual({ skills: ['react'], title: '' });
    expect(readRole('?user=a')).toBeNull();
  });
});

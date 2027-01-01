import { describe, expect, it } from 'vitest';
import { embedMarkdown, embedOrigin, embedUrl } from './embed';
import { DEFAULT_CARD_OPTIONS } from './options';

describe('embedOrigin', () => {
  it('prefers the configured origin, then a Vercel host, else none', () => {
    expect(embedOrigin('https://cards.example.dev/', { hostname: 'x.github.io', origin: 'https://x.github.io' })).toBe(
      'https://cards.example.dev',
    );
    expect(embedOrigin(undefined, { hostname: 'scouted.vercel.app', origin: 'https://scouted.vercel.app' })).toBe(
      'https://scouted.vercel.app',
    );
    expect(
      embedOrigin(undefined, { hostname: 'slayniaccc.github.io', origin: 'https://slayniaccc.github.io' }),
    ).toBeNull();
  });
});

describe('embedUrl', () => {
  it('leaves defaults out', () => {
    expect(embedUrl('https://s.dev', 'octo', { kind: 'profile' }, DEFAULT_CARD_OPTIONS)).toBe(
      'https://s.dev/api/card?user=octo',
    );
  });

  it('adds the repo and the options that changed', () => {
    expect(
      embedUrl(
        'https://s.dev',
        'octo',
        { kind: 'repo', name: 'api' },
        { ...DEFAULT_CARD_OPTIONS, kit: 'paper', showChecks: false },
      ),
    ).toBe('https://s.dev/api/card?user=octo&repo=api&kit=paper&checks=0');
  });
});

describe('embedMarkdown', () => {
  it('links the image and strips brackets from the alt text', () => {
    expect(embedMarkdown('https://i', 'Card [x]', 'https://l')).toBe('[![Card x](https://i)](https://l)');
  });
});

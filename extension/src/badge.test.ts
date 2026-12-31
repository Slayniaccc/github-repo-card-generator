import { describe, expect, it } from 'vitest';
import { renderBadge } from './badge';

const attributes = { quality: 57, consistency: 91, docs: 59, shipping: 40, range: 75, impact: 31 };

describe('renderBadge', () => {
  it('shows the rating and links to the full report', () => {
    const root = document.createElement('div').attachShadow({ mode: 'open' });
    renderBadge(
      root,
      {
        kind: 'reply',
        reply: {
          ok: true,
          cached: false,
          data: {
            login: 'octo',
            overall: 61,
            attributes,
            position: 'TS',
            summary: 'Strongest on consistency.',
            rated: 10,
            eligible: 11,
            ratedAt: '2026-12-30T00:00:00Z',
          },
        },
      },
      'https://x.dev/',
      () => undefined,
    );
    expect(root.querySelector('.overall')?.textContent).toBe('61');
    expect(root.querySelectorAll('.value')).toHaveLength(6);
    expect(root.querySelector('a')?.getAttribute('href')).toBe('https://x.dev/?user=octo');
  });

  it('puts error text in as text, not markup', () => {
    const root = document.createElement('div').attachShadow({ mode: 'open' });
    renderBadge(
      root,
      { kind: 'reply', reply: { ok: false, error: '<img src=x onerror=alert(1)>' } },
      'https://x.dev/',
      () => undefined,
    );
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('<img src=x');
  });
});

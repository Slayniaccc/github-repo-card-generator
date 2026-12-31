import { describe, expect, it } from 'vitest';
import { fitText, playerCardLayout, PLAYER_SIZE, repoCardLayout, REPO_SIZE, wrapText, type Measure } from './layout';

const measure: Measure = (text, _font, size) => text.length * size * 0.5;
const attributes = { quality: 57, consistency: 91, docs: 59, shipping: 40, range: 75, impact: 31 };
const checks = { tests: true, ci: false, recent: true, readme: true, licence: false, descriptionAndTopic: false };

function texts(layout: ReturnType<typeof playerCardLayout>) {
  return layout.ops.flatMap((op) => (op.kind === 'text' ? [op.text] : []));
}

describe('fitText and wrapText', () => {
  it('leaves short text alone and cuts long text with an ellipsis', () => {
    expect(fitText('short', 100, measure, 'body', 10)).toBe('short');
    const cut = fitText('a-very-long-repository-name', 60, measure, 'body', 10);
    expect(cut.endsWith('…')).toBe(true);
    expect(measure(cut, 'body', 10)).toBeLessThanOrEqual(60);
  });

  it('wraps to at most the given number of lines', () => {
    const lines = wrapText('one two three four five six seven eight nine ten', 60, 2, measure, 10);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
    expect(wrapText('fits', 60, 2, measure, 10)).toEqual(['fits']);
  });
});

describe('playerCardLayout', () => {
  const input = { login: 'Slayniaccc', initials: 'AA', overall: 59, position: 'TS', attributes, ratedOn: 'Dec 2026' };

  it('shows the rating, every attribute and the login', () => {
    const layout = playerCardLayout(input, { kit: 'pitch', showPosition: true, showFace: true }, measure);
    expect(layout.width).toBe(PLAYER_SIZE.width);
    expect(texts(layout)).toEqual(expect.arrayContaining(['59', 'TS', 'AA', 'Slayniaccc', '91', 'Consistency', '31']));
    expect(layout.description).toContain('rating 59');
  });

  it('drops the position and avatar when switched off', () => {
    const layout = playerCardLayout(input, { kit: 'paper', showPosition: false, showFace: false }, measure);
    expect(texts(layout)).not.toContain('TS');
    expect(layout.ops.some((op) => op.kind === 'circle')).toBe(false);
  });

  it('keeps every op inside the card', () => {
    const layout = playerCardLayout(
      { ...input, login: 'x'.repeat(39) },
      { kit: 'pitch', showPosition: true, showFace: true },
      measure,
    );
    for (const op of layout.ops) {
      if (op.kind === 'text' && op.align !== 'center' && op.align !== 'right') {
        expect(op.x + measure(op.text, op.font, op.size)).toBeLessThanOrEqual(PLAYER_SIZE.width);
      }
    }
  });
});

describe('repoCardLayout', () => {
  const input = {
    owner: 'Slayniaccc',
    name: 'every-minute-under-pep',
    description: "All 380 of Man City's league matches under Pep Guardiola, knitted into one scarf.",
    score: 80,
    language: 'TypeScript',
    languageColor: '#3178c6',
    stars: 0,
    checks,
    pushed: 'Pushed today',
  };

  it('shows the score, name and checks', () => {
    const layout = repoCardLayout(input, { kit: 'pitch', showChecks: true, showDescription: true }, measure);
    expect(layout.width).toBe(REPO_SIZE.width);
    const all = texts(layout);
    expect(all).toEqual(expect.arrayContaining(['80', 'every-minute-under-pep', '✓ Tests', '– No CI', '– No licence']));
  });

  it('handles a missing description and language', () => {
    const layout = repoCardLayout(
      { ...input, description: null, language: null },
      { kit: 'away', showChecks: false, showDescription: true },
      measure,
    );
    expect(texts(layout).some((text) => text.includes('Tests'))).toBe(false);
    expect(layout.ops.filter((op) => op.kind === 'rect' && op.w === 10)).toHaveLength(0);
  });
});

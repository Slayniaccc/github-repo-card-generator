import { describe, expect, it } from 'vitest';
import { playerCardLayout, repoCardLayout } from './layout';
import { errorSvg, escapeXml, estimateMeasure, renderSvg } from './svg';

const attributes = { quality: 57, consistency: 91, docs: 59, shipping: 40, range: 75, impact: 31 };

describe('escapeXml', () => {
  it('escapes markup and drops characters XML forbids', () => {
    expect(escapeXml(`<a href="x">'&'</a>\u0007`)).toBe('&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;');
  });
});

describe('estimateMeasure', () => {
  it('grows with text and size, and treats unknown characters as wide', () => {
    expect(estimateMeasure('Slayniaccc', 'num', 34)).toBeLessThan(estimateMeasure('Slayniaccc', 'body', 34));
    expect(estimateMeasure('ab', 'body', 20)).toBeCloseTo(estimateMeasure('ab', 'body', 10) * 2);
    expect(estimateMeasure('✓', 'body', 10)).toBeGreaterThan(estimateMeasure('a', 'body', 10));
  });
});

describe('renderSvg', () => {
  it('draws a player card with its rating and an accessible label', () => {
    const layout = playerCardLayout(
      { login: 'Slayniaccc', initials: 'AA', overall: 61, position: 'TS', attributes, ratedOn: 'Dec 2026' },
      { kit: 'pitch', showPosition: true, showFace: true },
      estimateMeasure,
    );
    const svg = renderSvg(layout, { avatarDataUri: 'data:image/png;base64,AAAA' });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="504"')).toBe(true);
    expect(svg).toContain('>61</text>');
    expect(svg).toContain('aria-label="Scouted player card for Slayniaccc: rating 61.');
    expect(svg).toContain('<image href="data:image/png;base64,AAAA"');
  });

  it('escapes text from GitHub so a description can’t inject markup', () => {
    const layout = repoCardLayout(
      {
        owner: 'a',
        name: 'x',
        description: '<script>alert(1)</script> & more',
        score: 80,
        language: 'TypeScript',
        languageColor: '#3178c6',
        stars: 2,
        checks: { tests: true, ci: true, recent: true, readme: true, licence: false, descriptionAndTopic: false },
        pushed: 'Pushed today',
      },
      { kit: 'paper', showChecks: true, showDescription: true },
      estimateMeasure,
    );
    const svg = renderSvg(layout);
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;');
  });

  it('makes an error card', () => {
    expect(errorSvg('No such user')).toContain('>No such user</text>');
  });
});

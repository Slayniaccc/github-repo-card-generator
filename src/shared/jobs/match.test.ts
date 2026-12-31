import { describe, expect, it } from 'vitest';
import { matchJob, matchSkills, mentions, skillsById, type RepoEvidence } from './match';

const repo = (overrides: Partial<RepoEvidence>): RepoEvidence => ({
  name: 'r',
  url: 'https://github.com/me/r',
  languages: {},
  dependencies: [],
  rootFiles: [],
  hasTests: false,
  hasCi: false,
  ...overrides,
});

describe('mentions', () => {
  it.each([
    ['we use java daily', 'java', true],
    ['javascript only', 'java', false],
    ['c# and .net', 'c#', true],
    ['c# and .net', '.net', true],
    ['c++ please', 'c++', true],
    ['ci/cd pipelines', 'ci/cd', true],
    ['the rest of the team', 'rest api', false],
  ])('%s contains %s: %s', (text, term, expected) => {
    expect(mentions(text, term)).toBe(expected);
  });
});

describe('matchJob', () => {
  const repos = [
    repo({
      name: 'api',
      languages: { Java: 950, HTML: 50 },
      dependencies: ['spring-boot-starter-web'],
      hasTests: true,
      hasCi: true,
    }),
    repo({
      name: 'web',
      languages: { TypeScript: 1000 },
      dependencies: ['react', 'vitest'],
      rootFiles: ['package.json'],
      hasTests: true,
    }),
    repo({ name: 'game', languages: { Java: 500 } }),
  ];

  it('finds requirements in the ad and the repos that show them', () => {
    const result = matchJob('Java, Spring Boot and React. Docker is a plus. Good communication.', repos);
    const byId = Object.fromEntries(result.requirements.map((item) => [item.skill.id, item]));
    expect(byId.java.strength).toBe('proven');
    expect(byId.java.repos.map((r) => r.name)).toEqual(['api', 'game']);
    expect(byId.spring.repos[0].why).toBe('uses spring-boot-starter-web');
    expect(byId.react.strength).toBe('proven');
    expect(byId.docker.strength).toBe('gap');
    expect(result.notShownByCode).toEqual(['Communication']);
    expect(result.requirements[0].strength).toBe('gap');
    expect(result.covered).toBe(result.requirements.length - 1);
  });

  it('counts one untested repo as some evidence', () => {
    const result = matchJob('Python developer', [repo({ name: 'py', languages: { Python: 10 } })]);
    expect(result.requirements[0].strength).toBe('some');
  });

  it('reads testing and CI from repo signals', () => {
    const result = matchJob('Experience with unit testing and CI/CD.', repos);
    const ids = result.requirements.map((item) => [item.skill.id, item.repos.length]);
    expect(ids).toEqual(
      expect.arrayContaining([
        ['testing', 2],
        ['cicd', 1],
      ]),
    );
  });

  it('counts every public repo as Git and knows Spring Boot 4 starters', () => {
    const spring = repo({ name: 's', dependencies: ['spring-boot-starter-webmvc', 'spring-boot-starter-webmvc-test'] });
    const result = matchJob('Git, REST APIs and JUnit', [spring, repo({ name: 't' })]);
    const byId = Object.fromEntries(result.requirements.map((item) => [item.skill.id, item]));
    expect(byId.git.repos).toHaveLength(2);
    expect(byId.rest.repos[0].why).toBe('uses spring-boot-starter-webmvc');
    expect(byId.junit.repos[0].why).toBe('uses spring-boot-starter-webmvc-test');
  });

  it('ignores a language below a tenth of a repo', () => {
    expect(matchJob('HTML', repos).requirements[0].repos).toHaveLength(0);
  });
});

describe('skillsById and matchSkills', () => {
  const repos = [
    repo({ name: 'api', languages: { Java: 950 }, hasTests: true }),
    repo({ name: 'web', languages: { TypeScript: 1000 }, dependencies: ['react'], rootFiles: ['package.json'] }),
  ];

  it('rebuilds a role from ids and matches it the same way as an ad', () => {
    const skills = skillsById(['react', 'not-a-skill', 'java']);
    expect(skills.map((skill) => skill.id).sort()).toEqual(['java', 'react']);
    const fromIds = matchSkills(skills, repos).map((item) => [item.skill.id, item.strength]);
    const fromAd = matchJob('Java and React', repos).requirements.map((item) => [item.skill.id, item.strength]);
    expect(fromIds.sort()).toEqual(fromAd.sort());
  });
});

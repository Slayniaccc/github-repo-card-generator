import { NOT_SHOWN_BY_CODE, SKILLS, type Skill } from './skills';

export interface RepoEvidence {
  name: string;
  url: string;
  /** Bytes per language. */
  languages: Record<string, number>;
  dependencies: string[];
  rootFiles: string[];
  hasTests: boolean;
  hasCi: boolean;
}

export interface SkillMatch {
  skill: Skill;
  /** Repos that show the skill, strongest first. */
  repos: Array<{ name: string; url: string; why: string; tested: boolean }>;
  strength: 'proven' | 'some' | 'gap';
}

export interface JobMatch {
  requirements: SkillMatch[];
  notShownByCode: string[];
  covered: number;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True if `term` appears in `text` as a whole word (C#, C++ and .NET included). */
export function mentions(text: string, term: string): boolean {
  return new RegExp(`(^|[^a-z0-9+#.])${escape(term.toLowerCase())}(?=$|[^a-z0-9+#])`).test(text);
}

/** Share of a repo's code in the given languages, from 0 to 1. */
function share(languages: Record<string, number>, names: string[]): number {
  const total = Object.values(languages).reduce((sum, bytes) => sum + bytes, 0);
  if (!total) return 0;
  return names.reduce((sum, name) => sum + (languages[name] ?? 0), 0) / total;
}

function why(skill: Skill, repo: RepoEvidence): string | null {
  if (skill.signal === 'tests') return repo.hasTests ? 'has tests' : null;
  if (skill.signal === 'ci') return repo.hasCi ? 'runs CI' : null;
  if (skill.signal === 'public') return 'public repo';
  const dependency = skill.dependencies && repo.dependencies.find((name) => skill.dependencies?.test(name));
  if (dependency) return `uses ${dependency}`;
  const file = skill.rootFiles && repo.rootFiles.find((name) => skill.rootFiles?.test(name));
  if (file) return `has ${file}`;
  if (skill.languages) {
    const portion = share(repo.languages, skill.languages);
    if (portion >= 0.1) return `${Math.round(portion * 100)}% ${skill.languages[0]}`;
  }
  return null;
}

/** The skills a job ad asks for, in the order they're listed in SKILLS. */
export function skillsInAd(ad: string): Skill[] {
  const text = ad.toLowerCase();
  return SKILLS.filter((skill) => skill.terms.some((term) => mentions(text, term)));
}

/** Skills by id, unknown ids dropped. For links that carry the role's skills instead of the ad. */
export function skillsById(ids: string[]): Skill[] {
  const wanted = new Set(ids);
  return SKILLS.filter((skill) => wanted.has(skill.id));
}

/**
 * Which repos show each skill. Proven: two or more repos, or one with tests. Some: one repo. Gap: none.
 * Gaps come first, so the list reads as what to work on.
 */
export function matchSkills(skills: Skill[], repos: RepoEvidence[]): SkillMatch[] {
  const requirements = skills.map((skill): SkillMatch => {
    const shown = repos
      .map((repo) => ({ repo, reason: why(skill, repo) }))
      .filter((item): item is { repo: RepoEvidence; reason: string } => item.reason !== null)
      .map(({ repo, reason }) => ({ name: repo.name, url: repo.url, why: reason, tested: repo.hasTests }))
      .sort((a, b) => Number(b.tested) - Number(a.tested));
    const strength =
      shown.length >= 2 || (shown.length === 1 && shown[0].tested) ? 'proven' : shown.length === 1 ? 'some' : 'gap';
    return { skill, repos: shown, strength };
  });
  const order = { gap: 0, some: 1, proven: 2 };
  return requirements.sort((a, b) => order[a.strength] - order[b.strength]);
}

/** Finds the skills a job ad asks for and which repos show each one. */
export function matchJob(ad: string, repos: RepoEvidence[]): JobMatch {
  const text = ad.toLowerCase();
  const requirements = matchSkills(skillsInAd(ad), repos);
  return {
    requirements,
    notShownByCode: NOT_SHOWN_BY_CODE.filter((item) => item.terms.some((term) => mentions(text, term))).map(
      (item) => item.label,
    ),
    covered: requirements.filter((item) => item.strength !== 'gap').length,
  };
}

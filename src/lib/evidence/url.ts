export type View = 'scout' | 'evidence';

export function readView(): View {
  return new URLSearchParams(window.location.search).get('view') === 'evidence' ? 'evidence' : 'scout';
}

/** A role the evidence page is made for: the skill ids matched from a job ad, never the ad itself. */
export interface Role {
  skills: string[];
  title: string;
}

const SKILL_ID = /^[a-z0-9.+#-]{1,30}$/;

/** The shareable address of a profile's evidence page, optionally for one role. */
export function evidenceUrl(login: string, from = window.location.href, role?: Role): string {
  const url = new URL(from);
  url.search = '';
  url.hash = '';
  url.searchParams.set('user', login);
  url.searchParams.set('view', 'evidence');
  if (role && role.skills.length > 0) {
    url.searchParams.set('skills', role.skills.join(','));
    if (role.title.trim()) url.searchParams.set('role', role.title.trim().slice(0, 80));
  }
  return url.toString().replace(/%2C/g, ',');
}

export function readRole(search = window.location.search): Role | null {
  const params = new URLSearchParams(search);
  const skills = (params.get('skills') ?? '')
    .split(',')
    .map((id) => id.trim().toLowerCase())
    .filter((id) => SKILL_ID.test(id))
    .slice(0, 30);
  if (skills.length === 0) return null;
  return { skills, title: (params.get('role') ?? '').trim().slice(0, 80) };
}

export function setViewInUrl(view: View): void {
  const url = new URL(window.location.href);
  if (view === 'evidence') url.searchParams.set('view', 'evidence');
  else for (const key of ['view', 'skills', 'role']) url.searchParams.delete(key);
  window.history.pushState(null, '', url);
}

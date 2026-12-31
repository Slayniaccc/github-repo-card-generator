import type { Stack } from '../scouting/detect';

const ECOSYSTEM: Record<Stack['kind'], string> = { node: 'npm', maven: 'maven', gradle: 'gradle', python: 'pip' };

/** A weekly Dependabot config for the repo's build setup, plus its workflows when it has CI. */
export function dependabotConfig(stack: Stack | null, hasCi: boolean): string | null {
  const ecosystems = [...(stack ? [ECOSYSTEM[stack.kind]] : []), ...(hasCi ? ['github-actions'] : [])];
  if (ecosystems.length === 0) return null;
  const updates = ecosystems
    .map(
      (ecosystem) =>
        `  - package-ecosystem: ${ecosystem}\n    directory: /\n    schedule:\n      interval: weekly\n    open-pull-requests-limit: 5\n`,
    )
    .join('');
  return `version: 2\nupdates:\n${updates}`;
}

import { describe, expect, it } from 'vitest';
import { dependabotConfig } from './templates';

describe('dependabotConfig', () => {
  it('covers the build setup and workflows', () => {
    const config = dependabotConfig({ kind: 'node', packageManager: 'npm', hasLockfile: true }, true) ?? '';
    expect(config).toContain('package-ecosystem: npm');
    expect(config).toContain('package-ecosystem: github-actions');
  });

  it('gives nothing when there is nothing to update', () => {
    expect(dependabotConfig(null, false)).toBeNull();
  });
});

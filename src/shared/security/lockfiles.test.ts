import { describe, expect, it } from 'vitest';
import { parsePackageLock, parseRequirementsPins } from './lockfiles';

describe('parsePackageLock', () => {
  it('lists every package once and marks direct dependencies', () => {
    const lock = JSON.stringify({
      lockfileVersion: 3,
      packages: {
        '': { dependencies: { react: '^19.0.0' }, devDependencies: { vite: '^7.0.0' } },
        'node_modules/react': { version: '19.1.0' },
        'node_modules/vite': { version: '7.0.4', dev: true },
        'node_modules/vite/node_modules/esbuild': { version: '0.25.0' },
        'node_modules/@scope/pkg': { version: '1.0.0' },
        'node_modules/local': { link: true },
      },
    });
    expect(parsePackageLock(lock)).toEqual([
      { ecosystem: 'npm', name: 'react', version: '19.1.0', direct: true },
      { ecosystem: 'npm', name: 'vite', version: '7.0.4', direct: true },
      { ecosystem: 'npm', name: 'esbuild', version: '0.25.0', direct: false },
      { ecosystem: 'npm', name: '@scope/pkg', version: '1.0.0', direct: false },
    ]);
  });

  it('gives nothing for broken or v1 lockfiles', () => {
    expect(parsePackageLock('{')).toEqual([]);
    expect(parsePackageLock(JSON.stringify({ lockfileVersion: 1, dependencies: {} }))).toEqual([]);
  });
});

describe('parseRequirementsPins', () => {
  it('keeps exact pins only', () => {
    expect(
      parseRequirementsPins('Django==4.2.1\nrequests>=2\nuvicorn[standard]==0.30.0  # server\n-r base.txt'),
    ).toEqual([
      { ecosystem: 'PyPI', name: 'django', version: '4.2.1', direct: true },
      { ecosystem: 'PyPI', name: 'uvicorn', version: '0.30.0', direct: true },
    ]);
  });
});

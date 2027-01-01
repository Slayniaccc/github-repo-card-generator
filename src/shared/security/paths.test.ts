import { describe, expect, it } from 'vitest';
import { detectSecurity, findRiskyPaths } from './paths';

describe('findRiskyPaths', () => {
  it('flags keys and env files, high risk first', () => {
    expect(
      findRiskyPaths(['.npmrc', 'server/.env', 'deploy/id_rsa', 'certs/site.pem', 'src/app.ts']).map((risk) => [
        risk.path,
        risk.level,
      ]),
    ).toEqual([
      ['certs/site.pem', 'high'],
      ['deploy/id_rsa', 'high'],
      ['server/.env', 'high'],
      ['.npmrc', 'check'],
    ]);
  });

  it('ignores examples, test fixtures and public keys', () => {
    expect(
      findRiskyPaths([
        '.env.example',
        '.env.sample',
        'config/credentials.example.json',
        'tests/fixtures/key.pem',
        'id_rsa.pub',
        'node_modules/x/.env',
      ]),
    ).toEqual([]);
  });

  it('flags cloud credential files', () => {
    expect(findRiskyPaths(['firebase/my-app-firebase-adminsdk-x1.json', 'service-account.json'])).toHaveLength(2);
  });
});

describe('detectSecurity', () => {
  it('finds a policy and an update config', () => {
    const signals = detectSecurity(['.github/SECURITY.md', '.github/dependabot.yml', 'README.md']);
    expect(signals.policy).toBe('.github/SECURITY.md');
    expect(signals.updates).toBe('.github/dependabot.yml');
    expect(signals.risky).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { parseManifest } from './manifests';

describe('parseManifest', () => {
  it('reads package.json dependencies of every kind', () => {
    const text = JSON.stringify({
      dependencies: { react: '^19' },
      devDependencies: { vitest: '^5' },
      peerDependencies: { vue: '*' },
    });
    expect(parseManifest('package.json', text)).toEqual(['react', 'vitest', 'vue']);
  });

  it('reads requirements.txt, skipping comments and options', () => {
    expect(
      parseManifest(
        'requirements.txt',
        '# web\nFastAPI==0.110\n-r dev.txt\nuvicorn[standard]>=0.29\n\npsycopg2-binary',
      ),
    ).toEqual(['fastapi', 'uvicorn', 'psycopg2-binary']);
  });

  it('reads pom.xml artifact ids', () => {
    const pom =
      '<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-web</artifactId></dependency>';
    expect(parseManifest('pom.xml', pom)).toContain('spring-boot-starter-web');
  });

  it('reads Gradle coordinates', () => {
    expect(parseManifest('build.gradle.kts', 'implementation("org.junit.jupiter:junit-jupiter:5.10.0")')).toEqual([
      'org.junit.jupiter',
      'junit-jupiter',
    ]);
  });

  it('reads pyproject dependencies', () => {
    const text = '[project]\nname = "app"\ndependencies = [\n  "fastapi>=0.110",\n  "sqlalchemy",\n]\n';
    expect(parseManifest('pyproject.toml', text)).toEqual(expect.arrayContaining(['fastapi', 'sqlalchemy']));
    expect(parseManifest('pyproject.toml', text)).not.toContain('name');
  });

  it('returns nothing for broken JSON', () => {
    expect(parseManifest('package.json', '{oops')).toEqual([]);
  });
});

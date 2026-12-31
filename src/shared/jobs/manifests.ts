/** Dependency names from the build files at a repo's root. Text in, names out: nothing is run. */
export const MANIFESTS = [
  'package.json',
  'requirements.txt',
  'pyproject.toml',
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
] as const;
export type Manifest = (typeof MANIFESTS)[number];

export function parseManifest(file: Manifest, text: string): string[] {
  try {
    switch (file) {
      case 'package.json': {
        const data = JSON.parse(text) as Record<string, unknown>;
        return ['dependencies', 'devDependencies', 'peerDependencies'].flatMap((key) =>
          typeof data[key] === 'object' && data[key] !== null ? Object.keys(data[key]) : [],
        );
      }
      case 'requirements.txt':
        return text
          .split('\n')
          .map((line) => line.replace(/#.*/, '').trim())
          .filter((line) => line && !line.startsWith('-'))
          .map((line) => line.split(/[<>=!~[;\s]/)[0].toLowerCase());
      case 'pyproject.toml':
        return [...text.matchAll(/^\s*["']?([A-Za-z0-9_.-]+)\s*(?:[<>=~![]|["'],?\s*$|=\s*["{])/gm)]
          .map((match) => match[1].toLowerCase())
          .filter(
            (name) =>
              !['name', 'version', 'description', 'readme', 'python', 'requires-python', 'authors', 'license'].includes(
                name,
              ),
          );
      case 'pom.xml':
        return [...text.matchAll(/<artifactId>\s*([^<\s]+)\s*<\/artifactId>/g)].map((match) => match[1]);
      case 'build.gradle':
      case 'build.gradle.kts':
        return [...text.matchAll(/["']([\w.-]+):([\w.-]+)(?::[^"']*)?["']/g)].flatMap((match) => [match[1], match[2]]);
    }
  } catch {
    return [];
  }
}

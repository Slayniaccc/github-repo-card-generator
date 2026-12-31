import type { Stack } from '../scouting';

/** The MIT licence text, with the year and holder filled in. */
export function mitLicence(holder: string, year: number): string {
  return `MIT License

Copyright (c) ${year} ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
}

const header = `name: CI

on:
  push:
    branches: [main, master]
  pull_request:

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
`;

/** A CI workflow that fits the repo's build setup. Every step is one a maintainer would expect for that stack. */
export function ciWorkflow(stack: Stack | null): string | null {
  if (!stack) return null;
  if (stack.kind === 'node') {
    const install = {
      npm: stack.hasLockfile ? 'npm ci' : 'npm install',
      yarn: 'yarn install --frozen-lockfile',
      pnpm: 'pnpm install --frozen-lockfile',
    }[stack.packageManager];
    // setup-node fails when asked to cache without a lockfile.
    const cache = stack.hasLockfile ? `          cache: ${stack.packageManager}\n` : '';
    const pnpmSetup = stack.packageManager === 'pnpm' ? '      - uses: pnpm/action-setup@v4\n' : '';
    return `${header}${pnpmSetup}      - uses: actions/setup-node@v4
        with:
          node-version: 22
${cache}      - run: ${install}
      - run: npm run lint --if-present
      - run: npm run test --if-present
      - run: npm run build --if-present
`;
  }
  if (stack.kind === 'maven') {
    return `${header}      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21
          cache: maven
      - run: mvn -B verify
`;
  }
  if (stack.kind === 'gradle') {
    return `${header}      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21
      - uses: gradle/actions/setup-gradle@v4
      - run: ./gradlew build
`;
  }
  const install = stack.requirements ? 'pip install -r requirements.txt' : 'pip install .';
  return `${header}      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: python -m pip install --upgrade pip
      - run: ${install}
      - run: pip install pytest
      # Exit code 5 means there are no tests yet.
      - run: pytest || [ $? -eq 5 ]
`;
}

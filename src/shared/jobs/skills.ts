/**
 * Skills a job ad might ask for, how they're written in ads, and how a repo shows them.
 * A skill is shown by a language share, a dependency, or a file at the repo root.
 */
export interface Skill {
  id: string;
  label: string;
  /** Matched against the job ad, case-insensitive, on word boundaries. */
  terms: string[];
  languages?: string[];
  dependencies?: RegExp;
  rootFiles?: RegExp;
  /** Repo signals beyond files: tests or CI. */
  signal?: 'tests' | 'ci' | 'public';
}

export const SKILLS: Skill[] = [
  { id: 'typescript', label: 'TypeScript', terms: ['typescript', 'ts'], languages: ['TypeScript'] },
  {
    id: 'javascript',
    label: 'JavaScript',
    terms: ['javascript', 'js', 'ecmascript'],
    languages: ['JavaScript', 'TypeScript'],
  },
  { id: 'java', label: 'Java', terms: ['java'], languages: ['Java'] },
  { id: 'python', label: 'Python', terms: ['python'], languages: ['Python'] },
  { id: 'csharp', label: 'C#', terms: ['c#', 'csharp', '.net', 'dotnet'], languages: ['C#'] },
  { id: 'cpp', label: 'C++', terms: ['c++', 'cpp'], languages: ['C++'] },
  { id: 'go', label: 'Go', terms: ['golang', 'go lang'], languages: ['Go'] },
  { id: 'kotlin', label: 'Kotlin', terms: ['kotlin'], languages: ['Kotlin'] },
  {
    id: 'sql',
    label: 'SQL',
    terms: ['sql', 'relational database', 'databases'],
    languages: ['SQL', 'PLpgSQL'],
    dependencies:
      /^(pg|mysql2?|sqlite3|better-sqlite3|prisma|@prisma\/client|knex|sequelize|typeorm|drizzle-orm|psycopg2?(-binary)?|sqlalchemy|spring-boot-starter-data-jpa|spring-boot-starter-jdbc|postgresql|mysql-connector-j|h2)$/i,
  },
  {
    id: 'postgres',
    label: 'PostgreSQL',
    terms: ['postgresql', 'postgres'],
    dependencies: /^(pg|postgres|psycopg2?(-binary)?|postgresql|asyncpg)$/i,
  },
  {
    id: 'mongodb',
    label: 'MongoDB',
    terms: ['mongodb', 'mongo', 'nosql'],
    dependencies: /^(mongodb|mongoose|pymongo|motor|spring-boot-starter-data-mongodb)$/i,
  },
  {
    id: 'html-css',
    label: 'HTML and CSS',
    terms: ['html', 'css', 'html5', 'css3'],
    languages: ['HTML', 'CSS', 'SCSS'],
  },
  { id: 'react', label: 'React', terms: ['react', 'react.js', 'reactjs'], dependencies: /^(react|react-dom|next)$/ },
  { id: 'vue', label: 'Vue', terms: ['vue', 'vue.js', 'vuejs', 'nuxt'], dependencies: /^(vue|nuxt)$/ },
  { id: 'angular', label: 'Angular', terms: ['angular'], dependencies: /^@angular\/core$/ },
  { id: 'nextjs', label: 'Next.js', terms: ['next.js', 'nextjs'], dependencies: /^next$/ },
  {
    id: 'node',
    label: 'Node.js',
    terms: ['node.js', 'nodejs', 'node'],
    rootFiles: /^package\.json$/,
    dependencies: /^(express|fastify|koa|@nestjs\/core|hono)$/,
  },
  { id: 'express', label: 'Express', terms: ['express.js', 'expressjs'], dependencies: /^express$/ },
  {
    id: 'spring',
    label: 'Spring Boot',
    terms: ['spring boot', 'springboot', 'spring framework'],
    dependencies: /^spring-boot/,
  },
  { id: 'django', label: 'Django', terms: ['django'], dependencies: /^django$/i },
  { id: 'flask', label: 'Flask', terms: ['flask'], dependencies: /^flask$/i },
  { id: 'fastapi', label: 'FastAPI', terms: ['fastapi'], dependencies: /^fastapi$/i },
  {
    id: 'rest',
    label: 'REST APIs',
    terms: ['restful', 'rest api', 'rest apis', 'apis', 'api'],
    dependencies:
      /^(express|fastify|koa|@nestjs\/core|hono|fastapi|flask|django|djangorestframework|spring-boot-starter-web(mvc|flux)?|springdoc-openapi.*)$/i,
  },
  { id: 'graphql', label: 'GraphQL', terms: ['graphql'], dependencies: /graphql|apollo/i },
  {
    id: 'tailwind',
    label: 'Tailwind CSS',
    terms: ['tailwind', 'tailwindcss'],
    dependencies: /^(tailwindcss|@tailwindcss\/vite)$/,
  },
  {
    id: 'docker',
    label: 'Docker',
    terms: ['docker', 'containers', 'containerisation', 'containerization'],
    rootFiles: /^(Dockerfile|docker-compose\.ya?ml|compose\.ya?ml)$/,
  },
  {
    id: 'kubernetes',
    label: 'Kubernetes',
    terms: ['kubernetes', 'k8s'],
    rootFiles: /^(k8s|helm|chart|Chart\.yaml|skaffold\.yaml)$/,
  },
  {
    id: 'aws',
    label: 'AWS',
    terms: ['aws', 'amazon web services'],
    dependencies: /^(aws-sdk|@aws-sdk\/.+|boto3|aws-cdk-lib|serverless)$/,
    rootFiles: /^(serverless\.ya?ml|template\.ya?ml|cdk\.json|samconfig\.toml)$/,
  },
  { id: 'azure', label: 'Azure', terms: ['azure'], dependencies: /^(@azure\/.+|azure-.+)$/ },
  {
    id: 'gcp',
    label: 'Google Cloud',
    terms: ['gcp', 'google cloud'],
    dependencies: /^(@google-cloud\/.+|google-cloud-.+|firebase|firebase-admin)$/,
    rootFiles: /^(app\.yaml|firebase\.json)$/,
  },
  {
    id: 'testing',
    label: 'Automated testing',
    terms: ['testing', 'unit tests', 'unit testing', 'test-driven', 'tdd', 'automated tests'],
    signal: 'tests',
  },
  { id: 'jest', label: 'Jest or Vitest', terms: ['jest', 'vitest'], dependencies: /^(jest|vitest)$/ },
  {
    id: 'junit',
    label: 'JUnit',
    terms: ['junit'],
    dependencies: /^(junit|junit-jupiter|junit-jupiter-api|spring-boot-starter(-[\w-]+)?-test)$/,
  },
  { id: 'pytest', label: 'pytest', terms: ['pytest'], dependencies: /^pytest$/ },
  {
    id: 'cicd',
    label: 'CI/CD',
    terms: ['ci/cd', 'ci', 'cd', 'continuous integration', 'github actions', 'pipelines', 'devops'],
    signal: 'ci',
  },
  { id: 'git', label: 'Git', terms: ['git', 'version control', 'github'], signal: 'public' },
  { id: 'linux', label: 'Linux and shell', terms: ['linux', 'bash', 'shell scripting', 'unix'], languages: ['Shell'] },
];

/** Things ads ask for that code can't show. Recognised so the result can say so instead of ignoring them. */
export const NOT_SHOWN_BY_CODE: Array<{ label: string; terms: string[] }> = [
  { label: 'Agile or Scrum', terms: ['agile', 'scrum', 'kanban'] },
  { label: 'Communication', terms: ['communication', 'stakeholders', 'stakeholder'] },
  { label: 'Teamwork', terms: ['teamwork', 'team player', 'collaborative', 'collaboration'] },
  { label: 'Problem solving', terms: ['problem solving', 'problem-solving', 'analytical'] },
];

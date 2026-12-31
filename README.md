# Scouted

[![CI](https://github.com/Slayniaccc/github-repo-card-generator/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Slayniaccc/github-repo-card-generator/actions/workflows/ci.yml)

[Live site](https://slayniaccc.github.io/github-repo-card-generator/)

Scouted rates how well-kept a GitHub profile's repos are. It checks each repo for tests, CI, a licence, a real README and recent work, rolls that into six attributes and an overall rating, shows the maths behind every number, and turns it into a player card to share. Built with React, TypeScript and Tailwind CSS.

The rating describes repo hygiene, not how good someone is as a developer.

## Features

- Score every repo out of 100 from its files: tests, CI, licence, README size, recent pushes, description and topics
- Six attributes (quality, consistency, docs, shipping, range, impact) and an overall rating, with the formula shown in the app
- A player card that tilts and flips, a radar chart of the attributes, and a year of weekly commits
- See exactly which files earned each check, linked to GitHub
- An evidence page (`?user=<login>&view=evidence`) where every number links to the files, workflow runs and commits behind it, ready to share or print to PDF
- Rating over time: replays each repo's files month by month for six months, charts the rating and says what moved it
- Security check: flags committed secrets by file name, checks lockfile versions against osv.dev and offers a Dependabot config
- Search the repo list; search, language and sort stay in the link, and comparisons share as `?compare=a,b`
- Paste a job ad to see which requirements your repos prove, with links, and which are gaps (the ad never leaves the browser)
- A fix plan ranked by how much each fix raises the rating, with one-click pull requests that add a licence or a CI workflow suited to the repo's build setup
- Search GitHub users with username suggestions and recent searches
- View profile details, repository statistics, and language breakdowns
- Compare two profiles with a radar chart and shared language summary
- Browse recent public activity, loaded only when requested
- Filter and sort repositories, then reveal more results in batches
- Leave forked and archived repositories out of stats and lists, with toggles to include them
- Export profile data as JSON
- Card Studio: player cards and repo cards in four kits, copied to the clipboard or saved as a sharp 2× PNG
- Share bookmarkable profile links and toggle a persisted light or dark theme
- Optional GitHub token for 5,000 requests an hour, kept in the tab unless you choose to remember it
- Persistent ETag cache in IndexedDB, live API quota in the footer, and cached data when offline
- Cancel superseded searches and explain rate limits with the time they reset
- Installable PWA with an offline cached app shell
- Keyboard shortcut `Ctrl+/` or `Cmd+/` to focus the search field

## Tech stack

| Area | Technology |
|---|---|
| UI | React 19 and TypeScript |
| Styling | Tailwind CSS 4 |
| Build | Vite |
| Tests | Vitest and Testing Library |
| Code quality | ESLint and Prettier |
| Icons | Phosphor |
| Data | GitHub REST API v3 |
| Offline support | Service worker and web app manifest |

## Quick start

```bash
npm install
npm run dev
```

To create and preview a production build:

```bash
npm run build
npm run preview
```

To run the same checks as CI:

```bash
npm run lint
npm run format:check
npm test
```

The static site is generated in `dist/`. Pushes to `main` deploy it to GitHub Pages through GitHub Actions; any other static host works too. The Vite configuration uses relative asset paths for project pages.

The app uses the unauthenticated GitHub API, which allows up to 60 requests per hour per IP. A normal profile search fetches the profile and up to 300 repositories in parallel. Recent activity is fetched only when opened; cached results are reused for five minutes.

## Project structure

```text
src/
  App.tsx
  main.tsx
  index.css
  types.ts
  components/
    ErrorMessage.tsx
    Stat.tsx
  features/
    activity/
    comparison/
    profile/
    repositories/
  hooks/
    useActivity.ts
    useComparison.ts
    useProfileSearch.ts
    useSuggestions.ts
    useTheme.ts
  lib/
    export.ts
    format.ts
    github.ts
public/
  manifest.json
  sw.js
```

`src/App.tsx` handles layout and wiring; application state lives in the hooks in `src/hooks/`. Tests sit next to the code they cover. Feature components are grouped by profile, comparison, activity, and repository workflows. GitHub requests and shared utilities live in `src/lib/`; theme tokens and shared Tailwind component styles are in `src/index.css`.

## Project docs

- [Implementation plan](docs/PLAN.md): the roadmap, phase by phase
- [Agent setup](docs/AGENTS.md): how the Claude Code agents build each phase

## Contributing

Issues and pull requests are welcome. For non-trivial changes, open an issue first so the change can be discussed.

## License

Released under the [MIT License](LICENSE).

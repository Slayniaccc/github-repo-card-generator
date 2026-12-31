# Scouted

[![CI](https://github.com/Slayniaccc/github-repo-card-generator/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Slayniaccc/github-repo-card-generator/actions/workflows/ci.yml)

[Live site](https://slayniaccc.github.io/github-repo-card-generator/)

Scouted shows employers what your GitHub proves. Paste a job ad and it matches each requirement to the repos that show it, links every claim to the files, and gives you one page to put in your application. Behind that, it checks each repo for tests, CI, a licence, a real README and recent work, rolls that into six attributes and an overall rating, and turns it into a player card. Built with React, TypeScript and Tailwind CSS.

The rating describes repo hygiene, not how good someone is as a developer.

## Features

- Paste a job ad on the first screen: each requirement is matched to the repos that show it, and the result shares as one evidence page (`?skills=…&role=…`) that carries the matched skills, never the ad
- Score every repo out of 100 from its files: tests, CI, licence, README size, recent pushes, description and topics
- Six attributes (quality, consistency, docs, shipping, range, impact) and an overall rating, with the formula shown in the app
- A player card that tilts and flips, a radar chart of the attributes, and a year of weekly commits
- See exactly which files earned each check, linked to GitHub
- An evidence page (`?user=<login>&view=evidence`) where every number links to the files, workflow runs and commits behind it, ready to share or print to PDF
- Rating over time: replays each repo's files month by month for six months, charts the rating and says what moved it
- Security check: flags committed secrets by file name, checks lockfile versions against osv.dev and offers a Dependabot config
- Search the repo list; search, language and sort stay in the link, and comparisons share as `?compare=a,b`
- Live SVG cards for a README, served by a small Vercel function (see Embeds)
- A browser extension that shows the rating on GitHub profile pages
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

## Embeds

`/api/card` draws the player card, or a repo card with `&repo=<name>`, as an SVG you can put in a README:

```md
[![Scouted player card](https://<your-app>.vercel.app/api/card?user=Slayniaccc)](https://<your-app>.vercel.app/?user=Slayniaccc)
```

Options: `kit=pitch|floodlight|paper|away`, `face=0`, `position=0` for the player card, `checks=0`, `description=0` for repo cards. Cards rate the ten most recently pushed repos, like the app does without a token, and are cached for up to six hours.

To run it:

1. Import the repo on Vercel. `vercel.json` sets the build to `npm run build:vercel`, which writes the app and the function to `.vercel/output`.
2. Add a `GITHUB_TOKEN` environment variable: a fine-grained token with no extra permissions (public data only). Without it the function shares GitHub's 60 requests an hour.
3. If the app itself stays on GitHub Pages, add a repository variable `VITE_EMBED_ORIGIN` (Settings → Secrets and variables → Actions → Variables) set to the Vercel address, so Card Studio can show the embed code.

## Browser extension

`extension/` adds a Scouted badge under the name on GitHub profile pages: the overall rating, the six attributes and a link to the full report. It rates the ten most recently pushed repos with the same code as the app and keeps each rating for six hours.

1. `npm run build:extension`
2. In Chrome, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `extension/dist`.
3. Optional: in the extension's options, add a fine-grained token (public repositories, no permissions) to raise GitHub's limit from 60 to 5,000 requests an hour. One rating takes about 30.

The extension only talks to api.github.com. The token stays in the browser's extension storage.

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

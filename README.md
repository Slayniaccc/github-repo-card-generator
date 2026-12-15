# GitHub Repo Card Generator

A responsive GitHub profile viewer built with React, TypeScript, and Tailwind CSS. It shows profile and repository details, compares accounts, and exports a shareable profile card.

## Features

- Search GitHub users with username suggestions and recent searches
- View profile details, repository statistics, and language breakdowns
- Compare two profiles with a radar chart and shared language summary
- Browse recent public activity, loaded only when requested
- Filter and sort repositories, then reveal more results in batches
- Export profile data as JSON or download a PNG summary card
- Share bookmarkable profile links and toggle a persisted light or dark theme
- Cache API responses, cancel superseded searches, and report GitHub rate limits
- Installable PWA with an offline cached app shell
- Keyboard shortcut `Ctrl+/` or `Cmd+/` to focus the search field

## Tech stack

| Area | Technology |
|---|---|
| UI | React 19 and TypeScript |
| Styling | Tailwind CSS 4 |
| Build | Vite |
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

The static site is generated in `dist/`. Deploy that directory to GitHub Pages or another static host. The Vite configuration uses relative asset paths for project pages.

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
  lib/
    export.ts
    format.ts
    github.ts
public/
  manifest.json
  sw.js
```

`src/App.tsx` coordinates application state. Feature components are grouped by profile, comparison, activity, and repository workflows. GitHub requests and shared utilities live in `src/lib/`; theme tokens and shared Tailwind component styles are in `src/index.css`.

## Contributing

Issues and pull requests are welcome. For non-trivial changes, open an issue first so the change can be discussed.

## License

No license file is included in this repository yet, so all rights are reserved by default. Add a license file if you want to permit reuse.

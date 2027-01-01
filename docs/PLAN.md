# GitHub Repo Card Generator: implementation plan

Dec 18, 2026 · @Abdirahman

## Overview

Eight phases take the app from a profile viewer to a real repo card generator: tests and CI first, then accurate data, a reusable card renderer, repo cards, and lighter API use. The last phase adds a README-embeddable SVG endpoint. File paths and names below match the code as of the last commit (15 Dec 2026).

| Phase | What it delivers | Rough effort | Needs first |
| --- | --- | --- | --- |
| 0. Foundations | Vitest, ESLint and Prettier, CI, Pages deploy, licence, App.tsx split into hooks | 1 day | Nothing |
| 1. Data accuracy | `fork` and `archived` fields, include/exclude toggles | 0.5 day | 0 |
| 2. Card renderer | Shared layout module, 2× resolution, copy to clipboard, Card Studio with live preview | 2–3 days | 0 |
| 3. Repo cards | A card for any repository, from its row in the list | 1 day | 2 |
| 4. API efficiency | Optional token, ETag cache in IndexedDB, cheaper suggestions, quota display, proper rate-limit errors | 1.5 days | 0 |
| 5. Better stats | Language share by bytes, account age, `pushed_at` activity, topics | 1 day | 1, 4 |
| 6. UI polish | Toasts, repo text filter, shareable comparison URL, light-theme error contrast | 1 day | 0 |
| 7. SVG embed | `/api/card` serverless endpoint for READMEs | 2–3 days | 2, 4 |

Effort figures are rough estimates for one person working evenings, not measurements.

Working rules for every phase:

- One branch and one pull request per phase (`feat/phase-2-card-renderer`), merged only when CI is green.
- Each phase adds its own tests; nothing ships with `npm run build` failing.
- Update the README features list in the same PR as the feature.
- Phases 4 and 6 do not depend on 1–3, so they can be picked up whenever you want a change of pace.

## Scouted: what changed from this plan

The Scouted branch (31 December 2026) covers most of Phases 2–7 in one pull request instead of one per phase, and adds features this plan didn't have. Where this section and a phase below disagree, this section is right.

**Added beyond the plan:** repo ratings with six attributes and an overall score, the player card, job ad matching, the evidence page, the fix plan with one-click pull requests, rating history, the security check (osv.dev) and the Chrome extension.

**Decided differently:**

| Plan | Scouted |
| --- | --- |
| Phosphor icons, system fonts, GitHub-like look | iconoir icons, Barlow and Barlow Condensed, its own colour tokens |
| Card themes, accent colour and stat picker (2.2) | Four kits (`pitch`, `floodlight`, `paper`, `away`) with show/hide options |
| `/api/repo-card` (7.6) | `/api/card?user=&repo=` |
| `400` for bad card parameters (7.4) | A `200` error card, or the default kit |
| Token with no permissions (4.2) | Still enough for reading. One-click fixes also need Contents and Pull requests write access: limit that token to the repos being fixed and give it a short expiry |

**Dependencies added:** `iconoir-react`, `@fontsource/barlow`, `@fontsource/barlow-condensed`, `idb-keyval`; for development `esbuild`, `@types/chrome`, `fake-indexeddb`. `@phosphor-icons/react` is gone.

**Still open from the phases below:**

- `?card=` deep link to a repo's card (3.4)
- Generated Linguist colour map (3.3)
- Search and Compare countdown while rate limited (4.5)
- Account age (5.3) and topic chips in the repo list (5.4)

## Phase 0: Foundations

Set up tests, linting and CI before any features, so every later phase lands with a safety net. The repo has no `.github/` folder and no tests yet; `package-lock.json` is already committed, so `npm ci` will work in CI.

### 0.1 Vitest

1. Install: `npm i -D vitest jsdom @testing-library/react @testing-library/jest-dom @vitest/coverage-v8`
2. In `vite.config.ts`, add `/// <reference types="vitest/config" />` at the top and a `test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] }` block. `setup.ts` just imports `@testing-library/jest-dom/vitest`.
3. Scripts: `"test": "vitest run"`, `"test:watch": "vitest"`, `"coverage": "vitest run --coverage"`.
4. First test files, next to the code they test:
   - `src/lib/format.test.ts`: `formatNumber` at 999, 1000, 1500, 999 999 and 1 000 000; `formatDate` with `vi.useFakeTimers()` and `vi.setSystemTime()` for today, yesterday, 6 days, 8 days, 40 days and 400 days; `analyzeRepos([])` returns zero totals and `mostPopular` undefined.
   - `src/lib/github.test.ts`: a table of valid and invalid usernames for `GITHUB_USERNAME_PATTERN` (`a`, `a-b`, a 39-character name valid; `-a`, `a-`, `a--b`, a 40-character name invalid).

One thing the tests will surface: `formatNumber(1000)` returns `1.0K`. Decide whether you want `1K` and strip a trailing `.0`.

### 0.2 ESLint and Prettier

1. `npm i -D eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-refresh globals prettier`
2. Add `eslint.config.js` (flat config) with `typescript-eslint` recommended-type-checked rules and the react-hooks rules. The hooks rules matter here: `App.tsx` has several effects with hand-written dependency arrays.
3. Add `.prettierrc` matching the current style (single quotes, trailing commas, 2 spaces, about 120 columns) so the first format run changes little.
4. Scripts: `"lint": "eslint ."`, `"format": "prettier --write ."`, `"format:check": "prettier --check ."`.

### 0.3 CI and deploy

1. `.github/workflows/ci.yml`, on push and pull request: `actions/checkout`, `actions/setup-node` (Node 22, `cache: npm`), then `npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`.
2. `.github/workflows/deploy.yml`, on push to `main`: build, then `actions/upload-pages-artifact` with `dist/` and `actions/deploy-pages`. In the repo settings, set Pages source to GitHub Actions. `base: './'` in `vite.config.ts` already works for a project page.
3. Add the CI status badge and the live site link to the top of the README.

### 0.4 Licence

Add a `LICENSE` file (MIT is the usual choice for a portfolio project) and replace the README’s “No license file” paragraph.

### 0.5 Split App.tsx into hooks

`App.tsx` holds 15 `useState` calls and three `AbortController` refs. Phases 1, 2, 4 and 6 all touch it, so split it first:

- `src/hooks/useTheme.ts`: theme state, `localStorage` read and write, `theme-color` meta update.
- `src/hooks/useProfileSearch.ts`: username, profile, loading, error, recent searches, deep link, abort logic. Returns `{ profile, loading, error, search, recent }`.
- `src/hooks/useComparison.ts`: compare names, result, error, loading, abort.
- `src/hooks/useActivity.ts`: lazy activity loading.
- `src/hooks/useSuggestions.ts`: the debounced suggestion effect.

`App.tsx` should end up as layout plus wiring, under about 150 lines. Behaviour must not change in this step: click through search, compare, activity, share and download by hand before merging.

**Done when:** CI is green on a PR, the site deploys from `main`, and `npm test` runs at least the format and username tests.

## Phase 1: Data accuracy

Forked and archived repos currently count towards every stat, so a user who forks a few popular projects gets inflated stars and a misleading top language. The fix is client-side only and needs no extra API calls: the `/users/{user}/repos` response already includes `fork` and `archived`, but `GitHubRepo` in `src/types.ts` doesn’t declare them.

### 1.1 Types

Add to `GitHubRepo`: `fork: boolean`, `archived: boolean`, `pushed_at: string`, `topics?: string[]`. Add `created_at: string` to `GitHubUser` now too, because Phase 5 uses it.

### 1.2 Filtering in one place

1. New file `src/lib/repos.ts` with `export interface RepoFilter { includeForks: boolean; includeArchived: boolean }` and `filterRepos(repos, filter): GitHubRepo[]`.
2. Hold the filter in a `useRepoFilter` hook: default `{ includeForks: false, includeArchived: true }`, persisted to `localStorage` under `github-card-repo-filter`, validated on read the same way `readRecentSearches` validates its value.
3. In `App.tsx`, compute `const visibleRepos = useMemo(() => filterRepos(profile.repos, filter), [...])` once. Pass `visibleRepos` to `RepositoryAnalysis`, `RepositoryList`, the card download and the comparison’s `analyzeRepos` calls. The cached `ProfileBundle` keeps every repo, so toggling never refetches.

### 1.3 UI

- Two checkboxes in the `RepositoryList` header, next to the language and sort selects: “Include forks” and “Include archived”.
- Change the count to show what’s hidden, for example “Repositories (12) · 18 forks hidden”.
- New empty state for an account whose repos are all forks: “All of this user’s repositories are forks.” with a button that turns on “Include forks”.
- Mark archived repos in the list with a small “Archived” badge when they’re shown.

### 1.4 Card stat consistency

The card’s “Repos” figure uses `user.public_repos`, which includes forks. Use `visibleRepos.length` instead, so the card agrees with the stars and languages next to it. Label it “Repos” when forks are hidden and “Repos (incl. forks)” when they aren’t.

### 1.5 Tests

- `filterRepos` with every combination of the two flags.
- `analyzeRepos` on a fixture with one fork that has the most stars: `mostPopular` must be the top non-fork repo once filtered.
- Put shared fixtures in `src/test/fixtures.ts` (a `makeRepo(overrides)` factory) so later phases reuse them.

**Done when:** a profile with forks shows lower, correct totals by default, and the toggle restores the old numbers without a network request.

## Phase 2: Card renderer and Card Studio

Pull the card drawing out of `downloadCard()` into a layout step and a drawing step. Then build a Card Studio panel on top that shows a live preview and lets people pick a theme, colours and stats. Phase 3 (repo cards) and Phase 7 (SVG) reuse the same layout code, so this split is the most important design decision in the plan.

### 2.1 Module layout

```text
src/lib/card/
  types.ts        CardOptions, CardTheme, StatKey, CardSubject
  themes.ts       preset themes (github-dark, github-light, midnight, paper)
  layout.ts       computeProfileLayout(data, options) -> positions, sizes, strings; no DOM
  canvas.ts       setupCanvas(), wrapText(), loadImage(), canvasToBlob()
  drawProfile.ts  drawProfileCard(ctx, layout, theme, avatar?)
  options.ts      defaultOptions, parseStoredOptions(unknown) -> CardOptions
```

- `layout.ts` is pure: it takes data and options and returns plain objects (`{ kind: 'text', x, y, text, font, color }`, `{ kind: 'avatar', x, y, size }` and so on). Text wrapping needs a measuring function, so pass one in: `measure: (text, font) => number`. The canvas version uses `ctx.measureText`; Phase 7 passes a server-side approximation.
- `drawProfile.ts` just walks the layout list and draws each item. It contains no maths.
- `export.ts` keeps `downloadBlob`, `exportData` and `shareProfile`; `downloadCard` becomes a thin wrapper.

### 2.2 Card options

```ts
type StatKey = 'followers' | 'repos' | 'stars' | 'forks' | 'topLanguage';
interface CardOptions {
  theme: 'auto' | 'github-dark' | 'github-light' | 'midnight' | 'paper';
  accent: string;      // hex, validated with /^#[0-9a-f]{6}$/i
  stats: StatKey[];    // 1 to 4 items, order matters
  showBio: boolean;
  showAvatar: boolean;
  showFooter: boolean; // the "Generated with" line
}
```

`auto` follows the app’s current theme. Persist the last-used options to `localStorage` under `github-card-options` and run them through `parseStoredOptions`, which falls back to defaults field by field when stored data is missing or invalid.

### 2.3 High-resolution output

`setupCanvas(canvas, width, height, scale)` sets `canvas.width = width * scale` (same for height), `canvas.style.width = width + 'px'`, then `ctx.scale(scale, scale)`. Drawing code keeps working in 600×300 logical units.

- Export: `scale = Math.max(2, Math.ceil(devicePixelRatio))`, so a downloaded card is at least 1200×600.
- Preview: `scale = devicePixelRatio`.

### 2.4 Avatar handling

- Request a sized avatar: append `&s=192` to `avatar_url` (it already carries `?v=4`).
- `loadImage` already sets `crossOrigin = 'anonymous'`. GitHub’s avatar host sends CORS headers, so the canvas stays untainted. Still wrap `canvas.toBlob` in try/catch for a `SecurityError`, in case that ever changes.
- When the avatar fails, draw a circle in the accent colour with the user’s initials instead of leaving a gap.
- Load the avatar once per user, keep the `HTMLImageElement` in a ref, and reuse it for every preview redraw.

### 2.5 Copy image to clipboard

```ts
export async function copyCardToClipboard(render: () => Promise<Blob>) {
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': render() })]);
}
```

Pass the promise straight into `ClipboardItem` rather than awaiting the blob first. Safari only allows the write inside the click handler’s user gesture, and awaiting first loses it. Only show the button when `'ClipboardItem' in window && navigator.clipboard?.write` is true.

### 2.6 Card Studio UI

New `src/features/card/CardStudio.tsx`, opened by the profile card’s “Download Card” button (rename it “Create Card”).

- A native `<dialog>` opened with `showModal()`. It gives focus trapping, Escape to close and a backdrop for free. Return focus to the opening button on close.
- Left or top: the preview `<canvas>` at `width: 100%; max-width: 600px`, with `role="img"` and an `aria-label` that summarises the card (“Card for Slayniaccc: 20 followers, 10 repos...”).
- Right or bottom controls: theme select, accent colour `<input type="color">` with preset swatches, stat checkboxes (disable the rest once four are ticked), drag or arrow buttons to reorder stats, show bio, show avatar, show footer.
- Actions: Download PNG, Copy image, Reset to defaults.
- Redraw in a `useEffect` keyed on `[options, data, avatar]`. A redraw is cheap, so no debounce is needed. If a slider for padding or radius is ever added, wrap the redraw in `requestAnimationFrame`.
- Default theme `auto` means a dark-mode user gets a dark card and a light-mode user gets a light one, which fixes today’s always-dark output.

### 2.7 Tests

jsdom has no canvas, which is exactly why the layout is pure:

- `computeProfileLayout` with a fake `measure` (`text.length * 8`): a long bio wraps to at most two lines and ends with `…`; a missing bio gives “No bio available”; stats are spread evenly across the width for 1, 2, 3 and 4 stats; `showAvatar: false` moves the text block left.
- `parseStoredOptions` with garbage, partial objects, a bad hex colour and five stats.
- A Testing Library test that opens the studio, ticks a stat and checks the canvas `aria-label` changes.

**Done when:** the preview matches the downloaded PNG exactly, the PNG is sharp on a Retina screen, and copy works in Chrome and Safari.

## Phase 3: Repository cards

Every repository in the list gets a “Card” button that opens Card Studio for that repo. That makes the app do what its name promises. With Phase 2 in place, most of the work is one new layout function and some studio changes; every field it needs is already in the repos response.

### 3.1 Make Card Studio generic

Change the studio’s input to a discriminated union in `src/lib/card/types.ts`:

```ts
type CardSubject =
  | { kind: 'profile'; user: GitHubUser; analysis: RepoAnalysis }
  | { kind: 'repo'; repo: GitHubRepo; owner: GitHubUser };
```

The studio switches on `subject.kind` to pick the layout function and the stat choices. Repo stats are `'stars' | 'forks' | 'language' | 'updated' | 'topics'`, so `StatKey` becomes per-kind. Store options per kind in `localStorage` (`github-card-options:profile` and `github-card-options:repo`).

### 3.2 Repo card layout

New `computeRepoLayout(repo, owner, options, measure)` in `src/lib/card/layout.ts` and `drawRepoCard` next to `drawProfile.ts`. Use a 600×220 logical canvas:

1. Top row: a small owner avatar (24 px, optional), then `owner /` in the muted colour and the repo name in bold, in the accent or link colour. Truncate long names with `…` using the `measure` function.
2. Badges after the name: “Archived” and “Fork” when they apply. The list endpoint doesn’t say what a fork came from, so don’t try to show its parent.
3. Description, wrapped to two lines, or “No description provided” in the muted colour.
4. Up to three topic pills, when `showTopics` is on and topics exist.
5. Footer row: language colour dot and name, a star icon with the count, a fork icon with the count, “Updated 3 days ago” (from `pushed_at` once Phase 5 lands).

For icons, draw the Octicons `star`, `repo-forked` and `repo` paths with `new Path2D(svgPathData)`. Octicons are MIT-licensed; credit them in the README. The same path strings drop straight into the Phase 7 SVG.

### 3.3 Language colours

`LANGUAGE_COLORS` in `github.ts` covers 19 entries, and two of them (`React`, `Angular`) are never returned by GitHub’s `language` field. Replace it with a generated map of GitHub Linguist’s colours:

- Add `scripts/update-language-colors.mjs`, which downloads Linguist’s `languages.yml` and writes `src/lib/languageColors.ts` with only name and colour. Commit the output so builds don’t need the network.
- Keep `default: '#8b949e'` as the fallback.

### 3.4 Entry points

- `RepositoryList.tsx`: add a secondary “Card” button with Phosphor’s `Image` icon beside “View Repository” in each `<article>`. The click calls `onCreateCard(repo)`, passed down from `App`.
- “Most popular” in `RepositoryAnalysis`: add the same button there, since that’s the repo people most often want a card for.
- Deep link: `?user=Slayniaccc&card=github-repo-card-generator` opens the studio on that repo after the profile loads. If the repo isn’t in the loaded list, show a toast (Phase 6) or the error banner and ignore the parameter.
- File name: `github_${owner}_${repo}_card.png`.

### 3.5 Stretch: download several at once

A “Download cards for top 6” button that zips PNGs with `fflate` (small, no dependencies). Leave it until the rest of the plan is done.

### 3.6 Tests

- `computeRepoLayout`: a 100-character repo name is truncated; a null description and null language don’t throw; topics are capped at three; badges appear only when `fork` or `archived` is true.
- Testing Library: clicking “Card” on a repo opens the dialog with that repo’s name in the canvas `aria-label`.

**Done when:** every repo in the list can be exported as a PNG and copied to the clipboard, and `?card=` links open the right repo.

## Phase 4: API efficiency

Without a token, a visitor gets 60 core requests an hour. One profile search costs 2–4 requests (user plus 1–3 repo pages), and a comparison costs twice that, so a curious visitor hits the limit fast. This phase adds an optional token, a persistent ETag cache, cheaper suggestions and clear rate-limit feedback.

Correction to my earlier suggestion: GitHub’s docs say a `304 Not Modified` is free against the primary limit only when the request carries an `Authorization` header. Without a token, a 304 still costs a request, but it’s faster and you keep cached data. So ETags are worth doing, but they pay off mainly alongside 4.1.

### 4.1 One fetch wrapper

Today `fetchUser`, `requestJson`, `fetchSuggestions` and `fetchRecentActivity` each call `fetch` separately, and `requestJson` turns every 404 into “GitHub user not found”, even for the activity endpoint. Replace them with one function in `src/lib/github.ts`:

```ts
async function githubFetch<T>(path: string, opts: { signal?: AbortSignal; notFound?: string }): Promise<T>
```

It adds `Accept: application/vnd.github+json` and `X-GitHub-Api-Version: 2022-11-28`, plus `Authorization: Bearer <token>` when a token is set. It also reads the rate-limit headers (4.4), uses the cache (4.3) and throws a typed `GitHubError` (4.5). Every other function becomes a one-liner on top of it.

### 4.2 Optional personal access token

1. Add a settings popover behind a gear button next to the theme toggle, with a password-type input labelled “GitHub token (optional)”.
2. Link to GitHub’s fine-grained token page and tell people to create a token with **no repository access** and **no permissions**. Public data needs none, so a leaked token can’t do anything.
3. Store it in `sessionStorage` by default. Add a “Remember on this device” checkbox that moves it to `localStorage`, with a one-line warning that anyone using this browser can read it.
4. On save, call `GET /rate_limit`, which doesn’t count against the limit. Show “Token works: 5,000 requests/hour” or “Token rejected” (401).
5. Never put the token in exports, share URLs, logs or error messages. The app has no `dangerouslySetInnerHTML`; keep it that way, because any XSS could read the stored token.
6. A 401 on any later request clears the stored token and shows a toast.

### 4.3 Persistent cache with ETags

The in-memory `Map` empties on every reload. Replace it with `src/lib/cache.ts` backed by IndexedDB through `idb-keyval`, which is about 600 bytes and promise-based.

- Why not `localStorage`: a full repo object is several KB, so 300 repos can exceed a megabyte per profile, and `localStorage` is usually capped at about 5 MB per site. Even with IndexedDB, store only the fields in `GitHubRepo` using a `pickRepo()` function. That shrinks each repo to a few hundred bytes.
- Entry shape: `{ v: 1, etag, data, storedAt, tokenHash }`. `v` lets you wipe old entries after a schema change.
- `tokenHash` (a SHA-256 of the token via `crypto.subtle`, or `'anon'`): GitHub returns different ETags for different tokens, so an ETag stored under one token won’t produce a 304 under another. Only send `If-None-Match` when the hashes match.
- Flow: younger than 5 minutes, return without a request. Older, send `If-None-Match`; on `304`, bump `storedAt` and return cached data; on `200`, overwrite.
- Network failure (a `TypeError` from `fetch`) with a cached entry: return the stale data and show a banner, “Offline — showing data from 2 hours ago”. This makes the PWA useful offline, not just installable.
- Evict the oldest entries beyond 50 keys. Each repo page URL is its own key.

### 4.4 Quota display

In `githubFetch`, read `x-ratelimit-remaining`, `x-ratelimit-limit`, `x-ratelimit-reset` and `x-ratelimit-resource`. Store them per resource (`core`, `search`) in a small store read with `useSyncExternalStore`, and show it in the footer: “API: 47/60 left · resets 19:42”. Turn it amber below 10 and red at 0.

### 4.5 Errors

`class GitHubError extends Error { kind: 'not-found' | 'rate-limited' | 'unauthorized' | 'network' | 'server'; retryAfter?: number }`

- `403` or `429` with `retry-after` (secondary limit): wait that many seconds.
- `403` with remaining `0` (primary limit): wait until `x-ratelimit-reset`, as today.
- Either way, disable the Search and Compare buttons with a countdown instead of letting people keep failing.
- `404` uses the caller’s `notFound` message.
- `401`: see 4.2.

### 4.6 Cheaper suggestions

Search has its own limit (10 requests a minute without a token, 30 with one).

- Raise the minimum length from 2 to 3 characters and the debounce from 300 ms to 400 ms.
- Skip the request when the input fails `GITHUB_USERNAME_PATTERN` or exactly matches a recent search.
- Cache results per prefix in memory. If `"slay"` returned five names that all start with `"slayn"`, filter locally instead of refetching.
- After a `403` or `429` on search, stop suggesting for 60 seconds.

### 4.7 Tests

Mock `fetch` with `vi.fn()` rather than adding MSW, to keep dependencies small:

- A cached fresh entry makes zero requests; a stale one sends `If-None-Match` and a 304 returns the cached data.
- A token change skips `If-None-Match`.
- Each status code maps to the right `GitHubError.kind`.
- The rate-limit store updates from headers.

Use `fake-indexeddb` in tests for `idb-keyval`.

**Done when:** a reload within five minutes makes no requests, the footer shows the live quota, and with a token a repeat search costs nothing.

## Phase 5: Better stats

Show language share by code size, use `pushed_at` for activity, and add account age and topics. Byte-level languages cost one request per repo, so they are fetched on demand and are far more practical with the Phase 4 token.

### 5.1 Activity by push date

GitHub changes `updated_at` whenever a repo’s metadata changes (for example, someone stars it), so “Recently updated” can rank a dormant repo first. Switch to `pushed_at`, which changes only when code is pushed:

- Rename the sort option to “Recently pushed” and sort by `pushed_at`.
- Show `pushed_at` in each repo row and on repo cards.
- Keep `updated_at` in the type for the JSON export.

### 5.2 Language share by bytes

1. Add `fetchRepoLanguages(owner, repo)` for `GET /repos/{owner}/{repo}/languages`, which returns `{ "TypeScript": 48211, "CSS": 1200 }`. Route it through `githubFetch` so it’s cached.
2. In `RepositoryAnalysis`, add a toggle: “By repo count” (today’s behaviour, no requests) and “By code size”.
3. Choosing “By code size” fetches the top N non-fork repos by `pushed_at`. Without a token N is 10, with one it’s 100; say so next to the toggle (“Based on your 10 most recent repos. Add a token to include all.”).
4. Limit concurrency to four requests with a tiny helper (`mapWithConcurrency(items, 4, fn)`, about 15 lines), and show progress (“7 of 10”).
5. Sum the bytes per language and show percentages to one decimal place. Group everything below 1% as “Other”.
6. Add `topLanguageByBytes` as a card stat option once it’s loaded.

### 5.3 Profile stats

- **Account age:** `user.created_at` gives “Joined March 2021 · 5 years on GitHub”. Show it in `ProfileCard` and make it an optional card stat.
- **Active repos:** the number of repos pushed in the last 90 days.
- **Average stars per repo:** total stars divided by visible repos, to one decimal place.
- Put these in `analyzeRepos` (now taking `now: Date` as a parameter so tests can control time), and add them to the comparison radar chart only if both profiles have the data.

### 5.4 Topics

- Show up to four topic chips under each repo’s description in `RepositoryList`.
- Clicking a chip filters the list by that topic. Show the active filter as a removable chip above the list.

### 5.5 Stretch: pinned repos

Pinned repos are only available through GraphQL, which always needs a token. When a token is set, query `user(login) { pinnedItems(first: 6, types: REPOSITORY) { nodes { ... on Repository { name } } } }` and show a “Pinned” section above the full list. Hide the section without a token.

### 5.6 Tests

- Byte aggregation across repos, including the “Other” bucket and a repo with an empty language object.
- `mapWithConcurrency` never runs more than four at once and keeps result order.
- `analyzeRepos` active-repo count with a fixed `now`.

**Done when:** “By code size” matches the language bar on GitHub’s own repo pages for a few spot-checked repos, and sorting uses push dates.

## Phase 6: UI polish

Four small changes that make the app feel finished: toasts instead of `window.alert`, a repo text filter, a shareable comparison URL, and a readable error banner in light mode. None of them depends on Phases 1–5.

### 6.1 Toasts

1. `src/components/Toaster.tsx` plus a `ToastProvider` context with `toast({ message, tone: 'success' | 'error' | 'info' })`.
2. Render the toasts in a fixed bottom-centre stack inside one `aria-live="polite"` region that is always in the DOM. A region added at the same moment as its text often isn’t announced by screen readers.
3. Auto-dismiss after 4 seconds, pause on hover and focus, and include a close button. Show at most three at once.
4. Replace `window.alert('Profile URL copied to clipboard!')` in `handleShare`. Use toasts for “Image copied”, “Card downloaded”, “Token saved” and the Phase 3 bad `?card=` case.
5. Keep the existing `ErrorMessage` banner for errors that need a Retry button; toasts are for confirmations.

### 6.2 Repo text filter

- Add a search input (“Find a repository…”) to the `RepositoryList` header, before the language select.
- Match case-insensitively against name, description and topics. Wrap the value in `useDeferredValue` so typing stays smooth with 300 repos.
- Reset `displayCount` when the query changes, as the selects already do.
- Update the empty state: “No repositories match “card”.” with a Clear button.
- Keep the query in the URL as `?q=` so a filtered view can be shared.

### 6.3 Shareable comparisons

- After a successful comparison, set `?compare=alice,bob` with `history.replaceState`, leaving `?user=` as it is.
- On load, parse `compare`, check both names against `GITHUB_USERNAME_PATTERN`, open the compare panel and run it. Ignore the parameter if either name is invalid.
- Add a Share button to `ProfileComparison` that reuses `shareProfile`’s share-or-copy logic. Generalise it to `shareUrl(url, title)`.

### 6.4 Error banner contrast

`ErrorMessage` uses `text-red-200` on `bg-red-500/10`. That reads well on the dark theme, but on the light theme’s white surface `red-200` text is very pale and likely fails WCAG AA contrast. Add `--danger-text` and `--danger-bg` tokens to both theme blocks in `index.css` (for example `#ffa198` for dark, `#cf222e` for light, close to GitHub’s Primer danger colours; check the contrast before committing) and use them instead.

### 6.5 Tests

- The toast appears and is removed after the timeout (fake timers).
- The text filter matches description and topics, and resets the visible count.
- `?compare=a,b` on load triggers two profile fetches; `?compare=a,-bad` triggers none.

**Done when:** no `window.alert` calls remain, and comparison links open the same comparison for someone else.

## Phase 7: Embeddable SVG card

A small serverless endpoint returns the card as SVG. People can then put `![](https://<your-domain>/api/card?user=Slayniaccc)` in a README and it stays up to date. This is the only phase that adds a backend; it reuses the Phase 2 layout code and the Phase 4 fetch and error handling.

### 7.1 Hosting

GitHub Pages can’t run code, so the API needs a serverless host. Two options:

| Option | Setup | Trade-off |
| --- | --- | --- |
| Vercel | `api/card.ts` at the repo root; Vercel builds the Vite site and the function together | Simplest: one deploy, one domain. Means moving the site off Pages. |
| Cloudflare Worker | Separate `worker/` folder deployed with Wrangler | Site stays on Pages. Two deploys and a second domain to manage. |

Vercel is the easier start. Either way, set a server-side `GITHUB_TOKEN` environment variable: a fine-grained token with no permissions, giving 5,000 requests an hour shared by all visitors. It’s never sent to the browser.

### 7.2 Shared code

Move anything both sides need into `src/shared/`, with no DOM or React imports: the card layout functions, themes, `formatNumber`, `formatDate`, `analyzeRepos`, `filterRepos`, language colours and the Octicon paths. Lint can enforce this with ESLint’s `no-restricted-globals` (`document`, `window`) for that folder.

### 7.3 Rendering SVG

- `renderProfileSvg(layout, theme): string` walks the same layout list as `drawProfileCard` and emits `<text>`, `<circle>`, `<path>` and `<image>` elements.
- **Text measuring:** servers have no canvas. Either pass a `measure` that uses a per-character width table for one font (simple, slightly imprecise wrapping), or use Vercel’s `satori` to render JSX to SVG with real font metrics (exact, but a bigger dependency and a different code path from the canvas). Start with the width table; switch only if wrapping looks wrong.
- **Avatar:** an SVG shown through an `<img>` tag can’t load external resources, so fetch the avatar on the server (`&s=96`) and inline it as a base64 `data:` URI.

### 7.4 Security

- **Escape every user-supplied string** (name, bio, repo description, topics) for XML: `&`, `<`, `>`, `"`, `'`. A bio is attacker-controlled text, and unescaped it could inject markup into the SVG. Write this helper first and test it first.
- Validate every query parameter against an allowlist: `user` against `GITHUB_USERNAME_PATTERN`, `theme` against the preset names, `accent` against the hex regex, `stats` against `StatKey`. Return `400` for anything else.
- Send `Content-Type: image/svg+xml; charset=utf-8` and `Content-Security-Policy: default-src 'none'; img-src data:; style-src 'unsafe-inline'`, so the SVG can’t do anything if someone opens it directly.
- For a user that isn’t found, a rate limit or an upstream error, still return a valid SVG card that says so, with a short cache time. A broken image in someone’s README looks worse than an error card.

### 7.5 Caching and abuse

- `Cache-Control: public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400`. GitHub’s image proxy (camo) and the host’s CDN then absorb most traffic, so the token is rarely touched.
- Per-IP rate limiting is hard in a stateless function. Rely on the CDN at first; if the endpoint ever gets abused, add Vercel KV or Upstash with a simple counter.

### 7.6 Endpoints and UI

- `/api/card?user=&theme=&accent=&stats=followers,stars,repos,topLanguage&hideBio=1`
- `/api/repo-card?owner=&repo=&theme=&accent=`
- In Card Studio, add an “Embed” tab that builds the URL from the current options and shows ready-to-copy Markdown and HTML snippets, with the toast from Phase 6 on copy.

### 7.7 Tests

- The escape helper, including a bio of `<script>alert(1)</script> & "quotes"`.
- A snapshot of the SVG for a fixed fixture, so layout changes are visible in review.
- Parameter validation returns `400` for bad themes, bad hex values and a 40-character username.
- A not-found user returns `200` with an error card, not a `500`.

**Done when:** the endpoint image renders in this repo’s own README, matches the PNG from Card Studio closely, and a hostile bio renders as plain text.

## Checklist

Tick each phase off when its “Done when” line holds and the PR is merged with CI green.

- [ ] Phase 0: tests, lint, CI, Pages deploy, licence, App.tsx split
- [ ] Phase 1: forks and archived repos filtered by default
- [ ] Phase 2: layout module, 2× PNGs, copy to clipboard, Card Studio
- [ ] Phase 3: repo cards, Linguist colours, `?card=` deep link
- [ ] Phase 4: `githubFetch`, optional token, IndexedDB ETag cache, quota footer, typed errors, cheaper suggestions
- [ ] Phase 5: `pushed_at` sorting, languages by bytes, account age, topics
- [ ] Phase 6: toasts, repo text filter, `?compare=` links, error contrast
- [ ] Phase 7: `/api/card` and `/api/repo-card` live, embed snippets in Card Studio

Before calling the project finished:

- [ ] README lists every feature, with a screenshot of Card Studio and an embedded live card
- [ ] Lighthouse scores 90+ for accessibility and best practices on the deployed site
- [ ] Manual pass with a keyboard only: search, compare, open Card Studio, download, close
- [ ] Manual pass in Safari, including clipboard copy
- [ ] Test with an account that has 0 repos, one with only forks, and one with 300+ repos

## Sources

- [GitHub REST API best practices: conditional requests and rate-limit handling](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api)
- [github/docs issue #34689: ETags differ per access token](https://github.com/github/docs/issues/34689)
- Code references are to [Slayniaccc/github-repo-card-generator](https://github.com/Slayniaccc/github-repo-card-generator) at its 15 Dec 2026 commit.

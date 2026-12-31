# Scouted (GitHub Repo Card Generator)

React 19 + TypeScript + Tailwind CSS 4 + Vite. Static site that reads the public GitHub REST API, plus a Vercel
function for SVG cards and a Chrome extension.
The roadmap is in `docs/PLAN.md`: eight phases (0–7), each with steps, tests and a "Done when" line.
Its "Scouted" section lists what was built differently and what is still open; it wins over the phase text.

## Commands

- `npm run dev` – dev server
- `npm run build` – type-check (`tsc --noEmit`) and build
- `npm test` – Vitest (exists from Phase 0 onwards)
- `npm run lint` / `npm run format:check` – exist from Phase 0 onwards
- `npm run build:vercel` – app plus `/api/card` in `.vercel/output`
- `npm run build:extension` – the extension in `extension/dist`

## Layout

- `src/App.tsx` coordinates state (split into `src/hooks/` in Phase 0)
- `src/features/<area>/` – UI grouped by feature: profile, repositories, comparison, activity, card, scouting,
  evidence, jobs, fixes, history, security, landing
- `src/lib/` – GitHub requests and browser helpers; every GitHub request goes through `src/lib/api/client.ts`
- `src/shared/` – DOM-free code shared with the serverless API and the extension (rating, card layout, job matching)
- `server/` – the `/api/card` handler; `extension/` – the Chrome extension
- Theme tokens live in `src/index.css` (`--page`, `--surface`, `--accent`, …). Use them, never raw hex in components.

## Conventions

- Strict TypeScript; no `any`, no `@ts-ignore`. Validate anything read from `localStorage` before trusting it
  (see `readRecentSearches` in `App.tsx` for the pattern).
- Every fetch takes an `AbortSignal`; ignore `AbortError` in catch blocks.
- Keep logic in pure functions in `src/lib/` so it can be unit-tested without a DOM or canvas.
- Tests sit next to the code: `foo.ts` → `foo.test.ts`. Shared fixtures in `src/test/fixtures.ts`.
- Accessible by default: labelled controls, visible focus, `aria-live` for async status.
- Never use `dangerouslySetInnerHTML`. Never log, export or put a GitHub token in a URL, or send it anywhere but
  `api.github.com`.
- No new dependency unless `docs/PLAN.md` names it. Ask (or note it in the PR) before adding any other.

## Design skills

Two third-party skills are installed in `~/.claude/skills/`. Use them for UI work only: Card Studio and card
visuals (Phases 2, 3, 7), the repo list, stats and toasts (Phases 1, 5, 6). Not for lib code or tests.

| Skill | Who uses it | For |
| --- | --- | --- |
| `design-taste-frontend` (Taste Skill) | `implementer` | Building new or changed UI |
| `unslop` | `design-reviewer` | Auditing that UI for AI-looking tells |

Limits for both:

- This app is a tool, not a marketing site. When Taste Skill asks for a page kind, use `dashboard`. Ignore
  landing-page rules (section counts, hero scenes, sequences).
- Keep the Scouted identity: the tokens in `src/index.css`, iconoir icons, Barlow and Barlow Condensed. Improve the
  parts the phase touches; don't restyle the rest of the app.
- Unslop runs in **polish mode**: fix only what its audit finds, keep the palette, type and layout. The user has
  said to go ahead, so don't stop to ask for approval of a direction. No generated images, no story video.
- `docs/PLAN.md` and this file win over either skill. For example, the plan's "Archived" and "Fork" badges stay,
  even though both skills discourage badges.
- Don't arm Taste Skill's finish gate (`gate.mjs --start` or `start.mjs`) in headless runs: its Stop hook would
  keep the session running until every check passes.
- The skills write to `.taste-skill/`, `unslop/` and `unslop-story/`, which are git-ignored. Never commit them, and
  never pass private data (tokens, other people's details) to their scripts on the command line.

## Commit messages

- One line, imperative mood, under 60 characters: `type(scope): what changed`.
  Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `style`. Scope is the area: `card`, `api`,
  `repos`, `profile`, `compare`, `ui`, `deps`.
- Say what changed, not how or why it was hard: `feat(card): export PNGs at 2x resolution`, not
  `update export.ts` or `Implemented high-DPI support for canvas card export functionality`.
- No body unless the change needs a reason a reader can't get from the diff; then one or two short lines.
- No trailers: no `Co-Authored-By`, no "Generated with" line, no emoji.
- One commit per numbered plan step; fixes from review are their own `fix(...)` commits.

## Workflow for a phase

Run `/phase <n>`. One branch and one PR per phase: `feat/phase-<n>-<short-name>`.
A phase is finished only when `npm run lint`, `npm run format:check`, `npm test` and `npm run build` all pass
and every item in that phase's "Done when" line is true. Steps that need a human (account settings, secrets,
visual checks in a browser) go in the PR description under "Needs a human", not faked or skipped silently.

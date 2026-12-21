---
description: Run one phase of docs/PLAN.md end to end with subagents, then open a PR
argument-hint: <phase number 0-7>
---

Run Phase $ARGUMENTS of `docs/PLAN.md`. You are the orchestrator: delegate the work to subagents and keep your
own context for coordination. Don't write feature code yourself except small fixes from review.

1. **Prepare.** Confirm the working tree is clean and you are on an up-to-date `main` (`git status`,
   `git pull`). If not, stop and tell me. Read that phase's section of `docs/PLAN.md` and check the phases it
   depends on (Overview table, "Needs first") look done in the code. If not, stop and tell me which.
   Create the branch `feat/phase-$ARGUMENTS-<short-name>`.
2. **Plan.** Write a short task list for this phase (one item per numbered subsection of the plan).
3. **Tests first.** Use the `test-writer` subagent for this phase. For Phase 0, run `implementer` for step 0.1
   first, then `test-writer`.
4. **Implement.** Use the `implementer` subagent. For long phases (2, 4, 7), call it once per numbered
   subsection rather than for the whole phase, and run `npm test && npm run build` between calls.
5. **Review.** Use the `reviewer` subagent. If it returns CHANGES NEEDED, send the blockers and should-fixes to
   `implementer`, then review again. At most two review rounds; after that, stop and list what's unresolved.
   For phases that change UI (1, 2, 3, 5, 6, 7), then use the `design-reviewer` subagent the same way: send its
   blockers and should-fixes to `implementer`, at most one round, and put the rest in the PR.
6. **Verify.** Run `npm run lint`, `npm run format:check`, `npm test`, `npm run build` yourself. All must pass.
7. **Commit and PR.** Commit in logical chunks, one per numbered subsection, following "Commit messages" in `.claude/CLAUDE.md`. Push
   the branch and open a PR with `gh pr create`. The PR body has: a summary, a checklist of the plan's steps,
   the reviewer's final verdict, and a "Needs a human" section with anything you couldn't do or check
   (repo settings, secrets, visual checks in a browser, Safari testing).
8. **Report.** Reply with the PR link and the "Needs a human" list. Do not merge the PR.

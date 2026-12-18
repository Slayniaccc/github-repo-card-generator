# Agent kit for github-repo-card-generator

Copy everything in this folder into the root of your repo (keep the hidden `.claude/` folder).

```text
CLAUDE.md                        project memory Claude Code reads every session
docs/PLAN.md                     the implementation plan (phases 0-7)
.claude/agents/test-writer.md    writes tests from the plan first
.claude/agents/implementer.md    writes code until tests + build pass (uses Taste Skill for UI)
.claude/agents/reviewer.md       read-only, fresh-eyes code review against the plan
.claude/agents/design-reviewer.md read-only UI audit (uses unslop + Taste Skill's screenshots)
.claude/commands/phase.md        /phase <n> - runs the agents in order and opens a PR
scripts/run-phases.sh            headless loop over several phases, pausing for you to merge
```

## 1. Install the two design skills (once per machine)

They go in `~/.claude/skills/`, not in the repo: Taste Skill is about 120 MB.

```bash
git config --global http.version HTTP/1.1      # helps with the clone dropping out
git clone --depth 1 https://github.com/Leonxlnx/taste-skill ~/src/taste-skill
git clone --depth 1 https://github.com/heydamir/unslop ~/src/unslop

mkdir -p ~/.claude/skills
cp -R ~/src/taste-skill/skills/taste-skill ~/.claude/skills/design-taste-frontend
cp -R ~/src/unslop/skills/unslop ~/.claude/skills/unslop
```

To update later: `git -C ~/src/<name> pull`, then copy again.
Taste Skill's scripts need Node 22+ and Chrome. Unslop is CC BY 4.0: keep its credit if you copy it anywhere.

## 2. Add the kit to the repo

```bash
cd github-repo-card-generator
unzip ~/Downloads/github-repo-card-generator-agents.zip -d /tmp/kit
cp -R /tmp/kit/github-repo-card-generator-agents/. .
chmod +x scripts/run-phases.sh
printf "logs/\n.taste-skill/\nunslop/\nunslop-story/\n" >> .gitignore
git add CLAUDE.md docs .claude scripts .gitignore README-AGENTS.md
git commit -m "Add Claude Code agent setup and implementation plan"
git push
```

You need `gh` installed and logged in (`gh auth login`) for the PR step.

## 3. Run it

Interactive (recommended first time, so you can watch the agents hand off):

```text
claude
> /agents          # check the four agents are listed
> which skills can you use?   # design-taste-frontend and unslop should be listed
> /phase 0
```

Headless, several phases in a row:

```bash
./scripts/run-phases.sh 0 1
```

## Human steps the agents can't do

- Phase 0: repo Settings → Pages → Source: GitHub Actions.
- Phase 2: check the card preview and PNG look right; test clipboard copy in Safari.
- Phase 4: create a fine-grained token (no permissions) and try it in the app.
- Phase 7: Vercel (or Cloudflare) account, linking the repo, and the `GITHUB_TOKEN` env variable.

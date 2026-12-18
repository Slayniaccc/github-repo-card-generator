#!/usr/bin/env bash
# Run plan phases one after another with Claude Code in headless mode.
# Usage: ./scripts/run-phases.sh 0 1 2      (phases to run, in order)
#
# Each phase opens a PR. The script then waits for you to review and merge it,
# because the next phase builds on main.
set -euo pipefail

if [ "$#" -eq 0 ]; then
  echo "Usage: $0 <phase> [phase ...]   e.g. $0 0 1 2" >&2
  exit 1
fi

mkdir -p logs

for phase in "$@"; do
  echo "=== Phase $phase ==="
  git checkout main
  git pull --ff-only

  claude -p "Follow .claude/commands/phase.md exactly, with \$ARGUMENTS = $phase." \
    --permission-mode acceptEdits \
    --allowedTools "Bash(npm:*)" "Bash(npx:*)" "Bash(node:*)" "Skill" "Bash(git:*)" "Bash(gh pr create:*)" "Bash(gh pr view:*)" \
    --max-turns 200 \
    | tee "logs/phase-$phase.log"

  echo
  echo "Phase $phase finished. Review the PR, deal with its 'Needs a human' list and merge it."
  read -r -p "Press Enter once it's merged to start the next phase (Ctrl+C to stop)... "
done

echo "All requested phases done."

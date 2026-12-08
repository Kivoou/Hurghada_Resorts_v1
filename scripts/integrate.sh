#!/usr/bin/env bash
# Integrate a tested claude/* branch into main without a pull request (ADR-0014).
# Called by .github/workflows/integrate.yml after the quality gate passed on <sha>:
#   bash scripts/integrate.sh <branch> <sha>
# Needs a checkout with full history whose origin accepts pushes to main (INTEGRATE_TOKEN), and npm ci.
#
# Outcomes:
#   main ⊆ branch        → main fast-forwards to <sha> (the tested commit itself), branch deleted
#   branch ⊆ main        → nothing to do, branch deleted
#   diverged             → main merged into the branch, generated files rebuilt, branch pushed;
#                          the push starts a new Integrate run that tests the merge and fast-forwards
#   conflict in sources  → exit 1, nothing pushed (the chat merges main itself)
set -euo pipefail

BRANCH="${1:?branch}"
SHA="${2:?sha}"
GENERATED='^(src/data/|docs/generated/)'

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git config merge.ledger.driver "node scripts/merge_ledger.mjs %O %A %B"

delete_branch() { git push -q origin --delete "$BRANCH" 2>/dev/null && echo "deleted branch $BRANCH" || true; }

for attempt in 1 2 3 4 5; do
  git fetch -q origin main
  if git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null; then
    git fetch -q origin "$BRANCH"
    if [ "$(git rev-parse "origin/$BRANCH")" != "$SHA" ]; then
      echo "branch $BRANCH has moved on since $SHA: the newer run integrates it"; exit 0
    fi
  fi

  if git merge-base --is-ancestor "$SHA" origin/main; then
    echo "$SHA is already in main"; delete_branch; exit 0
  fi

  if git merge-base --is-ancestor origin/main "$SHA"; then
    if git push origin "$SHA:refs/heads/main"; then   # plain push: git refuses anything but a fast-forward
      echo "::notice title=Integrated::main → $SHA ($BRANCH)"
      delete_branch; exit 0
    fi
    echo "main moved during the push (attempt $attempt): retrying"; continue
  fi

  # Diverged: bring main into the branch.
  git checkout -q -B "$BRANCH" "$SHA"
  if ! git merge -q --no-ff --no-commit origin/main; then
    unresolved=$(git diff --name-only --diff-filter=U)
    sources=$(grep -vE "$GENERATED" <<<"$unresolved" || true)
    if [ -n "$sources" ]; then
      git merge --abort
      echo "::error title=Merge conflict::$BRANCH conflicts with main in: $(tr '\n' ' ' <<<"$sources"). In the chat: git fetch origin main && git merge origin/main, resolve, push."
      exit 1
    fi
    git checkout --theirs -- $unresolved   # placeholders: generated files are rebuilt below
  fi
  npm run -s data                          # rebuild generated files from the merged inputs (+ quality gate)
  git add -A src/data docs/generated
  git commit -q -m "Merge main into $BRANCH (generated files rebuilt)"
  if git push -q origin "HEAD:refs/heads/$BRANCH"; then
    echo "::notice title=Main merged in::pushed $(git rev-parse --short HEAD) to $BRANCH; the next Integrate run tests it and moves main"
    exit 0
  fi
  echo "branch moved during the push (attempt $attempt): the newer run integrates it"; exit 0
done
echo "::error::main kept moving; push the branch again"; exit 1

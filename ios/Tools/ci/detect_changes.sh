#!/usr/bin/env bash
# Which iOS gates a push needs (plan §9.1). Prints core=… and app=… for $GITHUB_OUTPUT. Fails loudly on error.
# Usage: detect_changes.sh [base-ref]        compare HEAD with the merge-base of base-ref (default origin/main)
#        detect_changes.sh --self-test       fixture file lists (never real web/data pushes)
set -euo pipefail

classify() {  # reads file paths on stdin
  local core=false app=false f
  while IFS= read -r f; do
    case "$f" in
      ios/docs/*|ios/README.md|ios/CLAUDE.md) ;;  # documentation only: the root gate's docs:check covers it
      ios/*|.github/workflows/ios-release.yml|.github/workflows/integrate.yml) core=true; app=true ;;
      src/data/*|src/domain/*|src/scoring.js|src/lib/freshness.js|src/design/tokens.js|schema/*|workflows/lib/research.mjs) core=true ;;
    esac
  done
  echo "core=$core"
  echo "app=$app"
}

if [ "${1:-}" = "--self-test" ]; then
  check() { local got; got="$(printf '%s\n' $2 | classify | tr '\n' ' ')"; [ "$got" = "$3" ] || { echo "detect_changes: '$1' gave '$got', expected '$3'"; exit 1; }; }
  check web-only "src/features/browse/ResortRow.jsx docs/STATUS.md" "core=false app=false "
  check data-only "src/data/resorts_master.json docs/generated/COVERAGE.md" "core=true app=false "
  check domain "src/domain/derive.js" "core=true app=false "
  check ios-only "ios/App/Sources/Main/AppModel.swift" "core=true app=true "
  check mixed "README.md ios/docs/STATUS.md src/scoring.js" "core=true app=false "
  check ios-docs "ios/docs/STATUS.md ios/README.md" "core=false app=false "
  check ios-docs-and-code "ios/docs/PLAN.md ios/App/Sources/Main/AppModel.swift" "core=true app=true "
  echo "detect_changes self-test: 7 cases ok"
  exit 0
fi

BASE_REF="${1:-origin/main}"
BASE="$(git merge-base "$BASE_REF" HEAD)"
git diff --name-only "$BASE" HEAD | classify

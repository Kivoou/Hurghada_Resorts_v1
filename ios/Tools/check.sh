#!/usr/bin/env bash
# L-tier gate (plan §8.1, Appendix A): generate (+ drift check), guard, format lint, ResortCore tests.
# Usage: ios/Tools/check.sh            full gate
#        ios/Tools/check.sh --fast X   only ResortCore tests whose name matches X (inner build loop L1)
# Output is kept short: failures print at most 40 lines.
set -euo pipefail
IOS_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ROOT="$(cd "$IOS_DIR/.." && pwd)"
source "$IOS_DIR/toolchain.env"
if ! command -v swift >/dev/null 2>&1; then export PATH="$HOME/.cache/swift-$SWIFT_VERSION/usr/bin:$PATH"; fi
command -v swift >/dev/null 2>&1 || { echo "Swift missing: run ios/Tools/setup_linux.sh"; exit 1; }
LOG="$(mktemp)"
run() {
  local name="$1"; shift
  if "$@" >"$LOG" 2>&1; then echo "✓ $name"; return; fi
  echo "✗ $name"
  # Token hygiene: the meaningful lines first (errors, failed tests), never compiler command lines.
  if grep -qE "error:|✘|✗|FAIL|failed" "$LOG"; then
    grep -E "error:|✘|✗|FAIL|failed|↳" "$LOG" | grep -vE "Command line:|^error: (Build failed|fatalError)" | sed 's/\x1b\[[0-9;]*m//g' | sort -u | head -30
  else
    tail -30 "$LOG"
  fi
  exit 1
}

cd "$ROOT"
if [ "${1:-}" = "--fast" ]; then
  run "swift test --filter ${2:-.}" swift test --package-path "$IOS_DIR/Packages/ResortCore" --filter "${2:-.}"
  exit 0
fi
run "generate (determinism, palette drift)" node ios/Tools/generate.mjs --check
run "guard (Appendix B, self-test)" node ios/Tools/guard.mjs --self-test
run "detect_changes self-test" bash ios/Tools/ci/detect_changes.sh --self-test
run "swift format lint --strict" swift format lint --strict --configuration "$IOS_DIR/.swift-format" -r \
  "$IOS_DIR/Packages/ResortCore/Sources" "$IOS_DIR/Packages/ResortCore/Tests" "$IOS_DIR/Packages/ResortDesign/Sources" \
  "$IOS_DIR/App/Sources" "$IOS_DIR/Widgets/Sources" "$IOS_DIR/Tests"
run "ResortCore tests (parity, contract, persistence)" swift test --package-path "$IOS_DIR/Packages/ResortCore" --enable-code-coverage
COV_JSON="$(swift test --package-path "$IOS_DIR/Packages/ResortCore" --show-codecov-path)"
node -e '
const r = require(process.argv[1]).data[0];
const files = r.files.filter((f) => f.filename.includes("/Sources/ResortCore/"));
const lines = files.reduce((a, f) => [a[0] + f.summary.lines.covered, a[1] + f.summary.lines.count], [0, 0]);
const pct = (100 * lines[0]) / lines[1];
console.log(`ResortCore line coverage ${pct.toFixed(1)} %`);
if (pct < 90) { console.error("coverage below 90 % (Q-U1)"); process.exit(1); }
' "$COV_JSON"
echo "L tier green"

#!/usr/bin/env bash
# Prints one section of ios/docs/PLAN.md by id and stops at the next heading of the same or higher level.
# Usage: ios/Tools/plan.sh P4 | WP-4.3 | 6 | "Appendix A"     (≤ 400 lines; plan §0)
set -euo pipefail
PLAN="$(cd "$(dirname "$0")/.." && pwd)/docs/PLAN.md"
ID="${1:?usage: plan.sh <P4 | WP-4.3 | 6 | Appendix A>}"
awk -v id="$ID" '
  function level(line) { match(line, /^#+/); return RLENGTH }
  BEGIN { found = 0; n = 0 }
  /^#+ / {
    if (found && level($0) <= lvl) exit
    if (!found) {
      title = $0; sub(/^#+ /, "", title)
      if (index(title, id " ") == 1 || title == id || index(title, id ".") == 1 || index(title, id " —") == 1) { found = 1; lvl = level($0) }
    }
  }
  found { print; n++; if (n >= 400) { print "… (truncated at 400 lines)"; exit } }
  END { if (!found) { print "no section " id > "/dev/stderr"; exit 1 } }
' "$PLAN"

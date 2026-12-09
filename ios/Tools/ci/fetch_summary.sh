#!/usr/bin/env bash
# Prints the ios-ci-summary artifact of a run (≤ 60 lines) — the chat's only view of a red macOS run (plan §9.3).
set -euo pipefail
RUN="$1"; REPO="${2:-Kivoou/Hurghada_Resorts_v1}"
TMP="$(mktemp -d)"
id="$(gh api "repos/$REPO/actions/runs/$RUN/artifacts" --jq '.artifacts[] | select(.name=="ios-ci-summary") | .id' | head -1)"
[ -n "$id" ] || { echo "no ios-ci-summary artifact; failed jobs:"; gh api "repos/$REPO/actions/runs/$RUN/jobs" --jq '.jobs[] | select(.conclusion=="failure") | "\(.name): \([.steps[] | select(.conclusion=="failure") | .name] | join(", "))"'; exit 0; }
gh api "repos/$REPO/actions/artifacts/$id/zip" > "$TMP/a.zip" && unzip -oq "$TMP/a.zip" -d "$TMP" && head -60 "$TMP/ios-ci-summary.md"

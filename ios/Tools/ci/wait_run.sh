#!/usr/bin/env bash
# Waits (zero tokens) for Integrate, Deploy and ios-release runs of a commit; one line per finished workflow,
# TIMEOUT after 60 min (plan loop L2). Usage: wait_run.sh <sha> [repo]
set -uo pipefail
SHA="$1"; REPO="${2:-Kivoou/Hurghada_Resorts_v1}"
end=$(( $(date +%s) + 3600 )); reported=""
while [ "$(date +%s)" -lt "$end" ]; do
  runs="$(gh api "repos/$REPO/actions/runs?head_sha=$SHA&per_page=20" --jq '.workflow_runs[] | "\(.name)|\(.status)|\(.conclusion)|\(.id)"' 2>/dev/null || true)"
  while IFS='|' read -r name st concl id; do
    [ -z "$name" ] && continue
    if [ "$st" = "completed" ] && ! echo "$reported" | grep -q "|$id|"; then echo "$name: $concl (run $id)"; reported="$reported|$id|"; fi
  done <<< "$runs"
  integ="$(echo "$runs" | grep '^Integrate|' | head -1)"
  case "$integ" in *"|completed|failure|"*|*"|completed|cancelled|"*) exit 1 ;; esac
  if echo "$runs" | grep -q '^Deploy|completed'; then
    echo "$runs" | grep -q '^iOS release|' || { [ -n "${SKIP_RELEASE:-}" ] && exit 0; }
    echo "$runs" | grep '^iOS release|' | grep -vq 'completed' || exit 0
  fi
  sleep 45
done
echo "TIMEOUT"; exit 2

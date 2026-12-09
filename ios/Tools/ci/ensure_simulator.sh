#!/usr/bin/env bash
# Prints the UDID of the pinned simulator, creating it when the runner image lacks it (plan §2.4).
set -euo pipefail
IOS_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
source "$IOS_DIR/toolchain.env"
udid="$(xcrun simctl list devices available -j | node -e '
  const d = JSON.parse(require("fs").readFileSync(0, "utf8")).devices[process.argv[1]] || [];
  const hit = d.find((x) => x.name === process.argv[2]); process.stdout.write(hit ? hit.udid : "");' "$SIM_RUNTIME" "$SIM_NAME")"
if [ -z "$udid" ]; then
  udid="$(xcrun simctl create "$SIM_NAME" "$SIM_DEVICE_TYPE" "$SIM_RUNTIME" 2>/dev/null || true)"
fi
if [ -z "$udid" ]; then
  echo "simulator $SIM_NAME unavailable; using $SIM_FALLBACK" >&2
  udid="$(xcrun simctl list devices available -j | node -e '
    const d = JSON.parse(require("fs").readFileSync(0, "utf8")).devices[process.argv[1]] || [];
    const hit = d.find((x) => x.name === process.argv[2]); process.stdout.write(hit ? hit.udid : "");' "$SIM_RUNTIME" "$SIM_FALLBACK")"
fi
[ -n "$udid" ] || { echo "no simulator found" >&2; exit 1; }
echo "$udid"

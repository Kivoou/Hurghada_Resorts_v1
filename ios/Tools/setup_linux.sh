#!/usr/bin/env bash
# Installs the pinned Swift toolchain for the Linux tier into ~/.cache (idempotent, ≈ 1 min). Plan §8.5.
set -euo pipefail
IOS_DIR="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck disable=SC1091
source "$IOS_DIR/toolchain.env"
DEST="$HOME/.cache/swift-$SWIFT_VERSION"
if [ ! -x "$DEST/usr/bin/swift" ]; then
  mkdir -p "$DEST"
  URL="https://download.swift.org/swift-$SWIFT_VERSION-release/ubuntu2404/swift-$SWIFT_VERSION-RELEASE/swift-$SWIFT_VERSION-RELEASE-ubuntu24.04.tar.gz"
  echo "downloading Swift $SWIFT_VERSION …"
  curl -fsSL "$URL" | tar xz -C "$DEST" --strip-components=1
fi
"$DEST/usr/bin/swift" --version | head -1
echo "export PATH=\"$DEST/usr/bin:\$PATH\""

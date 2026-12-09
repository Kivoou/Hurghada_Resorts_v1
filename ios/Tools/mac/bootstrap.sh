#!/usr/bin/env bash
# Path A (Mac with Xcode 27): install pinned XcodeGen, generate inputs and the project, open Xcode (plan §8.4).
set -euo pipefail
IOS_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
ROOT="$(cd "$IOS_DIR/.." && pwd)"
source "$IOS_DIR/toolchain.env"
command -v node >/dev/null || { echo "Install Node 22 first (brew install node@22)"; exit 1; }
if ! command -v xcodegen >/dev/null || [ "$(xcodegen --version | awk '{print $2}')" != "$XCODEGEN_VERSION" ]; then
  curl -fsSL "https://github.com/yonaskolb/XcodeGen/releases/download/$XCODEGEN_VERSION/xcodegen.zip" -o /tmp/xcodegen.zip
  unzip -oq /tmp/xcodegen.zip -d /tmp/xcodegen && export PATH="/tmp/xcodegen/xcodegen/bin:$PATH"
fi
cd "$ROOT" && npm ci --ignore-scripts && node ios/Tools/generate.mjs
[ -f "$IOS_DIR/Config/Signing.local.xcconfig" ] || cp "$IOS_DIR/Config/Signing.example.xcconfig" "$IOS_DIR/Config/Signing.local.xcconfig"
xcodegen generate --spec "$IOS_DIR/project.yml"
echo "Set your Personal Team id in ios/Config/Signing.local.xcconfig, then run the HurghadaResorts scheme on your iPhone."
open "$IOS_DIR/HurghadaResorts.xcodeproj"

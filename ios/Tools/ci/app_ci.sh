#!/usr/bin/env bash
# M-tier job body (plan §9.1): XcodeGen → Core tests on Darwin → app unit + UI tests on the simulator →
# Release archive → ad-hoc-signed IPA with entitlements → checks → summary, screenshots, SDK interfaces.
# Usage: app_ci.sh            full gate (Integrate)
#        app_ci.sh --release  build + launch smoke test only (release workflow, data-only changes)
set -uo pipefail
IOS_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
ROOT="$(cd "$IOS_DIR/.." && pwd)"
source "$IOS_DIR/toolchain.env"
OUT="$IOS_DIR/build"
mkdir -p "$OUT/screens"
MODE="${1:-full}"
status=0
step() { echo "::group::$1"; }
endstep() { echo "::endgroup::"; }

step "toolchain"
sudo xcode-select -s "$XCODE_PATH" && xcodebuild -version
curl -fsSL "https://github.com/yonaskolb/XcodeGen/releases/download/$XCODEGEN_VERSION/xcodegen.zip" -o /tmp/xcodegen.zip
unzip -oq /tmp/xcodegen.zip -d /tmp/xcodegen
export PATH="/tmp/xcodegen/xcodegen/bin:$PATH"
endstep

step "generate + project"
cd "$ROOT" && node ios/Tools/generate.mjs || exit 1
xcodegen generate --spec "$IOS_DIR/project.yml" || exit 1
BUILD_NUMBER="$(git rev-list --count HEAD)"
endstep

step "SDK interfaces (for API lookups in chats)"
SDK="$(xcrun --sdk iphoneos --show-sdk-path)"
mkdir -p "$OUT/interfaces"
for fw in SwiftUI SwiftUICore MapKit _MapKit_SwiftUI Charts WidgetKit AppIntents FoundationModels TipKit; do
  f="$(find "$SDK/System/Library/Frameworks/$fw.framework" -name '*-apple-ios.swiftinterface' ! -name '*.private.*' 2>/dev/null | sort | head -1)"
  [ -n "$f" ] && cp "$f" "$OUT/interfaces/$fw.swiftinterface"
done
ls "$OUT/interfaces" | tr '\n' ' '; echo
endstep

UDID="$(bash "$IOS_DIR/Tools/ci/ensure_simulator.sh")" || exit 1
echo "simulator $UDID"
# Pre-boot and wait until the simulator is fully up: avoids "test runner hung before establishing connection".
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1 || true

if [ "$MODE" = "full" ]; then
  step "ResortCore tests on Darwin"
  swift test --package-path "$IOS_DIR/Packages/ResortCore" > "$OUT/core-tests.log" 2>&1 || { status=1; tail -40 "$OUT/core-tests.log"; }
  endstep
  step "app unit + UI tests"
  xcodebuild test -project "$IOS_DIR/HurghadaResorts.xcodeproj" -scheme HurghadaResorts -destination "id=$UDID" \
    -resultBundlePath "$OUT/Test.xcresult" -retry-tests-on-failure -test-iterations 2 \
    CODE_SIGNING_ALLOWED=NO CURRENT_PROJECT_VERSION="$BUILD_NUMBER" -quiet > "$OUT/test.log" 2>&1 || status=1
  endstep
else
  step "launch smoke test"
  xcodebuild test -project "$IOS_DIR/HurghadaResorts.xcodeproj" -scheme HurghadaResorts -destination "id=$UDID" \
    -only-testing:HurghadaResortsUITests/JourneyTests/testBrowseToDetailAndTabs \
    -resultBundlePath "$OUT/Test.xcresult" CODE_SIGNING_ALLOWED=NO -quiet > "$OUT/test.log" 2>&1 || status=1
  endstep
fi

if [ "$status" = 0 ]; then
  step "release archive + IPA"
  xcodebuild archive -project "$IOS_DIR/HurghadaResorts.xcodeproj" -scheme HurghadaResorts -configuration Release \
    -destination 'generic/platform=iOS' -archivePath "$OUT/App.xcarchive" CODE_SIGNING_ALLOWED=NO \
    CURRENT_PROJECT_VERSION="$BUILD_NUMBER" -quiet > "$OUT/archive.log" 2>&1 || { status=1; tail -30 "$OUT/archive.log"; }
  [ "$status" = 0 ] && { bash "$IOS_DIR/Tools/ci/build_ipa.sh" "$OUT/App.xcarchive" "$OUT/HurghadaResorts.ipa" || status=1; }
  endstep
fi

step "summary"
node "$IOS_DIR/Tools/ci/summarize.mjs" "$OUT" "$status" | tee "$OUT/ios-ci-summary.md"
[ -n "${GITHUB_STEP_SUMMARY:-}" ] && cat "$OUT/ios-ci-summary.md" >> "$GITHUB_STEP_SUMMARY"
endstep
exit "$status"

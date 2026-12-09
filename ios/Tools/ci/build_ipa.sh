#!/usr/bin/env bash
# Unsigned archive → Payload/*.app ad-hoc signed WITH entitlements (stores re-sign keeping the App Group) → IPA,
# then the release checks Q-R1 (plan §9.2, critic finding: an unsigned IPA carries no entitlements).
set -euo pipefail
ARCHIVE="$1"; IPA="$2"
IOS_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
ROOT="$(cd "$IOS_DIR/.." && pwd)"
WORK="$(mktemp -d)"
APP="$(find "$ARCHIVE/Products/Applications" -maxdepth 1 -name '*.app' | head -1)"
mkdir -p "$WORK/Payload" && cp -R "$APP" "$WORK/Payload/"
APP_IN="$WORK/Payload/$(basename "$APP")"
for appex in "$APP_IN"/PlugIns/*.appex; do
  [ -d "$appex" ] && codesign --force --sign - --entitlements "$IOS_DIR/Widgets/Widgets.entitlements" "$appex"
done
codesign --force --sign - --entitlements "$IOS_DIR/App/HurghadaResorts.entitlements" "$APP_IN"
(cd "$WORK" && zip -qry "$IPA" Payload)

# Checks (Q-R1)
fail() { echo "IPA check failed: $1"; exit 1; }
size=$(stat -f%z "$IPA")
[ "$size" -le $((12 * 1024 * 1024)) ] || fail "size $size > 12 MB"
codesign -d --entitlements - --xml "$APP_IN" 2>/dev/null | grep -q "com.apple.security.application-groups" || fail "App Group entitlement missing"
plist="$APP_IN/Info.plist"
[ "$(/usr/libexec/PlistBuddy -c 'Print :MinimumOSVersion' "$plist")" = "27.0" ] || fail "MinimumOSVersion is not 27.0"
/usr/libexec/PlistBuddy -c 'Print :ALTAppGroups:0' "$plist" >/dev/null || fail "ALTAppGroups missing"
/usr/libexec/PlistBuddy -c 'Print :CFBundleURLTypes:0:CFBundleURLSchemes:0' "$plist" | grep -q hurghadaresorts || fail "URL scheme missing"
[ -f "$APP_IN/ResortBundle.json" ] || fail "ResortBundle.json missing from the app"
[ -f "$APP_IN/PrivacyInfo.xcprivacy" ] || fail "privacy manifest missing"
want="$(node -e 'console.log(require(process.argv[1]).data_version)' "$ROOT/src/data/meta.json")"
grep -q "\"dataVersion\":\"$want\"" "$APP_IN/ResortBundle.json" || fail "bundle data version is not $want"
echo "IPA ok: $(basename "$IPA") $((size / 1024)) kB, data $want, App Group entitlement present"

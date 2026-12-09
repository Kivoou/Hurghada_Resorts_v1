# iOS runbook — build, install, re-sign, recover

Plan reference: `ios/docs/PLAN.md` §8.4. Free Apple ID (Personal Team): installs last **7 days**, max 3 sideloaded
apps per device, 10 App IDs (this app uses 2: app + widgets).

## Before the first install
1. Update the iPhone to **iOS 27** (Settings → General → Software Update).
2. Developer Mode: Settings → Privacy & Security → Developer Mode → On (appears after the device was paired with a computer or a development app was installed), restart.

## Path B — SideStore (recommended: a computer is needed only once)
Follows the official guide at docs.sidestore.io (checked 2026-12-09); the app installs from our published, tested IPA.
1. iPhone: iOS 27, a passcode, **Wi-Fi** (installs and refreshes do not work on mobile data). Install **LocalDevVPN**
   from the App Store, open it, tap Connect and allow the VPN configuration.
2. Computer (macOS High Sierra or later; Windows/Linux also work): install iloader from
   `https://github.com/nab138/iloader/releases/latest/download/iloader-darwin-universal.dmg` (macOS build). If macOS
   blocks it: System Settings → Privacy & Security → Open Anyway.
3. Connect the iPhone by USB, tap "Trust This Computer", enter the passcode.
4. In iloader: "Reset Anisette State" (asked by iloader 2.4.3), sign in with your Apple Account (case-sensitive; a
   secondary account works), select the iPhone, **Install SideStore (Stable)**. iloader writes the pairing file.
5. iPhone: Settings → General → VPN & Device Management → Developer App → your Apple Account → Trust. Then
   Settings → Privacy & Security → Developer Mode → On → restart → Turn On.
6. LocalDevVPN → Connect. Open SideStore, sign in with the same Apple Account, My Apps → tap "7 DAYS" next to
   SideStore (answer Yes / Refresh Now if asked about the certificate). SideStore 0.6.4 and older cannot sign in:
   if sign-in fails, check the version in SideStore's Settings and reinstall a 0.7 build.
7. SideStore → Sources → + → `https://github.com/Kivoou/Hurghada_Resorts_v1/releases/download/ios-latest/source.json`
   → install **HRG Resorts**. Fallback: download the IPA in Safari, then My Apps → + → pick it in Files.
   Keep "Randomize Bundle IDs" **off** if your store offers it (the widget's App Group depends on stable ids).
8. Weekly, before day 7: Wi-Fi on, LocalDevVPN connected, SideStore → My Apps → Refresh All.
   Updates to the app appear in the source.

Fallback store: **AltStore Classic 2.3** (AltServer on the computer, then Remote AltServer + LocalDevVPN).

## Path A — a Mac with Xcode 27 (Apple silicon, macOS 26.6+)
1. Install Xcode 27.2 from the Mac App Store, open it once (include the iOS platform), then Xcode → Settings →
   Accounts → + → Apple Account.
2. Node 22: `brew install node@22` and put `/opt/homebrew/opt/node@22/bin` on PATH (Homebrew prints the line).
3. `git clone https://github.com/Kivoou/Hurghada_Resorts_v1.git` and run `ios/Tools/mac/bootstrap.sh` in it; it
   generates the data and the project and opens Xcode.
4. Signing (Automatic): in Xcode select the project → targets **HurghadaResorts** and **HurghadaResortsWidgets** →
   Signing & Capabilities → Team → "<your name> (Personal Team)". Or put the team id in `ios/Config/Signing.local.xcconfig`.
5. Choose the iPhone as run destination, scheme HurghadaResorts, Product → Run (⌘R). First launch: trust the
   developer (Settings → General → VPN & Device Management). Weekly: connect the iPhone and press ⌘R again.

## What survives
Updates and re-signs keep your shortlist, notes and saved searches. Deleting the app, or switching between Path A and
Path B (different bundle ids), does not: **export a backup first** (Saved → Backup → Export) and restore it after.

## Troubleshooting
| Symptom | Fix |
|---|---|
| App does not open after 7 days | Re-sign in the store app (Path B) or run from Xcode (Path A). The banner in the app warns 48 h ahead. |
| Store says "provisioning profile is banned" (0xe8008024) | Try the other store; then Path A. Report the exact text in a chat (IOS item). |
| Store sign-in fails (503) | Update the store app (SideStore ≥ 0.7 nightly, AltStore ≥ 2.3). |
| "Untrusted Developer" on first launch | Settings → General → VPN & Device Management → your Apple ID → Trust. |
| Widget says "Open HRG Resorts to sync" | Open the app once. If it persists, Settings → Diagnostics shows the App Group id in use. |
| Something looks wrong | Settings → Diagnostics → Share report, paste it into a chat. |

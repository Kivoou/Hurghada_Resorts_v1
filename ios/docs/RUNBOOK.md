# iOS runbook — build, install, re-sign, recover

Plan reference: `ios/docs/PLAN.md` §8.4. Free Apple ID (Personal Team): installs last **7 days**, max 3 sideloaded
apps per device, 10 App IDs (this app uses 2: app + widgets).

## Before the first install
1. Update the iPhone to **iOS 27** (Settings → General → Software Update).
2. Developer Mode: Settings → Privacy & Security → Developer Mode → On (appears after the device was paired with a computer or a development app was installed), restart.

## Path B — no Mac (recommended for this owner)
1. Once, on any computer (Windows, macOS or Linux), with the iPhone on USB and "Trust This Computer" accepted: install
   **SideStore 0.7** with iloader (iloader also writes the pairing file; LocalDevVPN from the App Store on the phone).
   As of Dec 2026, 0.7 is published only as alpha/nightly; stable 0.6.4 and earlier are marked "sign-in is broken".
   Fallback: **AltStore Classic 2.3** (AltServer on the computer, then Remote AltServer + LocalDevVPN).
   On the phone: Settings → General → VPN & Device Management → trust your Apple ID's developer app.
   Sign in with your Apple ID inside the store app. Keep "Randomize Bundle IDs" **off**.
2. In the store app add the source `https://github.com/Kivoou/Hurghada_Resorts_v1/releases/download/ios-latest/source.json` and install **HRG Resorts**.
3. Weekly: keep LocalDevVPN on and let the store refresh in the background, or tap Refresh All. Updates appear in the source.

## Path A — a Mac with Xcode 27 (Apple silicon, macOS 26.6+)
1. Install Xcode 27.2, sign in with the Apple ID (Settings → Accounts).
2. Clone the repository and run `ios/Tools/mac/bootstrap.sh`; set your team id in the generated `Signing.local.xcconfig`.
3. Run the HurghadaResorts scheme on the iPhone. Weekly: pull and run again.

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

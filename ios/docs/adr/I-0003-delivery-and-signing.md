# I-0003 — Delivery: ad-hoc-signed IPA, rolling release, two install paths

**Status:** accepted (2026-12-08) · plan D-12, §8.4, §9.2

CI archives without signing, then ad-hoc signs the widget extension and the app **with their entitlements** so
AltStore/SideStore keep the App Group when they re-sign with a free Apple ID. The tested IPA is published to the
rolling release `ios-latest` with an AltStore v2 source. Path A (Xcode on a Mac) and Path B (store on the phone) are
both documented in `ios/docs/RUNBOOK.md`.

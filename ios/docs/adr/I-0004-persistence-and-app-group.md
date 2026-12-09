# I-0004 — Versioned user state; App Group resolved at runtime

**Status:** accepted (2026-12-08) · plan D-13, §5.6

User state is one JSON envelope written atomically by an actor with a backup; corrupt files are quarantined and the
backup restored; a newer schema opens read-only. Sideloading stores rewrite App Group ids for free teams, so the app
resolves the group from the signed entitlements, then `ALTAppGroups`, then the constant (`GroupContainer`).

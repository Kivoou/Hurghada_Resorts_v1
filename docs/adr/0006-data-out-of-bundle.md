# ADR-0006 — Load resort data at runtime, outside the JS bundle

**Status:** accepted

`resorts_master.json` is now a hashed asset (`?url`), fetched once by `main.jsx` and precached by Workbox.

- **What it changes:** the entry chunk no longer parses about 320 kB of JSON before first paint. A static skeleton, whose geometry matches the real rows exactly (checked by an e2e test, Δ ≤ 2 px), is visible before any JS runs.
- **Before the app starts:** the record count is checked against `meta.total`.
- **If loading fails:** the app shows the D1 screen with "Try again", and retries automatically when the device comes back online.
- **Bundle sizes (gzip):**

  | | Entry | App chunk | Data |
  |---|---|---|---|
  | Before | 232 kB, including the data | — | inside the entry |
  | After | 72.6 kB | 163.7 kB, loaded lazily | 32.2 kB |

  - Initial JS falls by 69 %.
  - The total download grew by about 18 % because of the new features.

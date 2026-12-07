# Hurghada Resorts

Mobile-first resort finder for the Hurghada–Safaga coast: map + list, natural-language search, filters, offline-capable PWA.
Live: https://kivoou.github.io/Hurghada_Resorts_v1/ · Data/method: in-app **About this data**, `SELECTION.md`, `COVERAGE.md`, `RUBRICS.md`.

## Run

```bash
npm install
npm run dev          # http://localhost:5173
npm run test:unit    # data pipeline tests (Node)
npx playwright test  # UI + PWA tests (iPhone profile, Chromium)
```

## Data flow

| Step | Command | Output |
|---|---|---|
| OSM snapshot (manual) | `npm run osm` | `workflows/osm/` |
| Selection + build | `npm run data` | `src/data/resorts_master.json`, `meta.json`, `SELECTION.md`, `COVERAGE.md` |
| Research check | `npm run research:check` | errors/warnings for `workflows/research/*.json` |
| Google ratings | Actions → **Pipeline** → *Run workflow* → tick **refresh_data** | published live, **not committed** |

- The 100 resorts are frozen in `workflows/pinned.json`; new candidates are only listed in `SELECTION.md`.
- If a run logs `providers with keys: none`, the secret is missing or misnamed (Settings → Secrets and variables → Actions → **Repository secrets**).
- Refreshing is **manual only** (no schedules). Google ratings need the `GOOGLE_PLACES_API_KEY` repository secret and disappear from the app 30 days after fetch (`src/lib/freshness.js`; verify against Google's terms).
- A normal merge to `main` republishes **without** ratings: re-run the workflow with refresh_data to show them again.

## Deploy / rollback

Every pull request runs the `test` check; merging to `main` tests again and publishes to GitHub Pages. Roll back with a reverting pull request.

## Before a public launch

- Check Google Places and Tripadvisor/HolidayCheck terms (storage, attribution, display of researched figures).
- An operator/legal notice (Impressum) may be required for a public site in Germany; it needs real operator details and is not included.
- Test on a real iPhone (this repo only tests Chromium with an iPhone profile).

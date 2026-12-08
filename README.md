# Hurghada Resorts

Mobile-first resort finder for the Hurghada–Safaga coast: map + list, natural-language search, filters, offline-capable PWA.
Live: https://kivoou.github.io/Hurghada_Resorts_v1/ · Data/method: in-app **About this data**, `docs/generated/SELECTION.md`, `docs/generated/COVERAGE.md`, `docs/data/RUBRICS.md`.

**Start here:** `CLAUDE.md` (working contract) · `docs/STATUS.md` (current status) · `docs/BACKLOG.md` (open work) · `docs/README.md` (documentation map).

## Run

```bash
npm install
npm run dev          # http://localhost:5173
npm run check        # full gate: guard + lint + unit tests + data reproducibility
npm run guard        # architecture guard: layer boundaries, colour tokens, contrast
npm run test:unit    # data pipeline + domain tests (Node)
npx playwright test  # UI + redesign + PWA tests (iPhone profile, Chromium)
```

## Architecture

`src/domain` (pure logic, Node-tested) → `src/data` + `src/adapters` (dataset, storage, URL) → `src/store` (zustand) → `src/design` (OKLCH tokens, generated `tokens.css`) → `src/ui` (primitives) → `src/features` (map, browse, search, detail, decide, insights, about).
Design decisions: `docs/adr/`. Redesign summary, gates and deviations: `docs/design/REDESIGN_LOG.md`.

## Data flow

| Step | Command | Output |
|---|---|---|
| OSM snapshot (manual) | `npm run osm` | `workflows/osm/` |
| Selection + build | `npm run data` | `src/data/resorts_master.json`, `meta.json`, `docs/generated/SELECTION.md`, `docs/generated/COVERAGE.md` |
| Research check | `npm run research:check` | errors/warnings for `workflows/research/*.json` |
| Official pages | `npm run official` → `node workflows/apply_official.mjs <report>` | level-A facts from each hotel's own site |
| Second-source check | `npm run second-source` → `node workflows/apply_audit.mjs <file>` | agree / disagree / unclear per fact |
| Google ratings | Actions → **Pipeline** → *Run workflow* → tick **refresh_data** | `workflows/ratings.json`, kept as a downloadable artifact of the run, then committed |
| Tripadvisor ratings | **Not in Pipeline** (its key is withheld there, see below). One resort: Actions → **Test Tripadvisor key**. Locally/in a session with the key: `TRIPADVISOR_API_KEY=… npm run ratings -- --only=ta --limit=5` | `ta` entries in `workflows/ratings.json` (rating, count, matched name, distance, location id) |

- The 135 resorts are frozen in `workflows/pinned.json`; new candidates are only listed in `docs/generated/SELECTION.md`.
- **Tripadvisor call budget (hard cap).** Tripadvisor is paid beyond the free tier, so every Tripadvisor request is counted in `workflows/ta_usage.json` **before** it is sent (failed requests count too, nothing is retried). No more than **300 calls in any rolling 7 days**; the 301st is refused and nothing is sent. A run first prints its worst case (2 calls per resort asked) and refuses to start if that exceeds what is left. Check with `npm run ta:usage`. **Where the ledger lives:** the *Test Tripadvisor key* workflow loads and saves it on the branch **`ta-ledger`** (serialised runs), because an Actions run starts from a fresh checkout. Before any local run, **merge** that ledger into the local one (`git fetch origin ta-ledger && git show origin/ta-ledger:workflows/ta_usage.json > /tmp/ta.json && node workflows/lib/ta_budget.mjs --merge /tmp/ta.json`) and commit the result afterwards. Never overwrite one copy with the other: that loses calls (the Actions merge both copies too). Pipeline's fetch step does **not** receive `TRIPADVISOR_API_KEY` for the same reason. The ledger cannot see calls made outside these scripts; the usage page of the Tripadvisor developer account is the authoritative counter.
- **Run it from a Claude Code session:** store the key as a *network secret* for host `terra.tripadvisor.com`, header `X-API-Key` (the proxy adds it), and run with a placeholder: `TRIPADVISOR_API_KEY=proxy-injected npm run ratings -- --only=ta --limit=1`. The npm scripts set `NODE_USE_ENV_PROXY=1`, because Node's built-in `fetch` otherwise bypasses the proxy and Tripadvisor answers 401 ("API key has not been found").
- **One-resort test:** `TRIPADVISOR_API_KEY=… npm run ta:probe -- hrg-001` sends 1 call (2 if the search hit has no rating), prints every raw response and our match decision, saves them to `workflows/ta_probe/` (git-ignored) and does **not** touch `ratings.json`. `--dry-run` sends nothing.
- **Tripadvisor uses the Terra API** (`terra.tripadvisor.com`, key in the `X-API-Key` header). The old Content API (`api.content.tripadvisor.com`, `?key=`) is deprecated by Tripadvisor and a Terra key does not work there. Search is by name in Egypt (hotels only); the search result already carries rating and review count, so a resort normally costs **one** call. Terra's pricing, caching and attribution terms are not yet checked here.
- **Batch run:** Actions → **Fetch Tripadvisor ratings** → *Run workflow* with `limit` = how many resorts from `hrg-001` (start with 10). It uses the same 300-call ledger, prints its worst case first, and writes results only to the review branch **`ta-ratings`** (ratings + rebuilt data), never to `main`. Check the job summary table, then open a pull request `ta-ratings` → `main` to publish. Later batches continue from what is already on `ta-ratings`, and saved results cost no calls (`recheck` = ids to ask again). The branch and log are public: read Terra's terms on storing and showing ratings before merging.
- **What is saved per Tripadvisor resort** (`ratings.json` → `<id>.ta`): rating, review count, matched name, distance, listing id, page link, status, fetch time, and the whole Tripadvisor record as `profile` (address, phone, email, links, photo count, coordinates, description, overall rating + icon, verdict breakdown, sub-ratings) **except the per-language review counts**, which are deliberately dropped. About 4 KB per resort. The app's score uses only rating and count; the rest is stored for later use. Check Terra's terms on storing this content before showing it.
- **Tripadvisor is API-only.** All earlier snippet/pasted values were deleted (2026-12-07); `ta_rating` is filled solely from Content API results. A listing is accepted only if its **name matches** (same name ≤ 3000 m, or a shared distinctive word ≤ 300 m, distance taken from the listing's own coordinates) and no listing is given to two resorts. Everything else is stored as `ta_miss` with the reason (`rejected "…" at N m`, `no similar name…`, `same place as hrg-…`) for manual review. **First run: the one-resort test above, then a pilot with `--limit=5`**, check the log lines against the Tripadvisor pages, then run all.
- If a run logs `providers with keys: none`, the secret is missing or misnamed (Settings → Secrets and variables → Actions → **Repository secrets**).
- Refreshing is **manual only** (no schedules). Google ratings need the `GOOGLE_PLACES_API_KEY` repository secret and disappear from the app 30 days after fetch (`src/lib/freshness.js`; verify against Google's terms).
- **Saved results are never fetched again.** A resort already checked (match or "no match") costs no API call. To ask Google again, use the **recheck** input of the workflow: `all` or ids such as `hrg-012,hrg-019`. A first full run costs about 100 calls; later runs only cost calls for resorts never checked or explicitly re-checked.
- After a run, download the `ratings` artifact, commit it as `workflows/ratings.json` and merge; until then a normal merge republishes without ratings.
- **Terms caveat:** Google's Places terms may not allow keeping ratings and review counts for long (place ids may be kept). The 30-day display limit has been **lifted** at the owner's request (`GOOGLE_MAX_AGE_DAYS = null` in `src/lib/freshness.js`; set a number to bring it back). Each Google rating shows the date it was fetched.

## Deploy / rollback

Every pull request runs the `test` check; merging to `main` tests again and publishes to GitHub Pages. Roll back with a reverting pull request.

## Before a public launch

- Check Google Places and Tripadvisor/HolidayCheck terms (storage, attribution, display of researched figures).
- An operator/legal notice (Impressum) may be required for a public site in Germany; it needs real operator details and is not included.
- Test on a real iPhone (this repo only tests Chromium with an iPhone profile).

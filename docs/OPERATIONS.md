# Operations runbook

Every recurring operation on the data, in one place. Rules: `CLAUDE.md` §3. Files: data catalogue in
`docs/generated/DATA_QUALITY.md` §5 (from `workflows/lib/registry.mjs`).

## 1. Operations at a glance

| Operation | Command | Cost / approval | Writes |
|---|---|---|---|
| Rebuild dataset + all reports + quality gate | `npm run data` | free | `src/data/`, `docs/generated/` |
| Quality gate only | `npm run dq` | free | `docs/generated/DATA_QUALITY.md`, `docs/generated/DATA_DICTIONARY.md` |
| Full pre-commit gate | `npm run check` | free | – |
| Refresh OpenStreetMap snapshot | `npm run osm` | free (Overpass, flaky) | `workflows/osm/` |
| Pin newly qualifying resorts | `npm run resort:pin-new` | free | `workflows/pinned.json` |
| Remove resorts (audit trail, restorable) | `npm run resort:remove -- "hrg-NNN:reason" …` | free | pinned, side files → `removed_resorts.json`, `excluded.json` |
| Validate research batches | `npm run research:check` (`-- --warnings` for detail) | free | – |
| Read official hotel pages | `npm run official` → `node workflows/apply_official.mjs <report>` | free (web) | research batches |
| Second-source check | `npm run second-source` → `node workflows/apply_audit.mjs <file>` | free (web) | research batches |
| HolidayCheck scrape → apply → compare | `npm run hc:scrape` → `npm run hc:apply` → `npm run hc:compare` | free (web) | HolidayCheck files, `docs/generated/HC_COMPARISON.md` |
| Google ratings | Actions → **Pipeline** → `refresh_data` | **paid quota, owner go-ahead** | artifact `ratings` → commit |
| Tripadvisor ratings | Actions → **Fetch Tripadvisor ratings**, or local (below) | **paid, ≤ 300 / 7 days, owner go-ahead** | branch `ta-ratings`, ledger |
| Tripadvisor budget status | `npm run ta:usage` | free | – |
| Merge Tripadvisor ledgers | `node workflows/lib/ta_budget.mjs --merge <file>` | free | `workflows/ta_usage.json` |
| Explain Tripadvisor misses | `npm run ta:notes` | free | `workflows/ratings.json` notes |
| Regenerate app icons | `npm run icons` | free | `public/*.png` |

## 2. After every data change

1. `npm run data` — rebuilds, validates against the schema, runs the quality gate (hard rules fail the build).
2. Read the diff of `docs/generated/DATA_QUALITY.md` §2: did any scorecard line get worse? Explain it in the PR.
3. `npm run check`, commit data **and** generated files together.

## 3. Incident handling

| Symptom | Meaning | Action |
|---|---|---|
| `✗ data quality: … identity/referential` | a resort or side-file entry is out of sync | fix the source file; for removals always use `npm run resort:remove` |
| `✗ data quality: … uniqueness` | one platform listing given to two resorts | wrong match: correct aliases or add to `match_review.json` |
| `✗ data quality: … reproducible` | `src/data` edited by hand or scoring changed without rebuild | run `npm run data`; never hand-edit outputs |
| CI "Reproducibility gate" fails | committed generated files are stale | `npm run data`, commit |
| `providers with keys: none` | API secret missing/misnamed | see §4 |
| Tripadvisor `BudgetExceeded` | 300-call window full | wait for `freesUpAt`; never edit the ledger to free calls |

## 4. Data flow and API procedures (detail)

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

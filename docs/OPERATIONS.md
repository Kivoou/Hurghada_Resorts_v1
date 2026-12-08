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
| Google ratings | in a chat: `npm run ratings -- --only=google` | **paid quota, owner go-ahead** | `workflows/ratings.json`, ledger |
| Tripadvisor ratings | in a chat: `TRIPADVISOR_API_KEY=proxy-injected npm run ratings -- --only=ta --limit=N` | **paid, ≤ 300 / 7 days, owner go-ahead** | `workflows/ratings.json`, ledger |
| Tripadvisor budget status | `npm run ta:usage` | free | – |
| Merge another ledger copy by hand | `node workflows/lib/ta_budget.mjs --merge <file>` (git does it automatically on merge) | free | `workflows/ta_usage.json` |
| Explain Tripadvisor misses | `npm run ta:notes` | free | `workflows/ratings.json` notes |
| Regenerate app icons | `npm run icons` | free | `public/*.png` |

## 2. After every data change

1. `npm run data` — rebuilds, validates against the schema, runs the quality gate (hard rules fail the build).
2. Read the diff of `docs/generated/DATA_QUALITY.md` §2: did any scorecard line get worse? Explain it in the commit message.
3. `npm run check`, commit data **and** generated files together, push. Integrate publishes it (§5).

## 3. Incident handling

| Symptom | Meaning | Action |
|---|---|---|
| `✗ data quality: … identity/referential` | a resort or side-file entry is out of sync | fix the source file; for removals always use `npm run resort:remove` |
| `✗ data quality: … uniqueness` | one platform listing given to two resorts | wrong match: correct aliases or add to `match_review.json` |
| `✗ data quality: … reproducible` | `src/data` edited by hand or scoring changed without rebuild | run `npm run data`; never hand-edit outputs |
| Integrate/Deploy red at `npm run check` | a gate failed on GitHub (often: generated files stale) | read the run log, fix in the chat (`npm run data`), push again |
| Integrate red: "Merge conflict" | another chat changed the same source lines | in the chat: `git fetch origin main && git merge origin/main`, resolve, `npm run data`, push |
| Integrate red: "One-time setup missing" / warning "Renew INTEGRATE_TOKEN" | token absent or expiring | §5.2 |
| `providers with keys: none` | no key variable set in the chat | run with the placeholder variable (§4); the proxy adds the real key |
| Tripadvisor `BudgetExceeded` | 300-call window full | wait for `freesUpAt`; never edit the ledger to free calls |

## 4. Data flow and API procedures (detail)

| Step | Command | Output |
|---|---|---|
| OSM snapshot (manual) | `npm run osm` | `workflows/osm/` |
| Selection + build | `npm run data` | `src/data/resorts_master.json`, `meta.json`, `docs/generated/SELECTION.md`, `docs/generated/COVERAGE.md` |
| Research check | `npm run research:check` | errors/warnings for `workflows/research/*.json` |
| Official pages | `npm run official` → `node workflows/apply_official.mjs <report>` | level-A facts from each hotel's own site |
| Second-source check | `npm run second-source` → `node workflows/apply_audit.mjs <file>` | agree / disagree / unclear per fact |
| Google ratings | in a chat: `npm run ratings -- --only=google [--recheck=all\|ids]` | `google` entries in `workflows/ratings.json`, `workflows/google_usage.json` |
| Tripadvisor ratings | in a chat: `TRIPADVISOR_API_KEY=proxy-injected npm run ratings -- --only=ta --limit=5` | `ta` entries in `workflows/ratings.json` (rating, count, matched name, distance, location id), `workflows/ta_usage.json` |

- The 135 resorts are frozen in `workflows/pinned.json`; new candidates are only listed in `docs/generated/SELECTION.md`.
- **Tripadvisor call budget (hard cap).** Tripadvisor is paid beyond the free tier, so every Tripadvisor request is counted in `workflows/ta_usage.json` **before** it is sent (failed requests count too, nothing is retried). No more than **300 calls in any rolling 7 days**; the 301st is refused and nothing is sent. A run first prints its worst case (2 calls per resort asked) and refuses to start if that exceeds what is left. Check with `npm run ta:usage`. **Where the ledger lives:** one copy, `workflows/ta_usage.json`, committed with the chat's work; when two chats both spent calls, git merges the ledgers as a union (`scripts/merge_ledger.mjs`), so no call is lost. Run only **one API-spending chat at a time**: each chat enforces the cap against the ledger it started from. The ledger cannot see calls made outside these scripts; the usage page of the Tripadvisor developer account is the authoritative counter.
- **API keys live in the Claude environment, never in GitHub.** Tripadvisor: *network secret* for host `terra.tripadvisor.com`, header `X-API-Key`; the proxy adds the key, so scripts run with a placeholder, e.g. `TRIPADVISOR_API_KEY=proxy-injected npm run ratings -- --only=ta --limit=1`. Google: environment variable `GOOGLE_MAPS_API_KEY`, read directly (no placeholder; setting `GOOGLE_PLACES_API_KEY` would take precedence over it). The npm scripts set `NODE_USE_ENV_PROXY=1`, because Node's built-in `fetch` otherwise bypasses the proxy and Tripadvisor answers 401 ("API key has not been found").
- **One-resort test:** `TRIPADVISOR_API_KEY=… npm run ta:probe -- hrg-001` sends 1 call (2 if the search hit has no rating), prints every raw response and our match decision, saves them to `workflows/ta_probe/` (git-ignored) and does **not** touch `ratings.json`. `--dry-run` sends nothing.
- **Tripadvisor uses the Terra API** (`terra.tripadvisor.com`, key in the `X-API-Key` header). The old Content API (`api.content.tripadvisor.com`, `?key=`) is deprecated by Tripadvisor and a Terra key does not work there. Search is by name in Egypt (hotels only); the search result already carries rating and review count, so a resort normally costs **one** call. Terra's pricing, caching and attribution terms are not yet checked here.
- **Batch run:** in a chat, `--limit=N` resorts from `hrg-001` (start with 10). It prints its worst case first, refuses to start if that exceeds the budget left, and writes to `workflows/ratings.json`. Saved results cost no calls (`--recheck=` ids to ask again). Commit ratings, ledger and `npm run data` output together; Integrate publishes them. The repository is public: read Terra's terms on storing and showing ratings first (WS-6).
- **What is saved per Tripadvisor resort** (`ratings.json` → `<id>.ta`): rating, review count, matched name, distance, listing id, page link, status, fetch time, and the whole Tripadvisor record as `profile` (address, phone, email, links, photo count, coordinates, description, overall rating + icon, verdict breakdown, sub-ratings) **except the per-language review counts**, which are deliberately dropped. About 4 KB per resort. The app's score uses only rating and count; the rest is stored for later use. Check Terra's terms on storing this content before showing it.
- **Tripadvisor is API-only.** All earlier snippet/pasted values were deleted (2026-12-07); `ta_rating` is filled solely from Content API results. A listing is accepted only if its **name matches** (same name ≤ 3000 m, or a shared distinctive word ≤ 300 m, distance taken from the listing's own coordinates) and no listing is given to two resorts. Everything else is stored as `ta_miss` with the reason (`rejected "…" at N m`, `no similar name…`, `same place as hrg-…`) for manual review. **First run: the one-resort test above, then a pilot with `--limit=5`**, check the log lines against the Tripadvisor pages, then run all.
- If a run logs `providers with keys: none`, the placeholder variable was not set; if the API answers 401/403, the environment's network secret is missing (§5.2).
- Refreshing is **manual only** (no schedules). Google ratings need the Google key in the Claude environment (§4) and disappear from the app 30 days after fetch (`src/lib/freshness.js`; verify against Google's terms).
- **Saved results are never fetched again.** A resort already checked (match or "no match") costs no API call. To ask Google again, pass `--recheck=all` or ids such as `--recheck=hrg-012,hrg-019`. A first full run costs about 100 calls; later runs only cost calls for resorts never checked or explicitly re-checked.
- **Terms caveat:** Google's Places terms may not allow keeping ratings and review counts for long (place ids may be kept). The 30-day display limit has been **lifted** at the owner's request (`GOOGLE_MAX_AGE_DAYS = null` in `src/lib/freshness.js`; set a number to bring it back). Each Google rating shows the date it was fetched.

## 5. Integration and deploy (no pull requests, ADR-0014)

### 5.1 How a change goes live
| Step | Where | Automatic |
|---|---|---|
| Chat commits on its `claude/*` branch and pushes | Claude chat | ✅ |
| **Integrate**: quality gate on the pushed commit; main fast-forwards to it (or main is merged in, rebuilt, re-tested first) | GitHub Actions | ✅ |
| **Deploy**: quality gate on main, GitHub Pages, deletion of merged branches | GitHub Actions | ✅ |
| Chat checks its result: `gh api "repos/Kivoou/Hurghada_Resorts_v1/actions/runs?branch=<branch>&per_page=3" --jq '.workflow_runs[] \| [.name,.head_sha[0:7],.status,.conclusion] \| @tsv'` | Claude chat | ✅ |

Roll back: push a commit that reverts the bad one (`git revert <sha>`); it goes live the same way.
Re-publish without a change: Actions → **Deploy** → *Run workflow*.

### 5.2 One-time setup (owner, on github.com / in the Claude app)
1. **Integration token** (Safari on the iPhone works; the GitHub app cannot create tokens):
   1. Open `https://github.com/settings/personal-access-tokens/new` (signed in as the repository owner).
      Menu path: profile picture → Settings → Developer settings → Personal access tokens → *Fine-grained tokens* → *Generate new token*.
   2. **Token name** `hurghada-integrate` · **Description** "Integrate workflow: moves main forward" ·
      **Resource owner** `Kivoou` · **Expiration** *Custom* → a date 1 year ahead.
   3. **Repository access** → *Only select repositories* → `Kivoou/Hurghada_Resorts_v1` (nothing else).
   4. **Permissions → Repository permissions**: **Contents** = *Read and write*; **Workflows** = *Read and write*.
      **Metadata** = *Read-only* is added automatically. Leave every other repository and account permission at *No access*.
   5. *Generate token* → confirm. Copy the token (starts with `github_pat_`) **now**: it is shown only once.
      Never paste it into a chat.
   6. Open `https://github.com/Kivoou/Hurghada_Resorts_v1/settings/secrets/actions/new` (repository → Settings →
      Secrets and variables → Actions → *New repository secret*). **Name** `INTEGRATE_TOKEN`, **Secret** = the
      token (no spaces or line breaks) → *Add secret*.
   7. Tell any chat "token is set": it re-runs the failed Integrate run; its first step prints the expiry date.

   **Renew** (Integrate warns 30 days ahead): token list → `hurghada-integrate` → *Regenerate token* (same
   settings, new expiry) → copy → Actions secrets → `INTEGRATE_TOKEN` → *Update*.

   | Integrate error | Cause | Fix |
   |---|---|---|
   | "One-time setup missing" | secret absent or misnamed | name must be exactly `INTEGRATE_TOKEN` |
   | `403` / "Resource not accessible by personal access token" | Contents not *Read and write*, or repository not selected | edit the token's permissions / repository access |
   | "refusing to allow … to create or update workflow" | Workflows permission missing | set Workflows = *Read and write* |
   | `401` / "Bad credentials" | token expired, revoked or pasted wrongly | regenerate, update the secret |
   | "Protected branch update failed … required status check" | `main` would move to an untested commit (should not happen) | push the branch again |
2. **API keys** — in the Claude cloud environment (§4): Tripadvisor as a network secret (set), Google as the
   environment variable `GOOGLE_MAPS_API_KEY` (set; `fetch_ratings.mjs` reads it). Recommended hardening: turn
   the Google key into a network secret too (host `places.googleapis.com`, header `X-Goog-Api-Key`; a chat can
   open the form), remove the variable, and run Google fetches with `GOOGLE_PLACES_API_KEY=proxy-injected`. The old Actions secrets `TRIPADVISOR_API_KEY` and `GOOGLE_PLACES_API_KEY` are no
   longer used: delete them (repository → Settings → Secrets and variables → Actions).

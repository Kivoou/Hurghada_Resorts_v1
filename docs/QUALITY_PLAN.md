# Quality strategy and control plan

_Established 2026-12-08 after two audit rounds. Owner of this document: the project owner; every chat keeps
§6 (targets) and §7 (roadmap) current. Current numbers always live in `docs/generated/DATA_QUALITY.md`
(generated) and `docs/STATUS.md`._

## 1. Principles

1. **One source of truth per topic.** Status in `docs/STATUS.md`, work in `docs/BACKLOG.md`, decisions in
   `docs/adr/`, procedures in `docs/OPERATIONS.md`, data files in `workflows/lib/registry.mjs`.
2. **Generated beats hand-written.** Reports, the data dictionary and the lineage manifest are generated
   and checked for drift, so they cannot go stale.
3. **Every defect class becomes a rule.** A bug found once is fixed *and* turned into an automated check
   (§4), so it cannot return unnoticed.
4. **A missing value beats a wrong one.** Unknowns are shown as unknown; doubtful matches leave the score.
5. **The owner decides cost, law and ranking.** Paid API runs, licences and terms, and changes to the
   scoring model need an explicit owner decision (ADR or go-ahead); chats prepare them with evidence.

## 2. Assessment summary (2026-12-08)

Maturity per area on a 1–5 scale (1 ad hoc · 3 defined and partly automated · 5 measured, automated,
self-correcting). "Before" = state at the start of the restructuring; "now" = this branch.

| Area | Before | Now | Evidence now | Main gap to 5 |
|---|:-:|:-:|---|---|
| Data integrity & consistency | 3 | **5** | 7 hard rules, 0 violations, gated in every build path | — |
| Data accuracy | 2 | **3** | Platform agreement r = 0.75–0.82; disagreement and grading detectors | 5 doubtful matches, 12 grading findings open (WS-2) |
| Data completeness | 3 | 3 | Ratings 90–100 %, research 67 % | WS-3 |
| Lineage & documentation | 2 | **5** | Input hash manifest, data catalogue, dictionary 33/33 fields, ADR-0011 | — |
| Reproducibility | 3 | **5** | Byte-identical rebuild, drift gate on all generated files | exports/ have no generator (WS-5) |
| Tests | 3 | **4** | 159 unit (93.8 % lines), 80 UI; gate, scoring and ledger merge tested | pipeline scripts with top-level side effects |
| CI/CD & config | 3 | **5** | Automated integration (gate → fast-forward → deploy), ruleset unchanged, config + docs checks, deploy-scoped permissions | SHA-pinned actions (WS-5) |
| Security | 3 | 3 | 0 runtime advisories, no secrets in history, ledger guard fixed | secret scanning, push protection, Dependabot alerts off (owner) |
| Process & workflow | 1 | **5** | `CLAUDE.md`, one workstream per chat, zero manual release steps (ADR-0014), runbook | — |
| Legal / compliance | 1 | 1 | — | terms, licence, legal notice (WS-6) |

## 3. Findings register

Severity: **H** high · **M** medium · **L** low. Disposition: ✅ fixed on this branch · WS-n backlog · 🔑 owner action · 📐 ADR decision.

| ID | Area | Finding | Sev | Disposition |
|---|---|---|:-:|---|
| Q-01 | Budget | Tripadvisor ledger split across `main` (217 calls) and `ta-ledger` (12): paid cap bypassable by 205 calls | H | ✅ removed at the root: API calls only in chats, one ledger, union merge driver; `ta-ledger` (all 12 calls already on main) deleted automatically |
| Q-02 | Reporting | Coverage report showed HolidayCheck 0 % instead of 93 % | H | ✅ |
| Q-03 | CI | Pipeline YAML made invalid by the first restructuring commit (caught before any PR) | H | ✅ fixed + `config:check` |
| Q-04 | Evidence | 11 level-A facts rest only on a bare hotel-group homepage (hrg-023 azurhospitality.com, hrg-033 pickalbatros.com, hrg-076 primalife-egypt.com); 1 duplicate source | H | ✅ detector · WS-2 data fix |
| Q-05 | Accuracy | hrg-054 Mirage Bay: HolidayCheck 2.4/6 (1 961 reviews) vs Tripadvisor 3.7, Google 3.3 | M | WS-2 |
| Q-06 | Scoring | Prior 0.72 vs data mean 0.83–0.89 penalises resorts with few reviews; 43 resorts shift ≥ 10 ranks if calibrated | M | 📐 ADR-0013 |
| Q-07 | Integrity | Resort removal left 9 orphaned Tripadvisor aliases; script ignored 4 id-keyed files | M | ✅ script + migration + rule |
| Q-08 | Schema | `levels`, `hc_detail.award` open; `hc_detail.stars` unbounded; 5 fields optional; 17 / 33 fields undocumented | M | ✅ closed, bounded, required, 33 / 33 documented |
| Q-09 | Tests | Schema validator and composite score had no direct tests | M | ✅ 18 tests incl. golden values |
| Q-10 | Lineage | Data version hashed outputs only; inputs not traceable | M | ✅ lineage manifest |
| Q-11 | Docs | 6 broken path references (moved files, typos) | L | ✅ fixed + `docs:check` |
| Q-12 | Ops | 4 operator scripts without npm script or documentation | L | ✅ scripts + `docs/OPERATIONS.md` |
| Q-13 | Repo | No toolchain pin, editor config, line-ending policy, PR template, dependency automation | L | ✅ `.nvmrc`, `engines`, `.editorconfig`, `.gitattributes`; dependency review in the monthly check (PR template and Dependabot dropped with PRs, ADR-0014) |
| Q-14 | Security | Secret scanning, push protection, Dependabot alerts disabled (free for public repos; alerts open no PRs) | M | 🔑 |
| Q-15 | Process | Merged branches not auto-deleted (4 stale chat branches); manual PR/merge steps per chat | L | ✅ Integrate + Deploy cleanup (ADR-0014) |
| Q-16 | Supply chain | 4 moderate advisories in build-time tooling only (glob, minimatch via workbox-build ← vite-plugin-pwa); the offered fix downgrades vite-plugin-pwa to 1.1.0 (breaking) | L | accepted, re-checked monthly (`npm audit`) |
| Q-17 | CI | Actions pinned by tag, not commit SHA; `pages: write` / `id-token: write` were granted workflow-wide | L | ✅ permissions scoped to the deploy job · WS-5 SHA pinning |
| Q-18 | Legal | Public repo without LICENSE; dataset derived from OSM (ODbL share-alike); platform content not relicensable | M | WS-6 |
| Q-19 | Reproducibility | `exports/` has no generator | M | WS-5 |
| Q-21 | Security | API keys stored as Actions secrets in a public repo's workflows | M | ✅ API workflows removed; keys only as Claude environment network secrets · 🔑 delete the old Actions secrets |
| Q-20 | Backlog | WS-4 "polarising flag" already shipped (`tabsDetail.jsx`, tested) | L | ✅ backlog corrected |

## 4. Control framework

| Control | Type | Automated | Runs in | Guards against |
|---|---|:-:|---|---|
| JSON Schema (closed objects, bounds, 33 required fields) | preventive | ✅ | `npm run data`, CI | malformed records |
| Data-quality hard rules (`workflows/lib/dq.mjs`) | preventive | ✅ | every build path (local, CI, Actions) | orphans, duplicates, invalid ratings, missing lineage, hand-edited scores, unregistered files |
| Research validator incl. evidence grading | detective | ✅ | `npm run data`, `research:check` | mis-graded evidence, contradictions, thin guest points |
| Data-quality scorecard (`docs/generated/DATA_QUALITY.md`) | detective | ✅ | every build, CI job summary | silent decline of completeness/accuracy |
| Reproducibility gate | preventive | ✅ | `npm run check`, CI | stale or hand-edited outputs |
| Config check | preventive | ✅ | `npm run check` | invalid workflow files disabling CI |
| Docs reference check | detective | ✅ | `npm run check`, CI | documentation rot |
| Architecture guard, lint | preventive | ✅ | `npm run check`, CI | layer violations, colour/contrast regressions |
| Unit + UI tests (159 + 80) | preventive | ✅ | `npm run check`, Integrate, Deploy | regressions |
| Integrate: gate on every pushed commit, fast-forward only to that commit | preventive | ✅ | GitHub | untested code reaching `main` |
| Deploy: gate again on `main` before Pages | preventive | ✅ | GitHub | a bad commit going live (site stays on last good version) |
| Required `test` check + ruleset on `main` | preventive | ✅ | GitHub | failing commits on `main`, force-push, deletion |
| API budget ledgers + union merge driver | preventive | ✅ | every API call, every merge | overspending paid quotas, lost calls |
| Match review list | corrective | manual | WS-2 | wrong-hotel ratings in the score |
| `CLAUDE.md` definition of done | preventive | chat | every chat | stale status, undocumented decisions |
| Secret scanning + push protection | preventive | 🔑 to enable | GitHub | leaked keys |

## 5. Process model

### 5.1 Change lifecycle (every chat)
`BACKLOG item` → new chat (iPhone) reads `CLAUDE.md`, `STATUS.md`, item → works on its `claude/*` branch →
`npm run data` (if data) → `npm run check` → push → **Integrate** (gate, fast-forward `main`) → **Deploy**
(gate, Pages, branch cleanup) → chat checks both runs and reports. No pull request, no manual step (ADR-0014).

**Parallel chats:** allowed. Integrate merges `main` into a branch that fell behind, rebuilds generated files
and the ledgers (union), and tests again; only a conflict in the same source lines stops it (red run, the chat
merges `main` itself). Keep API-spending chats to one at a time.

### 5.2 Data lifecycle
1. **Acquire**: API (ledgered, owner go-ahead), scrape, or research batch → raw inputs in `workflows/`.
2. **Register**: new file → `workflows/lib/registry.mjs` (the build refuses unregistered files).
3. **Build**: `npm run data` → selection, merge, schema validation.
4. **Gate**: hard rules; on failure nothing may be committed.
5. **Review**: diff of `docs/generated/DATA_QUALITY.md` §2, explained in the commit message ("data impact").
6. **Publish**: merge → deploy. **Archive**: removals only via `npm run resort:remove` (restorable).

### 5.3 Decision rights

| Decision | Owner | Chat |
|---|---|---|
| Spend paid API calls | decides (per run, with count) | proposes, runs, records ledger |
| Scoring model, ranking rules | decides (ADR) | measures impact, drafts ADR |
| Licences, terms, legal notice | decides | researches, drafts |
| Repository settings, integration token | applies (once; token yearly) | recommends |
| Code, tests, docs, data fixes within rules | informed by the chat's report | does; the gate decides release |

## 6. Targets (KPIs)

| KPI | Now | Target | By |
|---|---:|---:|---|
| Hard-rule violations | 0 | 0 | always |
| Doubtful matches | 7 | 0 | WS-2 |
| Evidence-grading findings | 12 | 0 → then hard rule | WS-2 |
| Unexplained platform disagreements | 1 | 0 | WS-2 |
| Google coverage | 90 % (rest documented misses) | ≥ 95 % or documented misses | WS-1 ✅ · WS-2 |
| HolidayCheck coverage | 93 % | ≥ 95 % or documented misses | WS-2 |
| Research coverage | 67 % | 100 % | WS-3 |
| Thin ratings flagged in UI | 0 of 16 | 16 of 16 | WS-4 |
| Fields documented | 33 / 33 | 33 / 33 | always |
| Generated files reproducible | yes | yes | always |
| Unit line coverage | 93.8 % | ≥ 90 % | always |

## 7. Roadmap

| Phase | Content | Who | Depends on |
|---|---|---|---|
| **0 · Foundation** (done) | Restructuring, quality round, automated integration (branch `claude/festive-tesla-5smn9l`) | chat | — |
| **1 · Activate** | Set `INTEGRATE_TOKEN` (goes live automatically: no merge), API keys as Claude network secrets, delete old Actions secrets, enable secret scanning + push protection | owner, ~5 min | Phase 0 |
| **2 · Accuracy first** (parallel) | WS-2 matches + evidence grading · WS-6 terms, licence, legal notice · WS-5 hygiene, exports generator, CI hardening | chats | Phase 1 |
| **3 · Completeness** | WS-1 Google ✅ (2026-12-10) · WS-3 research of 45 resorts | chats | WS-2 (alias fixes) |
| **4 · Ranking** | Decide ADR-0013; WS-4 reliability signals + minimum review count | owner → chat | WS-2, ADR-0013 |
| **5 · Tighten** | Promote soft rules that reached target to hard rules (grading, doubtful matches); raise the scorecard targets | chat | Phases 2–4 |

## 8. Review cadence

- **Every chat:** `CLAUDE.md` definition of done; scorecard changes explained in the commit message.
- **Every data run:** read `docs/generated/DATA_QUALITY.md` §2–3; new findings go to `BACKLOG.md`.
- **Monthly (owner-triggered, no schedules):** one chat reviews this plan: KPIs vs targets, findings
  register, `npm outdated` + `npm audit` (no Dependabot PRs, ADR-0014), promotes rules (Phase 5). Data refreshes stay manual by policy.
